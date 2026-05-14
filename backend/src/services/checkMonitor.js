const net = require("net");
const tls = require("tls");
const prisma = require("../config/prisma");
const {
  ALERT_FAILURE_THRESHOLD,
  REQUEST_TIMEOUT_MS,
  HTTP_CHECK_RETRY_ATTEMPTS,
} = require("../config/monitor");
const AppError = require("../utils/AppError");
const {
  assertDomainMonitor,
  getDomainExpiryStatus,
  lookupDomainExpiry,
} = require("./domainExpiryService");

const normalizeForcedStatus = (forceStatus) => {
  if (forceStatus === undefined) {
    return undefined;
  }

  const normalizedStatus = String(forceStatus).trim().toUpperCase();

  if (!["UP", "HEALTHY", "DOWN"].includes(normalizedStatus)) {
    throw new AppError("forceStatus must be either HEALTHY or DOWN.", 400);
  }

  return normalizedStatus === "UP" ? "HEALTHY" : normalizedStatus;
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
    return "DOWN";
  }

  if (daysRemaining < 1) {
    return "DOWN";
  }

  if (daysRemaining <= 30) {
    return "WARNING";
  }

  return "HEALTHY";
};

const isHealthyStatus = (status) => status === "HEALTHY" || status === "RECOVERED";

const isDownStatus = (status) => status === "DOWN";

const resolveNextMonitorState = (monitor, checkStatus) => {
  const consecutiveFailures =
    checkStatus === "DOWN" ? (monitor.consecutiveFailures ?? 0) + 1 : 0;
  const consecutiveSuccesses =
    checkStatus === "HEALTHY" ? (monitor.consecutiveSuccesses ?? 0) + 1 : 0;

  if (checkStatus === "DOWN") {
    return {
      consecutiveFailures,
      consecutiveSuccesses: 0,
      nextStatus:
        consecutiveFailures >= ALERT_FAILURE_THRESHOLD ? "DOWN" : "PENDING",
    };
  }

  if (checkStatus === "WARNING") {
    return {
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      nextStatus: "WARNING",
    };
  }

  if (isDownStatus(monitor.currentStatus)) {
    return {
      consecutiveFailures: 0,
      consecutiveSuccesses,
      nextStatus: "RECOVERED",
    };
  }

  if (monitor.currentStatus === "RECOVERED") {
    return {
      consecutiveFailures: 0,
      consecutiveSuccesses,
      nextStatus: "HEALTHY",
    };
  }

  return {
    consecutiveFailures: 0,
    consecutiveSuccesses,
    nextStatus: "HEALTHY",
  };
};

const DNS_ERROR_CODES = new Set(["ENOTFOUND", "EAI_AGAIN", "EAI_FAIL", "ENODATA", "ESERVFAIL"]);
const SSL_ERROR_CODES = new Set([
  "CERT_HAS_EXPIRED",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "ERR_SSL_CERT_ALTNAME_INVALID",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
]);
const TCP_CONNECTION_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ENETUNREACH",
]);
const INVALID_HOST_ERROR_CODES = new Set(["EINVAL", "ERR_INVALID_ARG_VALUE"]);
const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);
const MAX_HTTP_REDIRECTS = 10;

const getEmptyHttpDiagnostics = () => ({
  finalUrl: null,
  redirectChain: null,
  redirectCount: null,
  responseSize: null,
  sslError: null,
  sslValid: null,
});

const getErrorCode = (error) => {
  if (!error || typeof error !== "object") {
    return null;
  }

  return error.code ?? error.cause?.code ?? null;
};

const getErrorMessage = (error) => {
  if (!error || typeof error !== "object") {
    return "";
  }

  return String(error.message ?? error.cause?.message ?? "").toLowerCase();
};

