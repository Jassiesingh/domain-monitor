const cron = require("node-cron");
const { SCHEDULER_CRON_EXPRESSION } = require("../config/monitor");
const { triggerAlertsForMonitor } = require("../services/alertService");
const monitorService = require("../services/monitorService");

let schedulerTask = null;
let activeSchedulerRun = null;

const runMonitorScheduler = async () => {
  if (activeSchedulerRun) {
    return activeSchedulerRun;
  }

  activeSchedulerRun = (async () => {
    const now = new Date();
    await monitorService.cleanupOldMonitorLogsIfDue(now);

    const monitors = await monitorService.getAllMonitors();
    const dueMonitors = monitors.filter((monitor) =>
      monitorService.shouldRunScheduledCheck(monitor, now),
    );

    await Promise.allSettled(
      dueMonitors.map(async (monitor) => {
        try {
          const result = await monitorService.performMonitorCheck(monitor.id);
          await triggerAlertsForMonitor(result.monitor);
        } catch (error) {
          console.error(
            `Scheduled check failed for monitor ${monitor.id}:`,
            error.message,
          );
        }
      }),
    );
  })().finally(() => {
    activeSchedulerRun = null;
  });

  return activeSchedulerRun;
};

const startMonitorScheduler = () => {
  if (schedulerTask) {
    return schedulerTask;
  }

  schedulerTask = cron.schedule(
    SCHEDULER_CRON_EXPRESSION,
    () => {
      runMonitorScheduler().catch((error) => {
        console.error("Monitor scheduler failed:", error.message);
      });
    },
    {
      noOverlap: true,
    },
  );

  return schedulerTask;
};

const isSchedulerRunning = () => Boolean(schedulerTask);

module.exports = {
  isSchedulerRunning,
  runMonitorScheduler,
  startMonitorScheduler,
};
