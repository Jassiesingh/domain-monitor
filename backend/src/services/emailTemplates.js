/* Email templates for monitor alerts.
   All CSS is inlined — no <style> blocks (stripped by email clients).
   Tables are used for layout instead of flexbox. */

const e = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const formatAlertTime = (date) => {
  if (!date) return "Unknown";
  try {
    return (
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
        hour12: false,
      }).format(new Date(date)) + " UTC"
    );
  } catch {
    return String(date);
  }
};

const formatDuration = (seconds) => {
  if (!seconds) return "unknown";
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60), rs = s % 60;
  if (s < 3600) return rs > 0 ? `${m}m ${rs}s` : `${m}m`;
  const h = Math.floor(m / 60), rm = m % 60;
  return rm > 0 ? `${h}h ${rm}m` : `${h}h`;
};

const getMonitorTypeLabel = (type) =>
  ({ SSL: "SSL monitor", DOMAIN_EXPIRY: "Domain monitor", TCP: "TCP monitor" })[type] ?? "HTTP monitor";

const getReasonLabel = (cause, lastError) => {
  if (!cause) return "Unknown error";
  if (cause === "HTTP_STATUS") return lastError ?? "HTTP error";
  return (
    {
      TIMEOUT: "Request timed out",
      DNS_FAILURE: "DNS failure",
      CONNECTION_FAILED: "Connection refused",
      SSL_ISSUE: "SSL certificate error",
      INVALID_HOST: "Invalid host",
      INVALID_REDIRECT: "Invalid redirect",
      TOO_MANY_REDIRECTS: "Too many redirects",
    }[cause] ?? cause
  );
};

const buildRows = (rows) =>
  rows
    .map(([key, value, color], i) => {
      const border = i < rows.length - 1 ? "border-bottom:1px solid #f0f0f0" : "";
      const valColor = color || "#111111";
      return `<tr>
        <td style="font-size:13px;color:#666666;padding:10px 0;width:45%;${border}">${e(key)}</td>
        <td style="font-size:13px;color:${valColor};font-weight:500;text-align:right;padding:10px 0;width:55%;${border}">${e(value)}</td>
      </tr>`;
    })
    .join("");

const brandLine = `
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom:14px">
    <tr>
      <td width="20" height="20" align="center" valign="middle"
          style="width:20px;height:20px;background-color:rgba(255,255,255,0.25);border-radius:50%;font-size:9px;font-weight:700;color:#ffffff;line-height:20px">PP</td>
      <td style="padding-left:6px;font-size:13px;font-weight:600;color:rgba(255,255,255,0.85)">PulsePanel</td>
    </tr>
  </table>`;

const footerHtml = (settingsUrl) => `
  <tr>
    <td style="padding:16px 32px;border-top:1px solid #f0f0f0;background-color:#fafafa;border-radius:0 0 8px 8px">
      <p style="font-size:12px;color:#999999;line-height:1.6;margin:0">
        You're receiving this because you configured downtime alerts on PulsePanel.<br>
        <a href="${e(settingsUrl)}" style="color:#666666;text-decoration:underline">Manage alert settings</a>
        &middot;
        <a href="${e(settingsUrl)}" style="color:#666666;text-decoration:underline">Unsubscribe</a>
      </p>
    </td>
  </tr>`;

const wrapHtml = (title, inner) => `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>${e(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:Arial,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f4f5">
    <tr><td align="center" style="padding:24px 16px">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="560" style="max-width:560px;background-color:#ffffff;border-radius:8px">
        ${inner}
      </table>
    </td></tr>
  </table>
</body>
</html>`;

// ─── Down alert ──────────────────────────────────────────────────────────────