const classifyFailureReason = (error, { timedOut = false } = {}) => {
  if (timedOut || error?.name === "AbortError") {
    return "TIMEOUT";
  }

  const errorCode = getErrorCode(error);
  const errorMessage = getErrorMessage(error);

  if (errorCode && DNS_ERROR_CODES.has(errorCode)) {
    return "DNS_FAILURE";
  }

  if (errorCode === "ETIMEDOUT") {
    return "TIMEOUT";
  }

  if (
    (errorCode && SSL_ERROR_CODES.has(errorCode)) ||
    errorMessage.includes("ssl") ||
    errorMessage.includes("tls") ||
    errorMessage.includes("certificate") ||
    errorMessage.includes("hostname/ip does not match certificate")
  ) {
    return "SSL_ISSUE";
  }

  if (errorCode && INVALID_HOST_ERROR_CODES.has(errorCode)) {
    return "INVALID_HOST";
  }

  if (errorCode && TCP_CONNECTION_ERROR_CODES.has(errorCode)) {
    return "CONNECTION_FAILED";
  }

  return null;
};

const isRedirectStatus = (statusCode) => REDIRECT_STATUS_CODES.has(statusCode);

const getRedirectUrl = (currentUrl, locationHeader) => {
  if (!locationHeader) {
    return null;
  }

  try {
    return new URL(locationHeader, currentUrl).toString();
  } catch {
    return null;
  }
};

const getResponseSize = async (response) => {
  const contentLength = response.headers.get("content-length");

  if (contentLength) {
    const parsedContentLength = Number(contentLength);

    if (Number.isSafeInteger(parsedContentLength) && parsedContentLength >= 0) {
      return parsedContentLength;
    }
  }

  if (!response.body || typeof response.body.getReader !== "function") {
    return null;
  }

  const reader = response.body.getReader();
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      return totalBytes;
    }

    totalBytes += value?.byteLength ?? 0;

    if (!Number.isSafeInteger(totalBytes)) {
      return null;
    }
  }
};

const getSslErrorText = (error) => {
  if (!error) {
    return null;
  }

  return String(error.code ?? error.message ?? error).slice(0, 240);
};

const getHttpsCertificateInfo = async (url) => {
  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    return {
      sslExpiry: null,
      sslError: null,
      sslValid: null,
    };
  }

  if (parsedUrl.protocol !== "https:") {
    return {
      sslExpiry: null,
      sslError: null,
      sslValid: null,
    };
  }

  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: parsedUrl.hostname,
        port: parsedUrl.port ? Number(parsedUrl.port) : 443,
        rejectUnauthorized: false,
        servername: parsedUrl.hostname,
      },
      () => {
        const certificate = socket.getPeerCertificate();
        const sslExpiry = certificate?.valid_to ? new Date(certificate.valid_to) : null;
        const sslStatus = getSslStatus(sslExpiry);

        socket.end();

        resolve({
          sslExpiry,
          sslError: socket.authorizationError ? String(socket.authorizationError) : null,
          sslValid: Boolean(socket.authorized) && sslStatus !== "DOWN",
        });
      },
    );

    socket.setTimeout(REQUEST_TIMEOUT_MS, () => {
      socket.destroy();
      resolve({
        sslExpiry: null,
        sslError: "TIMEOUT",
        sslValid: false,
      });
    });

    socket.on("error", (error) => {
      resolve({
        sslExpiry: null,
        sslError: getSslErrorText(error) ?? "SSL_ISSUE",
        sslValid: false,
      });
    });
  });
};

