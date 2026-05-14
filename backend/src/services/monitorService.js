const prisma = require("../config/prisma");
const {
  LOG_RETENTION_DAYS,
  LOG_CLEANUP_INTERVAL_MS,
  DEFAULT_MONITOR_INTERVAL_SECONDS,
  DOMAIN_EXPIRY_CHECK_INTERVAL_MS,
  MANUAL_CHECK_COOLDOWN_MS,
  MAX_LOGS_PER_MONITOR,
  MAX_MONITORS_PER_USER,
  REQUEST_TIMEOUT_MS,
  SSL_CHECK_INTERVAL_MS,
  getSafeMonitorInterval,
  isValidMonitorType,
} = require("../config/monitor");
const AppError = require("../utils/AppError");
const {
  normalizeOptionalEmail,
  normalizeOptionalWebhookUrl,
  validateAlertBeforeDays,
  validateDomainName,
  validateHttpUrl,
  validateMonitorInterval,
} = require("../utils/url");
const { checkMonitor, getSslDaysRemaining } = require("./checkMonitor");

const SUCCESS_STATUSES = ["HEALTHY", "RECOVERED"];
const TCP_URL_PREFIX = "tcp://";

const getTcpTarget = (host, port) => `${host}:${port}`;
const getTcpMonitorUrl = (host, port) => `${TCP_URL_PREFIX}${getTcpTarget(host, port)}`;

const validateTcpHost = (host) => {
  if (typeof host !== "string" || host.trim().length === 0) {
    throw new AppError("host is required.", 400);
  }

  const normalizedHost = host.trim().toLowerCase();

  if (
    normalizedHost.includes("://") ||
    normalizedHost.includes("/") ||
    normalizedHost.includes("?") ||
    normalizedHost.includes("#") ||
    /\s/.test(normalizedHost)
  ) {
    throw new AppError("host must be a valid hostname or IP address.", 400);
  }

  if (normalizedHost.length > 255) {
    throw new AppError("host must be 255 characters or fewer.", 400);
  }

  return normalizedHost;
};

const validateTcpPort = (port) => {
  const normalizedPort = Number(port);

  if (!Number.isInteger(normalizedPort) || normalizedPort < 1 || normalizedPort > 65535) {
    throw new AppError("port must be between 1 and 65535.", 400);
  }

  return normalizedPort;
};

const validateTcpTimeout = (timeout) => {
  if (timeout === undefined || timeout === null || timeout === "") {
    return REQUEST_TIMEOUT_MS;
  }

  const normalizedTimeout = Number(timeout);

  if (!Number.isInteger(normalizedTimeout) || normalizedTimeout <= 0) {
    throw new AppError("timeout must be a positive integer.", 400);
  }

  return normalizedTimeout;
};

const getFailureReasonStatusMessage = (failureReason, monitorType) => {
  if (!failureReason) {
    return null;
  }

  if (failureReason === "TIMEOUT") {
    return monitorType === "TCP" ? "Connection timed out" : "Request timed out";
  }

  if (failureReason === "DNS_FAILURE") {
    return "Host not found";
  }

  if (failureReason === "CONNECTION_FAILED") {
    return "Connection failed";
  }

  if (failureReason === "INVALID_HOST") {
    return "Invalid host";
  }

  if (failureReason === "DOMAIN_EXPIRY_LOOKUP_FAILED") {
    return "Could not retrieve domain expiry information";
  }

  if (failureReason === "SSL_ISSUE") {
    return "SSL issue detected";
  }

  if (failureReason === "HTTP_STATUS") {
    return "Endpoint returned an error status";
  }

  if (failureReason === "INVALID_REDIRECT") {
    return "Endpoint returned an invalid redirect";
  }

  if (failureReason === "TOO_MANY_REDIRECTS") {
    return "Endpoint exceeded the redirect limit";
  }

  return null;
};

const buildRangeDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
};

