const { triggerAlertsForMonitor } = require("../services/alertService");
const monitorService = require("../services/monitorService");

const createMonitor = async (req, res) => {
  const { url, interval, email, webhookUrl, monitorType } = req.body || {};

  if (!url) {
    return res.status(400).json({ error: "url is required." });
  }

  const monitor = await monitorService.createMonitor(req.user.id, {
    url,
    interval,
    email,
    webhookUrl,
    monitorType,
  });

  return res.status(201).json(monitor);
};

const getMonitors = async (req, res) => {
  const monitors = await monitorService.getMonitorSummaries(req.user.id);

  return res.json(monitors);
};

const getMonitor = async (req, res) => {
  const monitor = await monitorService.getMonitorDetails(req.params.id, req.user.id);

  return res.json(monitor);
};

const updateMonitor = async (req, res) => {
  const { interval, email, webhookUrl, isPaused } = req.body || {};
  const monitor = await monitorService.updateMonitor(req.params.id, req.user.id, {
    interval,
    email,
    webhookUrl,
    isPaused,
  });

  return res.json(monitor);
};

const deleteMonitor = async (req, res) => {
  await monitorService.deleteMonitor(req.params.id, req.user.id);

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

  return res.json(result);
};

const checkNow = async (req, res) => {
  const result = await monitorService.performManualMonitorCheck(req.params.id, req.user.id);

  await triggerAlertsForMonitor(result.monitor);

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
  getMonitors,
  getMonitor,
  getMonitorStatus,
  checkMonitor,
  checkNow,
  getMonitorLogs,
  updateMonitor,
};
