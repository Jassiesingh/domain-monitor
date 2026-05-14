const nodemailer = require("nodemailer");
const prisma = require("../config/prisma");
const { DEFAULT_NOTIFICATION_PREFERENCES } = require("./authService");
const { getSslDaysRemaining } = require("./checkMonitor");
const { getDomainAlertStage } = require("./domainExpiryService");
const notificationService = require("./notificationService");
const { buildDownEmail, buildRecoveryEmail, formatAlertTime, formatDuration } = require("./emailTemplates");

const WARNING_THRESHOLDS = [30, 14, 7, 3, 1];

const formatStatusLabel = (status) => {
  if (status === "HEALTHY") return "Healthy";
  if (status === "WARNING") return "Warning";
  if (status === "PENDING") return "Verifying...";
  if (status === "DOWN") return "Down";
  if (status === "RECOVERED") return "Recovered";
  return status;
};

const getMonitorTarget = (monitor) => {
  if (monitor.monitorType === "TCP" && monitor.host && monitor.port) {
    return `${monitor.host}:${monitor.port}`;
  }
  return monitor.domainName || monitor.url;
};

const getSslAlertStage = (monitor) => {
  if (monitor.monitorType !== "SSL" || monitor.currentStatus !== "WARNING" || !monitor.sslExpiry) {
    return null;
  }
  const daysRemaining = getSslDaysRemaining(monitor.sslExpiry);
  if (daysRemaining === null) return null;
  const applicableThresholds = monitor.alertBeforeDays
    ? WARNING_THRESHOLDS.filter((t) => t <= monitor.alertBeforeDays)
    : WARNING_THRESHOLDS;
  const matchingThreshold = applicableThresholds.filter((t) => daysRemaining <= t).pop();
  return matchingThreshold ? `WARNING_SSL_${matchingThreshold}_DAYS` : null;
};

const getWarningAlertType = (monitor) => {
  if (monitor.currentStatus !== "WARNING") return null;
  if (monitor.monitorType === "SSL") return getSslAlertStage(monitor);
  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    const domainAlertStage = getDomainAlertStage(monitor);
    return domainAlertStage ? `WARNING_${domainAlertStage}` : null;
  }
  return "WARNING";
};

const isWarningAlertType = (alertType) =>
  typeof alertType === "string" && alertType.startsWith("WARNING_");

const getAlertEvent = (monitor) => {
  const lastAlertType = monitor.lastAlertType ?? monitor.lastAlertStatus ?? null;
  if (monitor.currentStatus === "DOWN") {
    return lastAlertType === "DOWN" ? null : { eventType: "DOWN", alertType: "DOWN" };
  }
  if (monitor.currentStatus === "RECOVERED") {
    return lastAlertType === "DOWN" ? { eventType: "RECOVERED", alertType: "RECOVERED" } : null;
  }
  if (monitor.currentStatus === "WARNING") {
    const warningAlertType = getWarningAlertType(monitor);
    if (!warningAlertType || warningAlertType === lastAlertType) return null;
    return { eventType: "WARNING", alertType: warningAlertType };
  }
  return null;
};

const getEmailNotificationPreferenceKey = ({ eventType, monitor }) => {
  if (eventType === "DOWN") return "notifyOnDown";
  if (eventType === "RECOVERED") return "notifyOnRecovery";
  if (eventType === "WARNING" && monitor.monitorType === "SSL") return "notifyOnSSLWarning";
  if (eventType === "WARNING" && monitor.monitorType === "DOMAIN_EXPIRY") return "notifyOnDomainWarning";
  return null;
};

const getUserAlertPreferences = async (userId) => {
  if (!userId) return DEFAULT_NOTIFICATION_PREFERENCES;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { notifyOnDown: true, notifyOnRecovery: true, notifyOnSSLWarning: true, notifyOnDomainWarning: true },
  });
  if (!user) return DEFAULT_NOTIFICATION_PREFERENCES;
  return {
    notifyOnDown: typeof user.notifyOnDown === "boolean" ? user.notifyOnDown : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnDown,
    notifyOnRecovery: typeof user.notifyOnRecovery === "boolean" ? user.notifyOnRecovery : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnRecovery,
    notifyOnSSLWarning: typeof user.notifyOnSSLWarning === "boolean" ? user.notifyOnSSLWarning : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnSSLWarning,
    notifyOnDomainWarning: typeof user.notifyOnDomainWarning === "boolean" ? user.notifyOnDomainWarning : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnDomainWarning,
  };
};

const shouldSendEmailAlert = async ({ eventType, monitor }) => {
  const preferenceKey = getEmailNotificationPreferenceKey({ eventType, monitor });
  if (!preferenceKey) return true;
  const preferences = await getUserAlertPreferences(monitor.userId);
  return preferences[preferenceKey] !== false;
};

// Fetch incident data to enrich the email template
const getIncidentForEmail = async (monitorId, eventType) => {
  try {
    if (eventType === "DOWN") {
      return await prisma.incident.findFirst({
        where: { monitorId, resolvedAt: null },
        orderBy: { startedAt: "desc" },
        select: { id: true, startedAt: true, cause: true, lastError: true },
      });
    }
    if (eventType === "RECOVERED") {
      return await prisma.incident.findFirst({
        where: { monitorId, resolvedAt: { not: null } },
        orderBy: { resolvedAt: "desc" },
        select: { id: true, startedAt: true, resolvedAt: true, duration: true, cause: true },
      });
    }
  } catch {
    // Non-fatal — fall back to plain email without incident link
  }
  return null;
};

