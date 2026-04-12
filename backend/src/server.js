const app = require("./app");
const { isSchedulerRunning, startMonitorScheduler } = require("./scheduler/monitorScheduler");

const port = Number(process.env.PORT) || 3000;
const runMonitorScheduler = process.env.RUN_MONITOR_SCHEDULER !== "false";

app.listen(port, () => {
  console.log(`Server running on port: http://localhost:${port}`);

  if (runMonitorScheduler && !isSchedulerRunning()) {
    startMonitorScheduler();
    console.log("Monitor scheduler started");
    return;
  }

  if (runMonitorScheduler) {
    console.log("Monitor scheduler was already running in this process");
    return;
  }

  console.log("Monitor scheduler disabled for this process");
});