const executeHttpAttempt = async (monitor) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();

  let currentUrl = monitor.url;
  let finalUrl = monitor.url;
  let redirectChain = [];
  let responseSize = null;
  let status = "DOWN";
  let statusCode = null;
  let responseTime = 0;
  let failureReason = null;

  try {
    while (true) {
      const response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
      });

      responseTime = Date.now() - startedAt;
      statusCode = response.status;
      finalUrl = currentUrl;

      if (isRedirectStatus(response.status)) {
        const nextUrl = getRedirectUrl(currentUrl, response.headers.get("location"));

        if (!nextUrl) {
          failureReason = "INVALID_REDIRECT";
          break;
        }

        if (redirectChain.length >= MAX_HTTP_REDIRECTS) {
          finalUrl = nextUrl;
          failureReason = "TOO_MANY_REDIRECTS";
          break;
        }

        redirectChain.push({
          from: currentUrl,
          statusCode: response.status,
          to: nextUrl,
        });
        currentUrl = nextUrl;
        finalUrl = nextUrl;
        continue;
      }

      responseSize = await getResponseSize(response).catch(() => null);
      status = response.status < 400 ? "HEALTHY" : "DOWN";
      failureReason = response.status < 400 ? null : "HTTP_STATUS";
      break;
    }
  } catch (error) {
    responseTime = Date.now() - startedAt;
    finalUrl = currentUrl;
    failureReason = classifyFailureReason(error, {
      timedOut: error?.name === "AbortError",
    });
  } finally {
    clearTimeout(timeoutId);
  }

  const certificateInfo = await getHttpsCertificateInfo(finalUrl);

  return {
    ...getEmptyHttpDiagnostics(),
    failureReason,
    finalUrl,
    redirectChain,
    redirectCount: redirectChain.length,
    responseSize,
    status,
    statusCode,
    responseTime,
    sslError: certificateInfo.sslError,
    sslExpiry: certificateInfo.sslExpiry,
    sslValid: certificateInfo.sslValid,
  };
};

const runHttpCheck = async (monitor) => {
  let lastAttemptResult = null;

  for (let attempt = 1; attempt <= HTTP_CHECK_RETRY_ATTEMPTS; attempt += 1) {
    const attemptResult = await executeHttpAttempt(monitor);
    lastAttemptResult = attemptResult;

    if (attemptResult.status === "HEALTHY") {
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
        const validFrom = certificate?.valid_from ? new Date(certificate.valid_from) : null;
        const sansRaw = certificate?.subjectaltname ?? null;
        const sslSans = sansRaw
          ? sansRaw.split(",").map((s) => s.trim().replace(/^DNS:/, "")).filter(Boolean)
          : null;
        const responseTime = Date.now() - startedAt;

        socket.end();

        resolve({
          failureReason: null,
          status: getSslStatus(validTo),
          statusCode: null,
          responseTime,
          sslExpiry: validTo,
          sslValidFrom: validFrom,
          sslIssuer: certificate?.issuer?.O ?? certificate?.issuer?.CN ?? null,
          sslSubject: certificate?.subject?.CN ?? null,
          sslSerialNumber: certificate?.serialNumber ?? null,
          sslKeyBits: certificate?.bits ?? null,
          sslKeyType: certificate?.asn1Curve ? "EC" : (certificate?.bits ? "RSA" : null),
          sslSans,
          sslDaysRemaining: getSslDaysRemaining(validTo),
        });
      },
    );

    socket.setTimeout(REQUEST_TIMEOUT_MS, () => {
      socket.destroy();
      resolve({
        failureReason: "TIMEOUT",
        status: "DOWN",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
        sslValidFrom: null,
        sslIssuer: null,
        sslSubject: null,
        sslSerialNumber: null,
        sslKeyBits: null,
        sslKeyType: null,
        sslSans: null,
        sslDaysRemaining: null,
      });
    });

    socket.on("error", (error) => {
      resolve({
        failureReason: classifyFailureReason(error) ?? "SSL_ISSUE",
        status: "DOWN",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
        sslValidFrom: null,
        sslIssuer: null,
        sslSubject: null,
        sslSerialNumber: null,
        sslKeyBits: null,
        sslKeyType: null,
        sslSans: null,
        sslDaysRemaining: null,
      });
    });
  });

