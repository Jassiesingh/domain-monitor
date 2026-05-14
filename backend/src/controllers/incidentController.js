const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");

const getMonitorTarget = (monitor) => {
  if (monitor.monitorType === "TCP" && monitor.host && monitor.port) {
    return `${monitor.host}:${monitor.port}`;
  }
  return monitor.domainName || monitor.url || "";
};

const getInitials = (name, email) => {
  if (name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return parts[0][0].toUpperCase();
  }
  if (email) return email[0].toUpperCase();
  return "U";
};

const shapeIncident = (incident, monitor) => ({
  id: incident.id,
  monitorId: incident.monitorId,
  monitorName: monitor.name ?? null,
  monitorUrl: monitor.url ?? null,
  monitorTarget: getMonitorTarget(monitor),
  monitorType: monitor.monitorType,
  startedAt: incident.startedAt,
  resolvedAt: incident.resolvedAt ?? null,
  durationSec: incident.duration ?? null,
  cause: incident.cause ?? null,
  lastError: incident.lastError ?? null,
  isActive: !incident.resolvedAt,
  createdAt: incident.createdAt,
});

const shapeComment = (comment, user) => ({
  id: comment.id,
  incidentId: comment.incidentId,
  content: comment.content,
  authorInitials: getInitials(user?.name, user?.email),
  createdAt: comment.createdAt,
});

// GET /incidents
const getIncidents = async (req, res) => {
  const userMonitors = await prisma.monitor.findMany({
    where: { userId: req.user.id },
    select: { id: true, name: true, url: true, monitorType: true, domainName: true, host: true, port: true },
  });

  if (userMonitors.length === 0) {
    return res.json({ incidents: [] });
  }

  const monitorIds = userMonitors.map((m) => m.id);
  const monitorMap = new Map(userMonitors.map((m) => [m.id, m]));

  const incidents = await prisma.incident.findMany({
    where: { monitorId: { in: monitorIds } },
    orderBy: { startedAt: "desc" },
  });

  return res.json({
    incidents: incidents.map((incident) =>
      shapeIncident(incident, monitorMap.get(incident.monitorId)),
    ),
  });
};

// GET /incidents/:id
const getIncident = async (req, res) => {
  const incident = await prisma.incident.findFirst({
    where: { id: req.params.id },
  });

  if (!incident) throw new AppError("Incident not found.", 404);

  const monitor = await prisma.monitor.findFirst({
    where: { id: incident.monitorId, userId: req.user.id },
    select: { id: true, name: true, url: true, monitorType: true, domainName: true, host: true, port: true },
  });

  if (!monitor) throw new AppError("Incident not found.", 404);

  const newerCount = await prisma.incident.count({
    where: { monitorId: incident.monitorId, startedAt: { gt: incident.startedAt } },
  });

  return res.json({
    incident: shapeIncident(incident, monitor),
    incidentNumber: newerCount + 1,
  });
};

// GET /incidents/:id/comments
const getIncidentComments = async (req, res) => {
  const incident = await prisma.incident.findFirst({
    where: { id: req.params.id },
  });

  if (!incident) throw new AppError("Incident not found.", 404);

  const monitor = await prisma.monitor.findFirst({
    where: { id: incident.monitorId, userId: req.user.id },
  });

  if (!monitor) throw new AppError("Incident not found.", 404);

  const comments = await prisma.incidentComment.findMany({
    where: { incidentId: req.params.id },
    orderBy: { createdAt: "asc" },
  });

  return res.json({
    comments: comments.map((c) => shapeComment(c, req.user)),
  });
};

// POST /incidents/:id/comments
const createIncidentComment = async (req, res) => {
  const { content } = req.body || {};

  if (!content || typeof content !== "string" || !content.trim()) {
    throw new AppError("Comment content is required.", 400);
  }

  const incident = await prisma.incident.findFirst({
    where: { id: req.params.id },
  });

  if (!incident) throw new AppError("Incident not found.", 404);

  const monitor = await prisma.monitor.findFirst({
    where: { id: incident.monitorId, userId: req.user.id },
  });

  if (!monitor) throw new AppError("Incident not found.", 404);

  const comment = await prisma.incidentComment.create({
    data: { incidentId: req.params.id, content: content.trim() },
  });

  return res.status(201).json({
    comment: shapeComment(comment, req.user),
  });
};

const getMonitorIncidents = async (req, res) => {
  const monitor = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });

  if (!monitor) throw new AppError("Monitor not found.", 404);

  const incidents = await prisma.incident.findMany({
    where: { monitorId: monitor.id },
    orderBy: { startedAt: "desc" },
  });

  return res.json({
    incidents: incidents.map((incident) => shapeIncident(incident, monitor)),
  });
};

module.exports = {
  getIncidents,
  getIncident,
  getIncidentComments,
  createIncidentComment,
  getMonitorIncidents,
};
