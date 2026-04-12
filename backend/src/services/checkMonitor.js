const tls = require("tls");
const prisma = require("../config/prisma");
const { REQUEST_TIMEOUT_MS, HTTP_CHECK_RETRY_ATTEMPTS } = require("../config/monitor");
const AppError = require("../utils/AppError");

const normalizeForcedStatus = (forceStatus) => {
  if (forceStatus === undefined) {
    return undefined;
  }

  if (!["UP", "DOWN"].includes(forceStatus)) {
    throw new AppError("forceStatus must be either UP or DOWN.", 400);
  }

  return forceStatus;
};

const getSslDaysRemaining = (sslExpiry) => {
  if (!sslExpiry) {
    return null;
  }

  return Math.ceil((new Date(sslExpiry).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
};

const getSslStatus = (sslExpiry) => {
  const daysRemaining = getSslDaysRemaining(sslExpiry);

  if (daysRemaining === null) {
    return "CRITICAL";
  }

  if (daysRemaining < 3) {
    return "CRITICAL";
  }

  if (daysRemaining < 7) {
    return "WARNING";
  }

  return "SAFE";
};

const executeHttpAttempt = async (monitor) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();

  let status = "DOWN";
  let statusCode = null;
  let responseTime = 0;

  try {
    const response = await fetch(monitor.url, {
      method: "GET",
      signal: controller.signal,
    });

    responseTime = Date.now() - startedAt;
    statusCode = response.status;
    status = response.status < 400 ? "UP" : "DOWN";
  } catch (_error) {
    responseTime = Date.now() - startedAt;
  } finally {
    clearTimeout(timeoutId);
  }

  return {
    status,
    statusCode,
    responseTime,
    sslExpiry: null,
  };
};

const runHttpCheck = async (monitor) => {
  let lastAttemptResult = null;

  for (let attempt = 1; attempt <= HTTP_CHECK_RETRY_ATTEMPTS; attempt += 1) {
    const attemptResult = await executeHttpAttempt(monitor);
    lastAttemptResult = attemptResult;

    if (attemptResult.status === "UP") {
      return attemptResult;
    }
  }

  return lastAttemptResult;
};

const getHostnameFromUrl = (url) => new URL(url).hostname;

const runSslCheck = async (monitor) =>
  new Promise((resolve) => {
    const hostname = getHostnameFromUrl(monitor.url);
    const startedAt = Date.now();
    const socket = tls.connect(
      {
        host: hostname,
        port: 443,
        servername: hostname,
        rejectUnauthorized: false,
      },
      () => {
        const certificate = socket.getPeerCertificate();
        const validTo = certificate?.valid_to ? new Date(certificate.valid_to) : null;
        const responseTime = Date.now() - startedAt;

        socket.end();

        resolve({
          status: getSslStatus(validTo),
          statusCode: null,
          responseTime,
          sslExpiry: validTo,
        });
      },
    );

    socket.setTimeout(REQUEST_TIMEOUT_MS, () => {
      socket.destroy();
      resolve({
        status: "CRITICAL",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
      });
    });

    socket.on("error", () => {
      resolve({
        status: "CRITICAL",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
      });
    });
  });

const buildForcedResult = (forcedStatus) => ({
  status: forcedStatus,
  statusCode: null,
  responseTime: 0,
  sslExpiry: null,
});

const runMonitorCheck = async (monitor, forcedStatus) => {
  if (forcedStatus) {
    return buildForcedResult(forcedStatus);
  }

  if (monitor.monitorType === "SSL") {
    return runSslCheck(monitor);
  }

  return runHttpCheck(monitor);
};

const getFailureCount = (monitor, result) => {
  if (monitor.monitorType === "SSL") {
    return result.status === "CRITICAL" ? monitor.failureCount + 1 : 0;
  }

  return result.status === "DOWN" ? monitor.failureCount + 1 : 0;
};

const checkMonitor = async (monitor, options = {}) => {
  const forcedStatus = monitor.monitorType === "HTTP" ? normalizeForcedStatus(options.forceStatus) : undefined;
  const result = await runMonitorCheck(monitor, forcedStatus);
  const statusChanged = result.status !== monitor.currentStatus;
  const failureCount = getFailureCount(monitor, result);

  const [updatedMonitor, log] = await prisma.$transaction([
    prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        currentStatus: result.status,
        failureCount,
        lastCheckedAt: new Date(),
        sslExpiry: result.sslExpiry,
      },
    }),
    prisma.monitorLog.create({
      data: {
        monitorId: monitor.id,
        status: result.status,
        statusCode: result.statusCode,
        responseTime: result.responseTime,
        statusChanged,
      },
    }),
  ]);

  return {
    monitor: updatedMonitor,
    currentStatus: updatedMonitor.currentStatus,
    failureCount: updatedMonitor.failureCount,
    lastAlertStatus: updatedMonitor.lastAlertStatus,
    lastAlertSentAt: updatedMonitor.lastAlertSentAt,
    lastCheckedAt: updatedMonitor.lastCheckedAt,
    sslExpiry: updatedMonitor.sslExpiry,
    status: log.status,
    statusChanged: log.statusChanged,
    statusCode: log.statusCode,
    responseTime: log.responseTime,
    createdAt: log.createdAt,
  };
};

module.exports = {
  checkMonitor,
  getSslDaysRemaining,
  getSslStatus,
};
