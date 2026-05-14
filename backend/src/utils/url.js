const AppError = require("./AppError");
const { ALLOWED_INTERVALS, DOMAIN_ALERT_BEFORE_DAYS } = require("../config/monitor");

const validateHttpUrl = (value) => {
  let parsedUrl;

  try {
    parsedUrl = new URL(value);
  } catch (_error) {
    throw new AppError("Invalid URL.", 400);
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new AppError("URL must use http or https.", 400);
  }

  return parsedUrl.toString();
};

const validateMonitorInterval = (value) => {
  const parsedValue = Number(value);

  if (!ALLOWED_INTERVALS.includes(parsedValue)) {
    throw new AppError(
      `Invalid interval. Allowed values: ${ALLOWED_INTERVALS.join(", ")} seconds`,
      400,
    );
  }

  return parsedValue;
};

const normalizeOptionalEmail = (value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const normalizedEmail = String(value).trim().toLowerCase();

  if (!normalizedEmail.includes("@")) {
    throw new AppError("Invalid email address.", 400);
  }

  return normalizedEmail;
};

const normalizeOptionalWebhookUrl = (value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  return validateHttpUrl(value);
};

const validateDomainName = (value) => {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError("Domain name is required.", 400);
  }

  const normalizedDomain = value.trim().toLowerCase();

  if (normalizedDomain.includes("://")) {
    throw new AppError("Domain name must not include a protocol.", 400);
  }

  if (
    normalizedDomain.includes("/") ||
    normalizedDomain.includes("?") ||
    normalizedDomain.includes("#") ||
    normalizedDomain.includes(":")
  ) {
    throw new AppError("Please enter a valid domain only, such as example.com.", 400);
  }

  if (normalizedDomain.length > 253) {
    throw new AppError("Domain name is too long.", 400);
  }

  const labels = normalizedDomain.split(".");

  if (
    labels.length < 2 ||
    labels.some(
      (label) =>
        label.length === 0 ||
        label.length > 63 ||
        !/^[a-z0-9-]+$/i.test(label) ||
        label.startsWith("-") ||
        label.endsWith("-"),
    )
  ) {
    throw new AppError("Please enter a valid domain only, such as example.com.", 400);
  }

  const topLevelDomain = labels[labels.length - 1];

  if (topLevelDomain.length < 2 || !/[a-z]/i.test(topLevelDomain)) {
    throw new AppError("Please enter a valid domain only, such as example.com.", 400);
  }

  return normalizedDomain;
};

const validateAlertBeforeDays = (value) => {
  const parsedValue = Number(value);

  if (!DOMAIN_ALERT_BEFORE_DAYS.includes(parsedValue)) {
    throw new AppError(
      `Invalid alertBeforeDays. Allowed values: ${DOMAIN_ALERT_BEFORE_DAYS.join(", ")}`,
      400,
    );
  }

  return parsedValue;
};

module.exports = {
  validateAlertBeforeDays,
  validateDomainName,
  normalizeOptionalEmail,
  normalizeOptionalWebhookUrl,
  validateHttpUrl,
  validateMonitorInterval,
};