const RECENT_INCIDENT_LIMIT = 5;
const DASHBOARD_TIMELINE_LIMIT = 12;
const activeMonitorChecks = new Map();
let lastLogCleanupAt = 0;

const isMonitorNameCompatibilityError = (error) => {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();

  return (
    message.includes("unknown field `name`") ||
    message.includes("unknown argument `name`") ||
    (message.includes("column") && message.includes("name")) ||
    (message.includes("monitor") && message.includes("name"))
  );
};

const withMonitorCheckLock = async (monitorId, task) => {
  if (activeMonitorChecks.has(monitorId)) {
    return activeMonitorChecks.get(monitorId);
  }

  const promise = Promise.resolve()
    .then(task)
    .finally(() => {
      activeMonitorChecks.delete(monitorId);
    });

  activeMonitorChecks.set(monitorId, promise);
  return promise;
};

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
  if (monitor.monitorType === "SSL" || monitor.monitorType === "DOMAIN_EXPIRY") {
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
      failureReason: true,
      status: true,
      statusCode: true,
      statusChanged: true,
      createdAt: true,
    },
  });

  const incidents = [];
  let activeIncident = null;

  logs.forEach((log) => {
    const isDownTransition = log.status === "DOWN" && log.statusChanged;
    const isRecoveryTransition = log.status === "RECOVERED" && log.statusChanged;

    if (isDownTransition) {
      activeIncident = {
        startedAt: log.createdAt,
        resolvedAt: null,
        durationMs: null,
        failureReason: log.failureReason ?? null,
        failureStatusCode: log.statusCode ?? null,
        isActive: true,
      };
      return;
    }

    if (isRecoveryTransition && activeIncident) {
      incidents.push({
        startedAt: activeIncident.startedAt,
        resolvedAt: log.createdAt,
        durationMs: getIncidentDurationMs(activeIncident.startedAt, log.createdAt),
        failureReason: activeIncident.failureReason,
        failureStatusCode: activeIncident.failureStatusCode,
        isActive: false,
      });
      activeIncident = null;
    }
  });

  if (activeIncident) {
    incidents.push({
      startedAt: activeIncident.startedAt,
      resolvedAt: null,
      durationMs: getIncidentDurationMs(activeIncident.startedAt),
      failureReason: activeIncident.failureReason,
      failureStatusCode: activeIncident.failureStatusCode,
      isActive: true,
    });
  }

  const sortedIncidents = incidents.sort(
    (left, right) => new Date(right.startedAt).getTime() - new Date(left.startedAt).getTime(),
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
    throw new AppError("monitorType must be one of HTTP, SSL, DOMAIN_EXPIRY, or TCP.", 400);
  }

  return normalizedMonitorType;
};

const normalizeMonitorName = (name) => {
  if (typeof name !== "string" || name.trim().length === 0) {
    throw new AppError("name is required.", 400);
  }

  const normalizedName = name.trim();

  if (normalizedName.length > 80) {
    throw new AppError("name must be 80 characters or fewer.", 400);
  }

  return normalizedName;
};

