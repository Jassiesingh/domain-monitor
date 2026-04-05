const nodemailer = require("nodemailer");
const prisma = require("../config/prisma");
const { ALERT_COOLDOWN_MS, ALERT_FAILURE_THRESHOLD } = require("../config/monitor");
const { getSslDaysRemaining } = require("./checkMonitor");

const getSslAlertStage = (monitor) => {
  if (!monitor.sslExpiry) {
    return null;
  }

  const daysRemaining = getSslDaysRemaining(monitor.sslExpiry);

  if (daysRemaining === null) {
    return null;
  }

  if (daysRemaining < 1) {
    return "SSL_EXPIRY_1_DAY";
  }

  if (daysRemaining < 3) {
    return "SSL_EXPIRY_3_DAYS";
  }

  if (daysRemaining < 7) {
    return "SSL_EXPIRY_7_DAYS";
  }

  return null;
};

const getAlertSubject = (monitor) => {
  if (monitor.monitorType === "SSL") {
    const daysRemaining = getSslDaysRemaining(monitor.sslExpiry);
    return `SSL Expiry Alert (${daysRemaining} day${daysRemaining === 1 ? "" : "s"}): ${monitor.url}`;
  }

  if (monitor.currentStatus === "DOWN") {
    return `\u{1F6A8} Site Down: ${monitor.url}`;
  }

  return `\u2705 Site Recovered: ${monitor.url}`;
};

const getAlertBody = ({ monitor, timestamp }) => {
  if (monitor.monitorType === "SSL") {
    return [
      `URL: ${monitor.url}`,
      `Monitor type: SSL`,
      `Current status: ${monitor.currentStatus}`,
      `Certificate expiry: ${monitor.sslExpiry ? new Date(monitor.sslExpiry).toISOString() : "Unavailable"}`,
      `Days remaining: ${getSslDaysRemaining(monitor.sslExpiry) ?? "Unavailable"}`,
      `Timestamp: ${timestamp}`,
    ].join("\n");
  }

  const lines = [
    `URL: ${monitor.url}`,
    `Current status: ${monitor.currentStatus}`,
    `Timestamp: ${timestamp}`,
  ];

  if (monitor.currentStatus === "DOWN") {
    lines.push(`Consecutive failures: ${monitor.failureCount}`);
  }

  return lines.join("\n");
};

const getEmailTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
};

const isCooldownActive = (monitor) => {
  if (!monitor.lastAlertSentAt) {
    return false;
  }

  return Date.now() - new Date(monitor.lastAlertSentAt).getTime() < ALERT_COOLDOWN_MS;
};

const shouldSendHttpDownAlert = (monitor) =>
  monitor.currentStatus === "DOWN" &&
  monitor.failureCount >= ALERT_FAILURE_THRESHOLD &&
  monitor.lastAlertStatus !== "DOWN";

const shouldSendHttpRecoveryAlert = (monitor) =>
  monitor.currentStatus === "UP" && monitor.lastAlertStatus === "DOWN";

const sendEmailAlert = async (monitor, timestamp) => {
  if (!monitor.email) {
    return;
  }

  const transporter = getEmailTransporter();

  if (!transporter) {
    console.error(`Email alert skipped for monitor ${monitor.id}: SMTP is not configured.`);
    return;
  }

  const fromAddress = process.env.ALERT_FROM_EMAIL || process.env.SMTP_USER;

  await transporter.sendMail({
    from: fromAddress,
    to: monitor.email,
    subject: getAlertSubject(monitor),
    text: getAlertBody({ monitor, timestamp }),
  });
};

const sendWebhookAlert = async (monitor, timestamp) => {
  if (!monitor.webhookUrl) {
    return;
  }

  const response = await fetch(monitor.webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: monitor.url,
      monitorType: monitor.monitorType,
      status: monitor.currentStatus,
      sslExpiry: monitor.sslExpiry,
      sslDaysRemaining: getSslDaysRemaining(monitor.sslExpiry),
      timestamp,
      failureCount: monitor.failureCount,
    }),
  });

  if (!response.ok) {
    throw new Error(`Webhook responded with ${response.status} ${response.statusText}`);
  }
};

const announceStatusChange = (monitor) => {
  if (monitor.monitorType === "SSL") {
    console.log(`SSL monitor ${monitor.id} expires in ${getSslDaysRemaining(monitor.sslExpiry)} days`);
    return;
  }

  if (monitor.currentStatus === "DOWN") {
    console.log(`\u{1F6A8} Monitor ${monitor.id} is DOWN after ${monitor.failureCount} failed checks`);
    return;
  }

  console.log(`\u2705 Monitor ${monitor.id} is BACK UP`);
};

const triggerAlertsForMonitor = async (monitor) => {
  if (monitor.monitorType === "SSL") {
    const sslAlertStage = getSslAlertStage(monitor);

    if (!sslAlertStage) {
      if (monitor.lastAlertStatus.startsWith("SSL_EXPIRY_")) {
        await prisma.monitor.update({
          where: { id: monitor.id },
          data: { lastAlertStatus: "SSL_SAFE" },
        });
      }

      return false;
    }

    if (sslAlertStage === monitor.lastAlertStatus || isCooldownActive(monitor)) {
      return false;
    }

    const timestamp = new Date().toISOString();
    announceStatusChange(monitor);

    try {
      await sendEmailAlert(monitor, timestamp);
    } catch (error) {
      console.error(`Email alert failed for monitor ${monitor.id}:`, error.message);
    }

    try {
      await sendWebhookAlert(monitor, timestamp);
    } catch (error) {
      console.error(`Webhook alert failed for monitor ${monitor.id}:`, error.message);
    }

    await prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        lastAlertStatus: sslAlertStage,
        lastAlertSentAt: new Date(timestamp),
      },
    });

    return true;
  }

  const shouldSendAlert = shouldSendHttpDownAlert(monitor) || shouldSendHttpRecoveryAlert(monitor);

  if (!shouldSendAlert || isCooldownActive(monitor)) {
    return false;
  }

  const timestamp = new Date().toISOString();
  announceStatusChange(monitor);

  try {
    await sendEmailAlert(monitor, timestamp);
  } catch (error) {
    console.error(`Email alert failed for monitor ${monitor.id}:`, error.message);
  }

  try {
    await sendWebhookAlert(monitor, timestamp);
  } catch (error) {
    console.error(`Webhook alert failed for monitor ${monitor.id}:`, error.message);
  }

  await prisma.monitor.update({
    where: { id: monitor.id },
    data: {
      lastAlertStatus: monitor.currentStatus,
      lastAlertSentAt: new Date(timestamp),
    },
  });

  return true;
};

module.exports = {
  triggerAlertsForMonitor,
};