// Plain text fallback for WARNING alerts (no HTML template for these)
const getWarningAlertText = ({ monitor, timestamp }) =>
  [
    `Monitor name: ${monitor.name?.trim() || getMonitorTarget(monitor)}`,
    `Monitor type: ${monitor.monitorType}`,
    `Target: ${getMonitorTarget(monitor)}`,
    `Event time: ${formatAlertTime(timestamp)}`,
    `Current status: ${formatStatusLabel(monitor.currentStatus)}`,
    ...(monitor.monitorType === "SSL" ? [`Days remaining: ${getSslDaysRemaining(monitor.sslExpiry) ?? "Unavailable"}`] : []),
    ...(monitor.monitorType === "DOMAIN_EXPIRY" ? [`Days remaining: ${monitor.daysRemaining ?? "Unavailable"}`] : []),
  ].join("\n");

const getEmailTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
};

const sendEmailAlert = async ({ eventType, monitor, timestamp }) => {
  if (!monitor.email) return;
  if (!(await shouldSendEmailAlert({ eventType, monitor }))) return;

  const transporter = getEmailTransporter();
  if (!transporter) {
    console.error(`Email alert skipped for monitor ${monitor.id}: SMTP is not configured.`);
    return;
  }

  const fromAddress = process.env.ALERT_FROM_EMAIL || process.env.SMTP_USER;
  const appUrl = (process.env.FRONTEND_URL || "").replace(/\/$/, "");
  const monitorName = monitor.name?.trim() || getMonitorTarget(monitor);
  const target = getMonitorTarget(monitor);

  let subject, html, text;

  if (eventType === "DOWN") {
    const incident = await getIncidentForEmail(monitor.id, "DOWN");
    ({ subject, html, text } = buildDownEmail({
      monitorName,
      monitorType: monitor.monitorType,
      target,
      detectedAt: formatAlertTime(incident?.startedAt ?? timestamp),
      cause: incident?.cause ?? null,
      lastError: incident?.lastError ?? null,
      incidentId: incident?.id ?? null,
      appUrl,
    }));
  } else if (eventType === "RECOVERED") {
    const incident = await getIncidentForEmail(monitor.id, "RECOVERED");
    ({ subject, html, text } = buildRecoveryEmail({
      monitorName,
      monitorType: monitor.monitorType,
      target,
      wentDownAt: formatAlertTime(incident?.startedAt ?? null),
      recoveredAt: formatAlertTime(incident?.resolvedAt ?? timestamp),
      durationSec: incident?.duration ?? null,
      incidentId: incident?.id ?? null,
      appUrl,
    }));
  } else {
    // WARNING — plain text only
    const name = monitorName;
    subject = `⚠️ ${name} warning — PulsePanel`;
    text = getWarningAlertText({ monitor, timestamp });
  }

  console.log("Sending alert email to:", monitor.email, "for monitor:", monitorName);

  try {
    await transporter.sendMail({
      from: fromAddress,
      to: monitor.email,
      subject,
      text,
      ...(html ? { html } : {}),
    });
  } catch (error) {
    console.error("Email send failed:", error);
  }
};

const sendWebhookAlert = async ({ eventType, monitor, timestamp }) => {
  if (!monitor.webhookUrl) return;
  const response = await fetch(monitor.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventType,
      monitorName: monitor.name?.trim() || getMonitorTarget(monitor),
      target: getMonitorTarget(monitor),
      monitorType: monitor.monitorType,
      status: monitor.currentStatus,
      timestamp,
      consecutiveFailures: monitor.consecutiveFailures ?? monitor.failureCount ?? 0,
      consecutiveSuccesses: monitor.consecutiveSuccesses ?? 0,
      sslExpiry: monitor.sslExpiry,
      sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
      expirationDate: monitor.expirationDate,
      daysRemaining: monitor.daysRemaining,
    }),
  });
  if (!response.ok) {
    throw new Error(`Webhook responded with ${response.status} ${response.statusText}`);
  }
};

const syncAlertState = async (monitor, alertType) => {
  await prisma.monitor.update({
    where: { id: monitor.id },
    data: { lastAlertStatus: alertType, lastAlertType: alertType, lastAlertSentAt: new Date() },
  });
};

const resetAlertStateIfNeeded = async (monitor) => {
  const lastAlertType = monitor.lastAlertType ?? monitor.lastAlertStatus ?? null;
  if (monitor.currentStatus === "HEALTHY" && (lastAlertType === "RECOVERED" || isWarningAlertType(lastAlertType))) {
    await prisma.monitor.update({
      where: { id: monitor.id },
      data: { lastAlertStatus: "HEALTHY", lastAlertType: "HEALTHY" },
    });
  }
};

const triggerAlertsForMonitor = async (monitor) => {
  const alertEvent = getAlertEvent(monitor);
  if (!alertEvent) {
    await resetAlertStateIfNeeded(monitor);
    return false;
  }

  const timestamp = new Date().toISOString();

  try {
    await sendEmailAlert({ eventType: alertEvent.eventType, monitor, timestamp });
  } catch (error) {
    console.error(`Email alert failed for monitor ${monitor.id}:`, error.message);
  }

  try {
    await sendWebhookAlert({ eventType: alertEvent.eventType, monitor, timestamp });
  } catch (error) {
    console.error(`Webhook alert failed for monitor ${monitor.id}:`, error.message);
  }

  await notificationService.notifyMonitorAlert({ eventType: alertEvent.eventType, monitor });
  await syncAlertState(monitor, alertEvent.alertType);
  return true;
};

module.exports = { triggerAlertsForMonitor };