const buildDownEmail = ({ monitorName, monitorType, target, detectedAt, cause, lastError, incidentId, appUrl }) => {
  const reason = getReasonLabel(cause, lastError);
  const incidentUrl = incidentId ? `${appUrl}/incidents/${incidentId}` : `${appUrl}/incidents`;
  const settingsUrl = `${appUrl}/settings`;
  const rows = buildRows([
    ["Monitor", monitorName],
    ["Type", getMonitorTypeLabel(monitorType)],
    ["Target", target],
    ["Status", "Down", "#A32D2D"],
    ["Reason", reason],
    ["Detected at", detectedAt],
  ]);

  const html = wrapHtml("Monitor Down", `
    <tr>
      <td style="background-color:#A32D2D;padding:28px 32px;border-radius:8px 8px 0 0">
        ${brandLine}
        <div style="font-size:20px;font-weight:700;color:#ffffff;margin-bottom:4px">Your monitor is down</div>
        <div style="font-size:14px;color:rgba(255,255,255,0.75)">${e(monitorName)} is not responding</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px">
        <div style="background-color:#FCEBEB;border-left:3px solid #A32D2D;padding:10px 14px;margin-bottom:20px;font-size:13px;color:#791F1F">
          Detected at ${e(detectedAt)} &mdash; we&rsquo;ll notify you when it recovers.
        </div>
        <div style="font-size:11px;font-weight:600;color:#888888;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px">Incident details</div>
        <div style="background-color:#f9f9f9;border-radius:6px;padding:4px 14px;margin-bottom:8px">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">${rows}</table>
        </div>
        <a href="${e(incidentUrl)}" style="display:block;background-color:#A32D2D;color:#ffffff;text-decoration:none;text-align:center;padding:12px 24px;border-radius:6px;font-size:14px;font-weight:600;margin-top:16px">View incident &rarr;</a>
      </td>
    </tr>
    ${footerHtml(settingsUrl)}`);

  const text = [
    `${monitorName} is down`,
    ``,
    `Target: ${target}`,
    `Detected: ${detectedAt}`,
    `Reason: ${reason}`,
    ``,
    `View incident: ${incidentUrl}`,
    ``,
    `---`,
    `PulsePanel · Manage alerts: ${settingsUrl}`,
  ].join("\n");

  return { subject: `🔴 ${monitorName} is down — PulsePanel`, html, text };
};

// ─── Recovery alert ──────────────────────────────────────────────────────────

const buildRecoveryEmail = ({ monitorName, monitorType, target, wentDownAt, recoveredAt, durationSec, incidentId, appUrl }) => {
  const duration = formatDuration(durationSec);
  const incidentUrl = incidentId ? `${appUrl}/incidents/${incidentId}` : `${appUrl}/incidents`;
  const settingsUrl = `${appUrl}/settings`;
  const rows = buildRows([
    ["Monitor", monitorName],
    ["Target", target],
    ["Status", "Recovered", "#0F6E56"],
    ["Went down", wentDownAt],
    ["Recovered at", recoveredAt],
    ["Total downtime", duration],
  ]);

  const html = wrapHtml("Monitor Recovered", `
    <tr>
      <td style="background-color:#0F6E56;padding:28px 32px;border-radius:8px 8px 0 0">
        ${brandLine}
        <div style="font-size:20px;font-weight:700;color:#ffffff;margin-bottom:4px">Your monitor has recovered</div>
        <div style="font-size:14px;color:rgba(255,255,255,0.75)">${e(monitorName)} is back online</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px">
        <div style="background-color:#E1F5EE;border-left:3px solid #0F6E56;padding:10px 14px;margin-bottom:20px;font-size:13px;color:#085041">
          Recovered at ${e(recoveredAt)} &mdash; total downtime was ${e(duration)}.
        </div>
        <div style="font-size:11px;font-weight:600;color:#888888;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px">Incident summary</div>
        <div style="background-color:#f9f9f9;border-radius:6px;padding:4px 14px;margin-bottom:8px">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">${rows}</table>
        </div>
        <a href="${e(incidentUrl)}" style="display:block;background-color:#0F6E56;color:#ffffff;text-decoration:none;text-align:center;padding:12px 24px;border-radius:6px;font-size:14px;font-weight:600;margin-top:16px">View incident details &rarr;</a>
      </td>
    </tr>
    ${footerHtml(settingsUrl)}`);

  const text = [
    `${monitorName} has recovered`,
    ``,
    `Target: ${target}`,
    `Went down: ${wentDownAt}`,
    `Recovered: ${recoveredAt}`,
    `Total downtime: ${duration}`,
    ``,
    `View incident: ${incidentUrl}`,
    ``,
    `---`,
    `PulsePanel · Manage alerts: ${settingsUrl}`,
  ].join("\n");

  return { subject: `✅ ${monitorName} has recovered — PulsePanel`, html, text };
};

module.exports = { buildDownEmail, buildRecoveryEmail, formatAlertTime, formatDuration };
