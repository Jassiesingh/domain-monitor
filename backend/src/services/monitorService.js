const prisma = require("../config/prisma");
const {
  DEFAULT_MONITOR_INTERVAL_SECONDS,
  MANUAL_CHECK_COOLDOWN_MS,
  MAX_LOGS_PER_MONITOR,
  SSL_CHECK_INTERVAL_MS,
  getSafeMonitorInterval,
  isValidMonitorType,
} = require("../config/monitor");
const AppError = require("../utils/AppError");
const {
  normalizeOptionalEmail,
  normalizeOptionalWebhookUrl,
  validateHttpUrl,
  validateMonitorInterval,
} = require("../utils/url");
const { checkMonitor, getSslDaysRemaining } = require("./checkMonitor");

const buildRangeDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
};

const RECENT_INCIDENT_LIMIT = 5;

const getIncidentDurationMs = (start, end) => {
  const endTime = end ? new Date(end).getTime() : Date.now();
  return Math.max(0, endTime - new Date(start).getTime());
};

const buildIncidentSummary = (incidents) => {
  if (incidents.length === 0) {
    return {
      longestIncidentMs: 0,
      totalDowntimeMs: 0,
      totalIncidents: 0,
    };
  }

  return incidents.reduce(
    (summary, incident) => {
      const incidentDurationMs = incident.durationMs ?? 0;

      return {
        longestIncidentMs: Math.max(summary.longestIncidentMs, incidentDurationMs),
        totalDowntimeMs: summary.totalDowntimeMs + incidentDurationMs,
        totalIncidents: summary.totalIncidents + 1,
      };
    },
    {
      longestIncidentMs: 0,
      totalDowntimeMs: 0,
      totalIncidents: 0,
    },
  );
};

const buildIncidentData = async (monitor) => {
  if (monitor.monitorType === "SSL") {
    return {
      incidentSummary: buildIncidentSummary([]),
      lastDowntime: null,
      recentIncidents: [],
    };
  }

  const logs = await prisma.monitorLog.findMany({
    where: {
      monitorId: monitor.id,
    },
    orderBy: {
      createdAt: "asc",
    },
    select: {
      status: true,
      statusChanged: true,
      createdAt: true,
    },
  });

  const incidents = [];
  let activeIncident = null;

  logs.forEach((log) => {
    const isDownTransition = log.status === "DOWN" && log.statusChanged;
    const isRecoveryTransition = log.status === "UP" && log.statusChanged;

    if (isDownTransition) {
      activeIncident = {
        start: log.createdAt,
        end: null,
        durationMs: null,
        isOngoing: true,
      };
      return;
    }

    if (isRecoveryTransition && activeIncident) {
      incidents.push({
        start: activeIncident.start,
        end: log.createdAt,
        durationMs: getIncidentDurationMs(activeIncident.start, log.createdAt),
        isOngoing: false,
      });
      activeIncident = null;
    }
  });

  if (activeIncident) {
    incidents.push({
      start: activeIncident.start,
      end: null,
      durationMs: getIncidentDurationMs(activeIncident.start),
      isOngoing: true,
    });
  }

  const sortedIncidents = incidents.sort(
    (left, right) => new Date(right.start).getTime() - new Date(left.start).getTime(),
  );

  return {
    incidentSummary: buildIncidentSummary(sortedIncidents),
    lastDowntime: sortedIncidents[0] ?? null,
    recentIncidents: sortedIncidents.slice(0, RECENT_INCIDENT_LIMIT),
  };
};

const getMonitorType = (monitorType) => {
  const normalizedMonitorType = (monitorType || "HTTP").toUpperCase();

  if (!isValidMonitorType(normalizedMonitorType)) {
    throw new AppError("monitorType must be either HTTP or SSL.", 400);
  }

  return normalizedMonitorType;
};

const calculateUptimePercentage = async (monitorId, since) => {
  const where = {
    monitorId,
    status: "UP",
    ...(since
      ? {
          createdAt: {
            gte: since,
          },
        }
      : {}),
  };

  const upLogs = await prisma.monitorLog.count({ where });
  const totalLogs = await prisma.monitorLog.count({
    where: {
      monitorId,
      ...(since
        ? {
            createdAt: {
              gte: since,
            },
          }
        : {}),
    },
  });

  return totalLogs === 0 ? 0 : Number(((upLogs / totalLogs) * 100).toFixed(2));
};

