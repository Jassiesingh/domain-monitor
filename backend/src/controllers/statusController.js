const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");

const SUCCESS_STATUSES = ["HEALTHY", "RECOVERED"];

const rangeDate = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d;
};

const getSslDaysRemaining = (sslExpiry) => {
  if (!sslExpiry) return null;
  return Math.ceil((new Date(sslExpiry).getTime() - Date.now()) / 86_400_000);
};

const getMonitorTarget = (monitor) => {
  if (monitor.monitorType === "TCP" && monitor.host && monitor.port) {
    return `${monitor.host}:${monitor.port}`;
  }
  return monitor.domainName || monitor.url || "";
};

const buildUptimeBars = (logs) => {
  const now = new Date();
  const bars = [];

  for (let i = 29; i >= 0; i--) {
    const dayStart = new Date(now);
    dayStart.setDate(now.getDate() - i);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayStart.getDate() + 1);

    const dayLogs = logs.filter((l) => {
      const t = new Date(l.createdAt).getTime();
      return t >= dayStart.getTime() && t < dayEnd.getTime();
    });

    let status;
    if (dayLogs.length === 0) {
      status = "no-data";
    } else {
      const upCount = dayLogs.filter((l) => SUCCESS_STATUSES.includes(l.status)).length;
      const pct = (upCount / dayLogs.length) * 100;
      status = pct >= 99.9 ? "up" : pct >= 95 ? "degraded" : "down";
    }

    bars.push({ date: dayStart.toISOString().split("T")[0], status });
  }

  return bars;
};

const getPublicStatus = async (req, res) => {
  const { publicId } = req.params;

  const user = await prisma.user.findUnique({
    where: { publicStatusId: publicId },
    select: { id: true, name: true, statusPageEnabled: true },
  });

  if (!user) throw new AppError("Status page not found.", 404);
  if (!user.statusPageEnabled) throw new AppError("This status page is currently unavailable.", 410);

  const monitors = await prisma.monitor.findMany({
    where: { userId: user.id, isPublic: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true, name: true, url: true, domainName: true, host: true, port: true,
      monitorType: true, currentStatus: true, lastCheckedAt: true, isPaused: true,
      sslExpiry: true, daysRemaining: true,
    },
  });

  const monitorIds = monitors.map((m) => m.id);

  if (monitorIds.length === 0) {
    return res.json({ ownerName: user.name ?? null, allOperational: true, activeIncidentCount: 0, monitors: [], recentIncidents: [] });
  }

  const [allLogs, allActiveIncidents, recentIncidentsRaw] = await Promise.all([
    prisma.monitorLog.findMany({
      where: { monitorId: { in: monitorIds }, createdAt: { gte: rangeDate(30) } },
      select: { monitorId: true, status: true, createdAt: true },
    }),
    prisma.incident.findMany({
      where: { monitorId: { in: monitorIds }, resolvedAt: null },
      select: { id: true, monitorId: true, startedAt: true, cause: true, lastError: true },
    }),
    prisma.incident.findMany({
      where: { monitorId: { in: monitorIds }, resolvedAt: { not: null } },
      orderBy: { resolvedAt: "desc" },
      take: 5,
      select: { id: true, monitorId: true, startedAt: true, resolvedAt: true, duration: true, cause: true },
    }),
  ]);

  const logsByMonitor = new Map();
  for (const log of allLogs) {
    if (!logsByMonitor.has(log.monitorId)) logsByMonitor.set(log.monitorId, []);
    logsByMonitor.get(log.monitorId).push(log);
  }

  const incidentsByMonitor = new Map();
  for (const inc of allActiveIncidents) {
    if (!incidentsByMonitor.has(inc.monitorId)) incidentsByMonitor.set(inc.monitorId, []);
    incidentsByMonitor.get(inc.monitorId).push(inc);
  }

  const monitorMap = new Map(monitors.map((m) => [m.id, m]));

  const monitorsOut = monitors.map((monitor) => {
    const logs = logsByMonitor.get(monitor.id) ?? [];
    const activeIncidents = (incidentsByMonitor.get(monitor.id) ?? []).map((i) => ({
      id: i.id, startedAt: i.startedAt, cause: i.cause ?? null, lastError: i.lastError ?? null,
    }));
    const upCount = logs.filter((l) => SUCCESS_STATUSES.includes(l.status)).length;

    return {
      id: monitor.id,
      name: monitor.name,
      target: getMonitorTarget(monitor),
      monitorType: monitor.monitorType,
      currentStatus: monitor.currentStatus,
      lastCheckedAt: monitor.lastCheckedAt,
      isPaused: monitor.isPaused,
      sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
      daysRemaining: monitor.daysRemaining ?? null,
      uptime30d: logs.length === 0 ? null : Number(((upCount / logs.length) * 100).toFixed(2)),
      uptimeBars: buildUptimeBars(logs),
      activeIncidents,
    };
  });

  const allOperational = monitorsOut.every(
    (m) => m.isPaused || m.currentStatus === "HEALTHY" || m.currentStatus === "RECOVERED",
  );
  const activeIncidentCount = monitorsOut.reduce((s, m) => s + m.activeIncidents.length, 0);

  const recentIncidents = recentIncidentsRaw.map((inc) => {
    const mon = monitorMap.get(inc.monitorId);
    return {
      id: inc.id, monitorId: inc.monitorId,
      monitorName: mon?.name ?? null,
      monitorTarget: mon ? getMonitorTarget(mon) : "",
      startedAt: inc.startedAt, resolvedAt: inc.resolvedAt,
      durationSec: inc.duration ?? null, cause: inc.cause ?? null,
    };
  });

  return res.json({ ownerName: user.name ?? null, allOperational, activeIncidentCount, monitors: monitorsOut, recentIncidents });
};

module.exports = { getPublicStatus };