const calculateUptimePercentage = async (monitorId, since) => {
  const where = {
    monitorId,
    status: {
      in: SUCCESS_STATUSES,
    },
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
  if (!SUCCESS_STATUSES.includes(monitor.currentStatus)) {
    return null;
  }

  const changedToUpLog = await prisma.monitorLog.findFirst({
    where: {
      monitorId: monitor.id,
      status: {
        in: SUCCESS_STATUSES,
      },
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
      status: {
        in: SUCCESS_STATUSES,
      },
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
    finalUrl: latestLog?.finalUrl ?? null,
    interval: getSafeMonitorInterval(monitor.interval),
    lastStatusCode: latestLog?.statusCode ?? null,
    lastResponseTime: latestLog?.responseTime ?? null,
    redirectChain: latestLog?.redirectChain ?? null,
    redirectCount: latestLog?.redirectCount ?? null,
    responseSize: latestLog?.responseSize ?? null,
    sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
    sslError: latestLog?.sslError ?? null,
    sslValid: latestLog?.sslValid ?? null,
    statusMessage: getFailureReasonStatusMessage(latestLog?.failureReason, monitor.monitorType),
  };

  if (monitor.monitorType === "SSL") {
    return {
      ...baseSummary,
    };
  }

  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    return {
      ...baseSummary,
      statusMessage:
        monitor.currentStatus === "WARNING" && monitor.daysRemaining === null
          ? "Could not retrieve domain expiry information"
          : baseSummary.statusMessage,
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

const createMonitor = async (
  userId,
  {
    name,
    url,
    interval,
    email,
    webhookUrl,
    monitorType,
    domainName,
    alertBeforeDays,
    host,
    port,
    timeout,
  },
) => {
  const normalizedMonitorType = getMonitorType(monitorType);
  const isDomainExpiryMonitor = normalizedMonitorType === "DOMAIN_EXPIRY";
  const isTcpMonitor = normalizedMonitorType === "TCP";
  const normalizedDomainName = isDomainExpiryMonitor ? validateDomainName(domainName) : null;
  const normalizedTcpHost = isTcpMonitor ? validateTcpHost(host) : null;
  const normalizedTcpPort = isTcpMonitor ? validateTcpPort(port) : null;
  const normalizedTcpTimeout = isTcpMonitor ? validateTcpTimeout(timeout) : null;
  const normalizedName = normalizeMonitorName(
    name ??
      normalizedDomainName ??
      (isTcpMonitor ? getTcpTarget(normalizedTcpHost, normalizedTcpPort) : ""),
  );
  const normalizedUrl = isDomainExpiryMonitor
    ? `https://${normalizedDomainName}`
    : isTcpMonitor
      ? getTcpMonitorUrl(normalizedTcpHost, normalizedTcpPort)
      : validateHttpUrl(url);
  const isSslMonitor = normalizedMonitorType === "SSL";
  const normalizedAlertBeforeDays =
    isDomainExpiryMonitor || isSslMonitor
      ? validateAlertBeforeDays(alertBeforeDays ?? 30)
      : null;
  const normalizedInterval =
    isSslMonitor
      ? Math.round(SSL_CHECK_INTERVAL_MS / 1000)
      : normalizedMonitorType === "DOMAIN_EXPIRY"
        ? Math.round(DOMAIN_EXPIRY_CHECK_INTERVAL_MS / 1000)
        : interval === undefined
          ? DEFAULT_MONITOR_INTERVAL_SECONDS
          : validateMonitorInterval(interval);
  const normalizedEmail = normalizeOptionalEmail(email);
  const normalizedWebhookUrl = normalizeOptionalWebhookUrl(webhookUrl);
  const userMonitorCount = await prisma.monitor.count({
    where: {
      userId,
    },
  });

  if (userMonitorCount >= MAX_MONITORS_PER_USER) {
    throw new AppError(
      `Monitor limit reached. You can create up to ${MAX_MONITORS_PER_USER} monitors per account.`,
      400,
    );
  }

  const existingMonitor = await prisma.monitor.findFirst({
    where: {
      userId,
      ...(isDomainExpiryMonitor
        ? {
            domainName: normalizedDomainName,
          }
        : isTcpMonitor
          ? {
              host: normalizedTcpHost,
              port: normalizedTcpPort,
            }
        : {
            url: normalizedUrl,
          }),
      monitorType: normalizedMonitorType,
    },
  });

  if (existingMonitor) {
    throw new AppError(
      isDomainExpiryMonitor
        ? "A domain expiry monitor for this domain already exists."
        : isTcpMonitor
          ? "A TCP monitor for this host and port already exists."
        : "A monitor for this URL and type already exists.",
      409,
    );
  }

  try {
    return await prisma.monitor.create({
      data: {
        userId,
        name: normalizedName,
        url: normalizedUrl,
        domainName: normalizedDomainName,
        host: normalizedTcpHost,
        port: normalizedTcpPort,
        timeout: normalizedTcpTimeout,
        alertBeforeDays: normalizedAlertBeforeDays,
        monitorType: normalizedMonitorType,
        interval: normalizedInterval,
        email: normalizedEmail,
        webhookUrl: normalizedWebhookUrl,
        currentStatus: "HEALTHY",
        lastAlertStatus: "HEALTHY",
        consecutiveFailures: 0,
        consecutiveSuccesses: 0,
      },
    });
  } catch (error) {
    if (!isMonitorNameCompatibilityError(error)) {
      throw error;
    }

    return prisma.monitor.create({
      data: {
        userId,
        url: normalizedUrl,
        domainName: normalizedDomainName,
        host: normalizedTcpHost,
        port: normalizedTcpPort,
        timeout: normalizedTcpTimeout,
        alertBeforeDays: normalizedAlertBeforeDays,
        monitorType: normalizedMonitorType,
        interval: normalizedInterval,
        email: normalizedEmail,
        webhookUrl: normalizedWebhookUrl,
        currentStatus: "HEALTHY",
        lastAlertStatus: "HEALTHY",
        consecutiveFailures: 0,
        consecutiveSuccesses: 0,
      },
    });
  }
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

const ensureUniqueMonitorTarget = async ({
  message,
  monitorId,
  monitorType,
  targetWhere,
  userId,
}) => {
  const existingMonitor = await prisma.monitor.findFirst({
    where: {
      userId,
      monitorType,
      ...targetWhere,
      id: {
        not: monitorId,
      },
    },
  });

  if (existingMonitor) {
    throw new AppError(message, 409);
  }
};

const updateMonitor = async (monitorId, userId, payload = {}) => {
  const existingMonitor = await getMonitorById(monitorId, userId);

  const data = {};

  if (payload.name !== undefined) {
    data.name = normalizeMonitorName(payload.name);
  }

  if (payload.url !== undefined) {
    if (existingMonitor.monitorType !== "HTTP" && existingMonitor.monitorType !== "SSL") {
      throw new AppError("url can only be updated for HTTP and SSL monitors.", 400);
    }

    const normalizedUrl = validateHttpUrl(payload.url);

    await ensureUniqueMonitorTarget({
      message: "A monitor for this URL and type already exists.",
      monitorId,
      monitorType: existingMonitor.monitorType,
      targetWhere: {
        url: normalizedUrl,
      },
      userId,
    });

    data.url = normalizedUrl;

    if (existingMonitor.monitorType === "SSL" && normalizedUrl !== existingMonitor.url) {
      data.sslExpiry = null;
    }
  }

  if (payload.domainName !== undefined) {
    if (existingMonitor.monitorType !== "DOMAIN_EXPIRY") {
      throw new AppError("domainName can only be updated for domain expiry monitors.", 400);
    }

    const normalizedDomainName = validateDomainName(payload.domainName);

    await ensureUniqueMonitorTarget({
      message: "A domain expiry monitor for this domain already exists.",
      monitorId,
      monitorType: existingMonitor.monitorType,
      targetWhere: {
        domainName: normalizedDomainName,
      },
      userId,
    });

    data.domainName = normalizedDomainName;
    data.url = `https://${normalizedDomainName}`;

    if (normalizedDomainName !== existingMonitor.domainName) {
      data.expirationDate = null;
      data.daysRemaining = null;
    }
  }

  if (payload.host !== undefined || payload.port !== undefined) {
    if (existingMonitor.monitorType !== "TCP") {
      throw new AppError("host and port can only be updated for TCP monitors.", 400);
    }

    const normalizedHost =
      payload.host !== undefined ? validateTcpHost(payload.host) : existingMonitor.host;
    const normalizedPort =
      payload.port !== undefined ? validateTcpPort(payload.port) : existingMonitor.port;

    if (!normalizedHost || !normalizedPort) {
      throw new AppError("host and port are required for TCP monitors.", 400);
    }

    await ensureUniqueMonitorTarget({
      message: "A TCP monitor for this host and port already exists.",
      monitorId,
      monitorType: existingMonitor.monitorType,
      targetWhere: {
        host: normalizedHost,
        port: normalizedPort,
      },
      userId,
    });

    data.host = normalizedHost;
    data.port = normalizedPort;
    data.url = getTcpMonitorUrl(normalizedHost, normalizedPort);
  }

  if (payload.timeout !== undefined) {
    if (existingMonitor.monitorType !== "TCP") {
      throw new AppError("timeout can only be updated for TCP monitors.", 400);
    }

    data.timeout = validateTcpTimeout(payload.timeout);
  }

  if (payload.alertBeforeDays !== undefined) {
    if (existingMonitor.monitorType !== "DOMAIN_EXPIRY") {
      throw new AppError(
        "alertBeforeDays can only be updated for domain expiry monitors.",
        400,
      );
    }

    data.alertBeforeDays = validateAlertBeforeDays(payload.alertBeforeDays);
  }

  if (payload.interval !== undefined) {
    if (existingMonitor.monitorType === "SSL" || existingMonitor.monitorType === "DOMAIN_EXPIRY") {
      throw new AppError(
        `${existingMonitor.monitorType === "SSL" ? "SSL" : "Domain expiry"} monitors use a fixed daily check schedule.`,
        400,
      );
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

  if (payload.isPublic !== undefined) {
    if (typeof payload.isPublic !== "boolean") {
      throw new AppError("isPublic must be a boolean value.", 400);
    }

    data.isPublic = payload.isPublic;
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

  return withMonitorCheckLock(monitorId, async () => {
    const monitor = await getMonitorById(monitorId, userId);
    return checkMonitor(monitor, options);
  });
};

const performManualMonitorCheck = async (monitorId, userId) => {
  return withMonitorCheckLock(monitorId, async () => {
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
  });
};

const getAllMonitors = async () => {
  try {
    return await prisma.monitor.findMany({
      orderBy: {
        createdAt: "asc",
      },
    });
  } catch (error) {
    if (!isMonitorNameCompatibilityError(error)) {
      throw error;
    }

    return prisma.monitor.findMany({
      select: {
        id: true,
        url: true,
        userId: true,
        monitorType: true,
        interval: true,
        domainName: true,
        host: true,
        port: true,
        timeout: true,
        alertBeforeDays: true,
        email: true,
        webhookUrl: true,
        isPaused: true,
        failureCount: true,
        consecutiveFailures: true,
        consecutiveSuccesses: true,
        currentStatus: true,
        lastAlertStatus: true,
        lastAlertType: true,
        lastAlertSentAt: true,
        lastManualCheckAt: true,
        lastCheckedAt: true,
        sslExpiry: true,
        expirationDate: true,
        daysRemaining: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });
  }
};

const getMonitorSummaries = async (userId) => {
  let monitors;

  try {
    monitors = await prisma.monitor.findMany({
      where: {
        userId,
      },
      select: {
        id: true,
        name: true,
        url: true,
        monitorType: true,
        interval: true,
        domainName: true,
        host: true,
        port: true,
        timeout: true,
        alertBeforeDays: true,
        isPaused: true,
        currentStatus: true,
        consecutiveFailures: true,
        consecutiveSuccesses: true,
        lastManualCheckAt: true,
        lastCheckedAt: true,
        sslExpiry: true,
        expirationDate: true,
        daysRemaining: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });
  } catch (error) {
    if (!isMonitorNameCompatibilityError(error)) {
      throw error;
    }

    monitors = await prisma.monitor.findMany({
      where: {
        userId,
      },
      select: {
        id: true,
        url: true,
        monitorType: true,
        interval: true,
        domainName: true,
        host: true,
        port: true,
        timeout: true,
        alertBeforeDays: true,
        isPaused: true,
        currentStatus: true,
        consecutiveFailures: true,
        consecutiveSuccesses: true,
        lastManualCheckAt: true,
        lastCheckedAt: true,
        sslExpiry: true,
        expirationDate: true,
        daysRemaining: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });
  }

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
      failureReason: true,
      status: true,
      responseTime: true,
      createdAt: true,
    },
  });

  const responseTimeByMonitorId = new Map();
  const failureReasonByMonitorId = new Map();
  const recentChecksByMonitorId = new Map();

  logs.forEach((log) => {
    if (!responseTimeByMonitorId.has(log.monitorId)) {
      responseTimeByMonitorId.set(log.monitorId, log.responseTime);
    }

    if (!failureReasonByMonitorId.has(log.monitorId)) {
      failureReasonByMonitorId.set(log.monitorId, log.failureReason ?? null);
    }

    if (!recentChecksByMonitorId.has(log.monitorId)) {
      recentChecksByMonitorId.set(log.monitorId, []);
    }

    const recentChecks = recentChecksByMonitorId.get(log.monitorId);

    if (recentChecks.length < DASHBOARD_TIMELINE_LIMIT) {
      recentChecks.push({
        status: log.status,
        responseTime: log.responseTime,
        createdAt: log.createdAt,
      });
    }
  });

  return monitors.map((monitor) => ({
    ...monitor,
    interval: getSafeMonitorInterval(monitor.interval),
    lastResponseTime: responseTimeByMonitorId.get(monitor.id) ?? null,
    recentChecks: recentChecksByMonitorId.get(monitor.id) ?? [],
    sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
    statusMessage:
      monitor.monitorType === "DOMAIN_EXPIRY" &&
      monitor.currentStatus === "WARNING" &&
      monitor.daysRemaining === null
        ? "Could not retrieve domain expiry information"
        : getFailureReasonStatusMessage(
            failureReasonByMonitorId.get(monitor.id) ?? null,
            monitor.monitorType,
          ),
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

  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    return nowTime - lastChecked >= DOMAIN_EXPIRY_CHECK_INTERVAL_MS;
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

const getDashboardSummary = async (userId) => {
  const monitors = await prisma.monitor.findMany({
    where: {
      userId,
    },
    select: {
      id: true,
      monitorType: true,
      currentStatus: true,
      alertBeforeDays: true,
      daysRemaining: true,
      sslExpiry: true,
    },
  });

  if (monitors.length === 0) {
    return {
      total: 0,
      healthy: 0,
      warning: 0,
      down: 0,
      expiringSoon: 0,
      avgResponseTime: null,
    };
  }

  const responseTimeMonitorIds = monitors
    .filter((monitor) => monitor.monitorType === "HTTP" || monitor.monitorType === "TCP")
    .map((monitor) => monitor.id);

  const latestResponseLogs =
    responseTimeMonitorIds.length === 0
      ? []
      : await prisma.monitorLog.findMany({
          where: {
            monitorId: {
              in: responseTimeMonitorIds,
            },
          },
          distinct: ["monitorId"],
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

  const responseTimes = latestResponseLogs
    .map((log) => log.responseTime)
    .filter((responseTime) => typeof responseTime === "number");

  const expiringSoon = monitors.filter((monitor) => {
    if (monitor.monitorType === "SSL") {
      const sslDaysRemaining = getSslDaysRemaining(monitor.sslExpiry);
      return sslDaysRemaining !== null && sslDaysRemaining <= 60;
    }

    if (monitor.monitorType === "DOMAIN_EXPIRY") {
      return (
        typeof monitor.alertBeforeDays === "number" &&
        typeof monitor.daysRemaining === "number" &&
        monitor.daysRemaining <= monitor.alertBeforeDays
      );
    }

    return false;
  }).length;

  return {
    total: monitors.length,
    healthy: monitors.filter((monitor) => monitor.currentStatus === "HEALTHY").length,
    warning: monitors.filter(
      (monitor) => monitor.currentStatus === "WARNING" || monitor.currentStatus === "PENDING",
    ).length,
    down: monitors.filter((monitor) => monitor.currentStatus === "DOWN").length,
    expiringSoon,
    avgResponseTime:
      responseTimes.length === 0
        ? null
        : Math.round(responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length),
  };
};

const getMonitorDetails = async (monitorId, userId) => {
  const monitor = await getMonitorById(monitorId, userId);

  return buildMonitorSummary(monitor);
};

const getMonitorStatus = async (monitorId, userId) => {
  const monitor = await getMonitorById(monitorId, userId);
  const latestLog = await prisma.monitorLog.findFirst({
    where: { monitorId: monitor.id },
    orderBy: {
      createdAt: "desc",
    },
  });

  return {
    currentStatus: monitor.currentStatus,
    failureCount: monitor.failureCount,
    consecutiveFailures: monitor.consecutiveFailures,
    consecutiveSuccesses: monitor.consecutiveSuccesses,
    lastAlertStatus: monitor.lastAlertStatus,
    lastAlertType: monitor.lastAlertType,
    lastAlertSentAt: monitor.lastAlertSentAt,
    lastManualCheckAt: monitor.lastManualCheckAt,
    lastCheckedAt: monitor.lastCheckedAt,
    finalUrl: latestLog?.finalUrl ?? null,
    isPaused: monitor.isPaused,
    lastStatusCode: latestLog?.statusCode ?? null,
    monitorType: monitor.monitorType,
    redirectChain: latestLog?.redirectChain ?? null,
    redirectCount: latestLog?.redirectCount ?? null,
    responseSize: latestLog?.responseSize ?? null,
    sslExpiry: monitor.sslExpiry,
    sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
    sslError: latestLog?.sslError ?? null,
    sslValid: latestLog?.sslValid ?? null,
    domainName: monitor.domainName,
    host: monitor.host,
    port: monitor.port,
    timeout: monitor.timeout,
    alertBeforeDays: monitor.alertBeforeDays,
    expirationDate: monitor.expirationDate,
    daysRemaining: monitor.daysRemaining,
    whoisRegistrar: monitor.whoisRegistrar,
    whoisCreatedDate: monitor.whoisCreatedDate,
    whoisUpdatedDate: monitor.whoisUpdatedDate,
    whoisNameServers: monitor.whoisNameServers,
    whoisRegistrant: monitor.whoisRegistrant,
    statusMessage:
      monitor.monitorType === "DOMAIN_EXPIRY" &&
      monitor.currentStatus === "WARNING" &&
      monitor.daysRemaining === null
        ? "Could not retrieve domain expiry information"
        : null,
  };
};

const cleanupOldMonitorLogs = async (now = new Date()) => {
  const cutoffDate = new Date(now.getTime() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const result = await prisma.monitorLog.deleteMany({
    where: {
      createdAt: {
        lt: cutoffDate,
      },
    },
  });

  lastLogCleanupAt = now.getTime();
  return result.count;
};

const cleanupOldMonitorLogsIfDue = async (now = new Date()) => {
  if (lastLogCleanupAt && now.getTime() - lastLogCleanupAt < LOG_CLEANUP_INTERVAL_MS) {
    return 0;
  }

  return cleanupOldMonitorLogs(now);
};

module.exports = {
  cleanupOldMonitorLogs,
  cleanupOldMonitorLogsIfDue,
  createMonitor,
  deleteMonitor,
  getAllMonitors,
  getDashboardSummary,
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