const runDomainExpiryCheck = async (monitor) => {
  assertDomainMonitor(monitor);

  const startedAt = Date.now();
  const lookupResult = await lookupDomainExpiry(monitor.domainName);
  const status = getDomainExpiryStatus({
    alertBeforeDays: monitor.alertBeforeDays,
    daysRemaining: lookupResult.daysRemaining,
    hasLookupFailure: Boolean(lookupResult.warningMessage),
  });

  return {
    daysRemaining: lookupResult.daysRemaining,
    expirationDate: lookupResult.expirationDate,
    failureReason: lookupResult.warningMessage ? "DOMAIN_EXPIRY_LOOKUP_FAILED" : null,
    responseTime: Date.now() - startedAt,
    sslExpiry: null,
    status,
    statusCode: null,
    whoisRegistrar: lookupResult.whoisRegistrar ?? null,
    whoisCreatedDate: lookupResult.whoisCreatedDate ?? null,
    whoisUpdatedDate: lookupResult.whoisUpdatedDate ?? null,
    whoisNameServers: lookupResult.whoisNameServers ?? null,
    whoisRegistrant: lookupResult.whoisRegistrant ?? null,
    warningMessage: lookupResult.warningMessage,
  };
};

const runTcpCheck = async (monitor) =>
  new Promise((resolve) => {
    const socket = new net.Socket();
    const startedAt = Date.now();
    const timeoutMs =
      Number.isInteger(monitor.timeout) && monitor.timeout > 0 ? monitor.timeout : REQUEST_TIMEOUT_MS;
    let settled = false;

    const finish = (result) => {
      if (settled) {
        return;
      }

      settled = true;
      socket.removeAllListeners();

      if (!socket.destroyed) {
        socket.destroy();
      }

      resolve(result);
    };

    socket.setTimeout(timeoutMs);

    socket.once("connect", () => {
      finish({
        failureReason: null,
        status: "HEALTHY",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
      });
    });

    socket.once("timeout", () => {
      finish({
        failureReason: "TIMEOUT",
        status: "DOWN",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
      });
    });

    socket.once("error", (error) => {
      finish({
        failureReason: classifyFailureReason(error) ?? "CONNECTION_FAILED",
        status: "DOWN",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
      });
    });

    try {
      socket.connect({
        host: monitor.host,
        port: monitor.port,
      });
    } catch (error) {
      finish({
        failureReason: classifyFailureReason(error) ?? "INVALID_HOST",
        status: "DOWN",
        statusCode: null,
        responseTime: Date.now() - startedAt,
        sslExpiry: null,
      });
    }
  });

const buildForcedResult = (forcedStatus) => ({
  ...getEmptyHttpDiagnostics(),
  failureReason: null,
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

  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    return runDomainExpiryCheck(monitor);
  }

  if (monitor.monitorType === "TCP") {
    return runTcpCheck(monitor);
  }

  return runHttpCheck(monitor);
};

const buildLastError = (result) => {
  if (result.statusCode && result.statusCode >= 400) {
    return `HTTP ${result.statusCode}`;
  }
  return result.failureReason ?? null;
};

const syncIncident = async (monitorId, result) => {
  const checkFailed = result.status === "DOWN";

  if (checkFailed) {
    const openIncident = await prisma.incident.findFirst({
      where: { monitorId, resolvedAt: null },
    });

    if (!openIncident) {
      await prisma.incident.create({
        data: {
          monitorId,
          startedAt: new Date(),
          cause: result.failureReason ?? null,
          lastError: buildLastError(result),
        },
      });
    }
  } else {
    const openIncident = await prisma.incident.findFirst({
      where: { monitorId, resolvedAt: null },
    });

    if (openIncident) {
      const resolvedAt = new Date();
      const duration = Math.round((resolvedAt.getTime() - openIncident.startedAt.getTime()) / 1000);
      await prisma.incident.update({
        where: { id: openIncident.id },
        data: { resolvedAt, duration },
      });
    }
  }
};

