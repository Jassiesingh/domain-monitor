const { triggerAlertsForMonitor } = require("../services/alertService");
const monitorService = require("../services/monitorService");
const notificationService = require("../services/notificationService");

const getMonitorSettingsChanges = (previousMonitor, updatedMonitor, payload = {}) => {
  const changes = [];

  if (payload.name !== undefined && previousMonitor.name !== updatedMonitor.name) {
    changes.push("monitor name");
  }

  if (payload.url !== undefined && previousMonitor.url !== updatedMonitor.url) {
    changes.push("target URL");
  }

  if (
    payload.domainName !== undefined &&
    previousMonitor.domainName !== updatedMonitor.domainName
  ) {
    changes.push("domain name");
  }

  if (
    (payload.host !== undefined && previousMonitor.host !== updatedMonitor.host) ||
    (payload.port !== undefined && previousMonitor.port !== updatedMonitor.port)
  ) {
    changes.push("TCP target");
  }

  if (payload.timeout !== undefined && previousMonitor.timeout !== updatedMonitor.timeout) {
    changes.push("TCP timeout");
  }

  if (
    payload.alertBeforeDays !== undefined &&
    previousMonitor.alertBeforeDays !== updatedMonitor.alertBeforeDays
  ) {
    changes.push("alert threshold");
  }

  if (payload.interval !== undefined && previousMonitor.interval !== updatedMonitor.interval) {
    changes.push("check interval");
  }

  if (payload.email !== undefined && previousMonitor.email !== updatedMonitor.email) {
    changes.push("alert email");
  }

  if (
    payload.webhookUrl !== undefined &&
    previousMonitor.webhookUrl !== updatedMonitor.webhookUrl
  ) {
    changes.push("webhook URL");
  }

  return changes;
};

const createMonitor = async (req, res) => {
  const {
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
  } = req.body || {};
  const normalizedMonitorType =
    typeof monitorType === "string" ? monitorType.trim().toUpperCase() : "";
  const isDomainExpiryRequest =
    normalizedMonitorType === "DOMAIN_EXPIRY" ||
    (typeof domainName === "string" && domainName.trim().length > 0 && !url);
  const isTcpRequest = normalizedMonitorType === "TCP";

  if (isDomainExpiryRequest) {
    if (!domainName) {
      return res.status(400).json({ error: "domainName is required." });
    }
  } else if (isTcpRequest) {
    if (!host) {
      return res.status(400).json({ error: "host is required." });
    }

    if (!port) {
      return res.status(400).json({ error: "port is required." });
    }
  } else if (!url) {
    return res.status(400).json({ error: "url is required." });
  }

  const monitor = await monitorService.createMonitor(req.user.id, {
    name,
    url,
    interval,
    email,
    webhookUrl,
    monitorType: isDomainExpiryRequest ? "DOMAIN_EXPIRY" : monitorType,
    domainName,
    alertBeforeDays,
    host,
    port,
    timeout,
  });
  await notificationService.notifyMonitorCreated(monitor);

  return res.status(201).json(monitor);
};

const getMonitors = async (req, res) => {
  const monitors = await monitorService.getMonitorSummaries(req.user.id);

  return res.json(monitors);
};

const getDashboardSummary = async (req, res) => {
  const summary = await monitorService.getDashboardSummary(req.user.id);

  return res.json(summary);
};

const getMonitor = async (req, res) => {
  const monitor = await monitorService.getMonitorDetails(req.params.id, req.user.id);

  return res.json(monitor);
};

const updateMonitor = async (req, res) => {
  const {
    name,
    url,
    domainName,
    host,
    port,
    timeout,
    alertBeforeDays,
    interval,
    email,
    webhookUrl,
    isPaused,
    isPublic,
  } = req.body || {};
  const previousMonitor = await monitorService.getMonitorById(req.params.id, req.user.id);
  const monitor = await monitorService.updateMonitor(req.params.id, req.user.id, {
    name,
    url,
    domainName,
    host,
    port,
    timeout,
    alertBeforeDays,
    interval,
    email,
    webhookUrl,
    isPaused,
    isPublic,
  });
  const settingsChanges = getMonitorSettingsChanges(previousMonitor, monitor, {
    name,
    url,
    domainName,
    host,
    port,
    timeout,
    alertBeforeDays,
    interval,
    email,
    webhookUrl,
  });

  if (previousMonitor.isPaused !== monitor.isPaused) {
    await (monitor.isPaused
      ? notificationService.notifyMonitorPaused(monitor)
      : notificationService.notifyMonitorResumed(monitor));
  }

  if (settingsChanges.length > 0) {
    await notificationService.notifyMonitorUpdated({
      changes: settingsChanges,
      monitor,
    });
  }

  return res.json(monitor);
};

const deleteMonitor = async (req, res) => {
  const monitor = await monitorService.getMonitorById(req.params.id, req.user.id);

  await monitorService.deleteMonitor(req.params.id, req.user.id);
  await notificationService.notifyMonitorDeleted(monitor);

  return res.status(204).send();
};

const getMonitorStatus = async (req, res) => {
  const status = await monitorService.getMonitorStatus(req.params.id, req.user.id);

  return res.json(status);
};

const checkMonitor = async (req, res) => {
  const result = await monitorService.performMonitorCheck(req.params.id, req.user.id, {
    forceStatus: req.query.forceStatus,
  });

  await triggerAlertsForMonitor(result.monitor);
  await notificationService.notifyManualMonitorCheck({
    monitor: result.monitor,
    result,
  });

  return res.json(result);
};

const checkNow = async (req, res) => {
  const result = await monitorService.performManualMonitorCheck(req.params.id, req.user.id);

  await triggerAlertsForMonitor(result.monitor);
  await notificationService.notifyManualMonitorCheck({
    monitor: result.monitor,
    result,
  });

  return res.json(result);
};

const getMonitorLogs = async (req, res) => {
  const logs = await monitorService.getMonitorLogs(req.params.id, req.user.id, {
    from: req.query.from,
    to: req.query.to,
  });

  return res.json(logs);
};

module.exports = {
  createMonitor,
  deleteMonitor,
  getDashboardSummary,
  getMonitors,
  getMonitor,
  getMonitorStatus,
  checkMonitor,
  checkNow,
  getMonitorLogs,
  updateMonitor,
};