const getUpSince = async (monitor) => {
  if (monitor.currentStatus !== "UP") {
    return null;
  }

  const changedToUpLog = await prisma.monitorLog.findFirst({
    where: {
      monitorId: monitor.id,
      status: "UP",
      statusChanged: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  if (changedToUpLog) {
    return changedToUpLog.createdAt;
  }

  const firstUpLog = await prisma.monitorLog.findFirst({
    where: {
      monitorId: monitor.id,
      status: "UP",
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  return firstUpLog?.createdAt ?? null;
};

const buildMonitorSummary = async (monitor) => {
  const latestLog = await prisma.monitorLog.findFirst({
    where: { monitorId: monitor.id },
    orderBy: {
      createdAt: "desc",
    },
  });

  const baseSummary = {
    ...monitor,
    interval: getSafeMonitorInterval(monitor.interval),
    lastResponseTime: latestLog?.responseTime ?? null,
  };

  if (monitor.monitorType === "SSL") {
    return {
      ...baseSummary,
      sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
    };
  }

  const [
    totalLogs,
    uptimePercentage,
    uptimePercentage24Hours,
    uptimePercentage7Days,
    uptimePercentage30Days,
    responseTimeAggregate,
    upSince,
    incidentData,
  ] = await Promise.all([
    prisma.monitorLog.count({
      where: { monitorId: monitor.id },
    }),
    calculateUptimePercentage(monitor.id),
    calculateUptimePercentage(monitor.id, buildRangeDate(1)),
    calculateUptimePercentage(monitor.id, buildRangeDate(7)),
    calculateUptimePercentage(monitor.id, buildRangeDate(30)),
    prisma.monitorLog.aggregate({
      where: { monitorId: monitor.id },
      _avg: {
        responseTime: true,
      },
    }),
    getUpSince(monitor),
    buildIncidentData(monitor),
  ]);

  return {
    ...baseSummary,
    uptimePercentage,
    uptimePercentage24Hours,
    uptimePercentage7Days,
    uptimePercentage30Days,
    totalChecks: totalLogs,
    upSince,
    recentIncidents: incidentData.recentIncidents,
    incidentSummary: incidentData.incidentSummary,
    lastDowntime: incidentData.lastDowntime,
    averageResponseTime:
      responseTimeAggregate._avg.responseTime === null
        ? null
        : Math.round(responseTimeAggregate._avg.responseTime),
  };
};

const createMonitor = async (userId, { url, interval, email, webhookUrl, monitorType }) => {
  const normalizedUrl = validateHttpUrl(url);
  const normalizedMonitorType = getMonitorType(monitorType);
  const normalizedInterval =
    normalizedMonitorType === "SSL"
      ? DEFAULT_MONITOR_INTERVAL_SECONDS
      : interval === undefined
        ? DEFAULT_MONITOR_INTERVAL_SECONDS
        : validateMonitorInterval(interval);
  const normalizedEmail = normalizeOptionalEmail(email);
  const normalizedWebhookUrl = normalizeOptionalWebhookUrl(webhookUrl);

  const existingMonitor = await prisma.monitor.findFirst({
    where: {
      userId,
      url: normalizedUrl,
      monitorType: normalizedMonitorType,
    },
  });

  if (existingMonitor) {
    throw new AppError("A monitor for this URL and type already exists.", 409);
  }

  return prisma.monitor.create({
    data: {
      userId,
      url: normalizedUrl,
      monitorType: normalizedMonitorType,
      interval: normalizedInterval,
      email: normalizedEmail,
      webhookUrl: normalizedWebhookUrl,
      currentStatus: normalizedMonitorType === "SSL" ? "SAFE" : "UP",
      lastAlertStatus: normalizedMonitorType === "SSL" ? "SSL_SAFE" : "UP",
    },
  });
};

const getMonitorById = async (id, userId) => {
  const monitor = userId
    ? await prisma.monitor.findFirst({
        where: {
          id,
          userId,
        },
      })
    : await prisma.monitor.findUnique({
        where: { id },
      });

  if (!monitor) {
    throw new AppError("Monitor not found.", 404);
  }

  return monitor;
};

const updateMonitor = async (monitorId, userId, payload = {}) => {
  const existingMonitor = await getMonitorById(monitorId, userId);

  const data = {};

  if (payload.interval !== undefined) {
    if (existingMonitor.monitorType === "SSL") {
      throw new AppError("SSL monitors use a fixed daily check schedule.", 400);
    }

    data.interval = validateMonitorInterval(payload.interval);
  }

  if (payload.email !== undefined) {
    data.email = normalizeOptionalEmail(payload.email);
  }

  if (payload.webhookUrl !== undefined) {
    data.webhookUrl = normalizeOptionalWebhookUrl(payload.webhookUrl);
  }

  if (payload.isPaused !== undefined) {
    if (typeof payload.isPaused !== "boolean") {
      throw new AppError("isPaused must be a boolean value.", 400);
    }

    data.isPaused = payload.isPaused;
  }

  if (Object.keys(data).length === 0) {
    throw new AppError("At least one field is required to update the monitor.", 400);
  }

  return prisma.monitor.update({
    where: { id: monitorId },
    data,
  });
};

const deleteMonitor = async (monitorId, userId) => {
  await getMonitorById(monitorId, userId);

  await prisma.monitor.delete({
    where: { id: monitorId },
  });
};

const performMonitorCheck = async (monitorId, userIdOrOptions, maybeOptions = {}) => {
  const userId = typeof userIdOrOptions === "string" ? userIdOrOptions : undefined;
  const options = typeof userIdOrOptions === "string" ? maybeOptions : userIdOrOptions || {};
  const monitor = await getMonitorById(monitorId, userId);

  return checkMonitor(monitor, options);
};

const performManualMonitorCheck = async (monitorId, userId) => {
  const monitor = await getMonitorById(monitorId, userId);

  if (monitor.isPaused) {
    throw new AppError("Paused monitors cannot be checked manually.", 400);
  }

  if (monitor.lastManualCheckAt) {
    const elapsed = Date.now() - new Date(monitor.lastManualCheckAt).getTime();

    if (elapsed < MANUAL_CHECK_COOLDOWN_MS) {
      throw new AppError("Manual checks are limited to once every 60 seconds.", 429);
    }
  }

  const lastManualCheckAt = new Date();

  await prisma.monitor.update({
    where: { id: monitor.id },
    data: {
      lastManualCheckAt,
    },
  });

  return checkMonitor(
    {
      ...monitor,
      lastManualCheckAt,
    },
    {},
  );
};

const getAllMonitors = async () =>
  prisma.monitor.findMany({
    orderBy: {
      createdAt: "asc",
    },
  });

const getMonitorSummaries = async (userId) => {
  const monitors = await prisma.monitor.findMany({
    where: {
      userId,
    },
    select: {
      id: true,
      url: true,
      monitorType: true,
      interval: true,
      isPaused: true,
      currentStatus: true,
      lastManualCheckAt: true,
      lastCheckedAt: true,
      sslExpiry: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  const monitorIds = monitors.map((monitor) => monitor.id);

  if (monitorIds.length === 0) {
    return [];
  }

  const logs = await prisma.monitorLog.findMany({
    where: {
      monitorId: {
        in: monitorIds,
      },
    },
    orderBy: [
      {
        monitorId: "asc",
      },
      {
        createdAt: "desc",
      },
    ],
    select: {
      monitorId: true,
      responseTime: true,
    },
  });

  const responseTimeByMonitorId = new Map();

  logs.forEach((log) => {
    if (!responseTimeByMonitorId.has(log.monitorId)) {
      responseTimeByMonitorId.set(log.monitorId, log.responseTime);
    }
  });

  return monitors.map((monitor) => ({
    ...monitor,
    interval: getSafeMonitorInterval(monitor.interval),
    lastResponseTime: responseTimeByMonitorId.get(monitor.id) ?? null,
    sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
  }));
};

const shouldRunScheduledCheck = (monitor, now = new Date()) => {
  if (monitor.isPaused) {
    return false;
  }

  const nowTime = now.getTime();
  const lastChecked = monitor.lastCheckedAt?.getTime() || 0;

  if (monitor.monitorType === "SSL") {
    return nowTime - lastChecked >= SSL_CHECK_INTERVAL_MS;
  }

  const safeInterval = getSafeMonitorInterval(monitor.interval);

  return nowTime - lastChecked >= safeInterval * 1000;
};

const getValidLogRangeDate = (value, fieldName) => {
  if (!value) {
    return undefined;
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new AppError(`${fieldName} must be a valid date.`, 400);
  }

  return parsedDate;
};

const getMonitorLogs = async (monitorId, userId, options = {}) => {
  await getMonitorById(monitorId, userId);

  const from = getValidLogRangeDate(options.from, "from");
  const to = getValidLogRangeDate(options.to, "to");

  if (from && to && from > to) {
    throw new AppError("from must be earlier than to.", 400);
  }

  const createdAt =
    from || to
      ? {
          ...(from ? { gte: from } : {}),
          ...(to ? { lte: to } : {}),
        }
      : undefined;

  return prisma.monitorLog.findMany({
    where: {
      monitorId,
      ...(createdAt ? { createdAt } : {}),
    },
    orderBy: {
      createdAt: "desc",
    },
    ...(createdAt ? {} : { take: MAX_LOGS_PER_MONITOR }),
  });
};

const getMonitorDetails = async (monitorId, userId) => {
  const monitor = await getMonitorById(monitorId, userId);

  return buildMonitorSummary(monitor);
};

const getMonitorStatus = async (monitorId, userId) => {
  const monitor = await getMonitorById(monitorId, userId);

  return {
    currentStatus: monitor.currentStatus,
    failureCount: monitor.failureCount,
    lastAlertStatus: monitor.lastAlertStatus,
    lastAlertSentAt: monitor.lastAlertSentAt,
    lastManualCheckAt: monitor.lastManualCheckAt,
    lastCheckedAt: monitor.lastCheckedAt,
    isPaused: monitor.isPaused,
    monitorType: monitor.monitorType,
    sslExpiry: monitor.sslExpiry,
    sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
  };
};

module.exports = {
  createMonitor,
  deleteMonitor,
  getAllMonitors,
  getMonitorById,
  getMonitorDetails,
  getMonitorLogs,
  getMonitorSummaries,
  getMonitorStatus,
  performManualMonitorCheck,
  performMonitorCheck,
  shouldRunScheduledCheck,
  updateMonitor,
};