const checkMonitor = async (monitor, options = {}) => {
  const forcedStatus = monitor.monitorType === "HTTP" ? normalizeForcedStatus(options.forceStatus) : undefined;
  const result = await runMonitorCheck(monitor, forcedStatus);
  const previousStatus = monitor.currentStatus;
  const {
    consecutiveFailures,
    consecutiveSuccesses,
    nextStatus,
  } = resolveNextMonitorState(monitor, result.status);
  const statusChanged = nextStatus !== previousStatus;
  const changedAt = statusChanged ? new Date() : null;

  const [updatedMonitor, log] = await prisma.$transaction([
    prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        consecutiveFailures,
        consecutiveSuccesses,
        currentStatus: nextStatus,
        failureCount: consecutiveFailures,
        lastCheckedAt: new Date(),
        sslExpiry: result.sslExpiry,
        sslValidFrom: result.sslValidFrom ?? null,
        sslIssuer: result.sslIssuer ?? null,
        sslSubject: result.sslSubject ?? null,
        sslSerialNumber: result.sslSerialNumber ?? null,
        sslKeyBits: result.sslKeyBits ?? null,
        sslKeyType: result.sslKeyType ?? null,
        sslSans: result.sslSans ?? null,
        expirationDate: result.expirationDate ?? null,
        daysRemaining: result.daysRemaining ?? null,
        whoisRegistrar: result.whoisRegistrar ?? null,
        whoisCreatedDate: result.whoisCreatedDate ?? null,
        whoisUpdatedDate: result.whoisUpdatedDate ?? null,
        whoisNameServers: result.whoisNameServers ?? null,
        whoisRegistrant: result.whoisRegistrant ?? null,
      },
    }),
    prisma.monitorLog.create({
      data: {
        monitorId: monitor.id,
        failureReason: result.failureReason,
        finalUrl: result.finalUrl ?? null,
        redirectChain: result.redirectChain ?? null,
        redirectCount: result.redirectCount ?? null,
        responseSize: result.responseSize ?? null,
        status: nextStatus,
        previousStatus: statusChanged ? previousStatus : null,
        newStatus: statusChanged ? nextStatus : null,
        statusCode: result.statusCode,
        responseTime: result.responseTime,
        sslError: result.sslError ?? null,
        sslValid: result.sslValid ?? null,
        sslDaysRemaining: result.sslDaysRemaining ?? null,
        statusChanged,
        changedAt,
      },
    }),
  ]);

  await syncIncident(monitor.id, result);

  return {
    monitor: updatedMonitor,
    currentStatus: updatedMonitor.currentStatus,
    failureCount: updatedMonitor.failureCount,
    consecutiveFailures: updatedMonitor.consecutiveFailures,
    consecutiveSuccesses: updatedMonitor.consecutiveSuccesses,
    lastAlertStatus: updatedMonitor.lastAlertStatus,
    lastAlertType: updatedMonitor.lastAlertType,
    lastAlertSentAt: updatedMonitor.lastAlertSentAt,
    lastCheckedAt: updatedMonitor.lastCheckedAt,
    sslExpiry: updatedMonitor.sslExpiry,
    expirationDate: updatedMonitor.expirationDate,
    daysRemaining: updatedMonitor.daysRemaining,
    whoisRegistrar: updatedMonitor.whoisRegistrar,
    whoisCreatedDate: updatedMonitor.whoisCreatedDate,
    whoisUpdatedDate: updatedMonitor.whoisUpdatedDate,
    whoisNameServers: updatedMonitor.whoisNameServers,
    whoisRegistrant: updatedMonitor.whoisRegistrant,
    failureReason: log.failureReason,
    status: log.status,
    statusChanged: log.statusChanged,
    previousStatus: log.previousStatus,
    newStatus: log.newStatus,
    changedAt: log.changedAt,
    finalUrl: log.finalUrl,
    redirectChain: log.redirectChain,
    redirectCount: log.redirectCount,
    responseSize: log.responseSize,
    statusCode: log.statusCode,
    responseTime: log.responseTime,
    sslError: log.sslError,
    warningMessage: result.warningMessage ?? null,
    sslValid: log.sslValid,
    createdAt: log.createdAt,
  };
};

module.exports = {
  checkMonitor,
  getSslDaysRemaining,
  getSslStatus,
};
