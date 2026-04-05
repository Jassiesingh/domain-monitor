const AppError = require("./AppError");
const { ALLOWED_INTERVALS } = require("../config/monitor");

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
      "Invalid interval. Allowed values: 60, 120, 300 seconds",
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

module.exports = {
  normalizeOptionalEmail,
  normalizeOptionalWebhookUrl,
  validateHttpUrl,
  validateMonitorInterval,
};
