const AppError = require("../utils/AppError");

const ensureBodyObject = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("Request body must be a JSON object.", 400);
  }
};

const validateRequiredString = (value, fieldName) => {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${fieldName} is required.`, 400);
  }
};

const validateRegisterBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { name, email, password } = req.body;

  validateRequiredString(name, "name");
  validateRequiredString(email, "email");
  validateRequiredString(password, "password");

  next();
};

const validateLoginBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { email, password } = req.body;

  validateRequiredString(email, "email");
  validateRequiredString(password, "password");

  next();
};

const validateProfileBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { name, email } = req.body;

  if (name !== undefined && typeof name !== "string" && name !== null) {
    throw new AppError("name must be a string or null.", 400);
  }

  validateRequiredString(email, "email");

  next();
};

const validatePasswordUpdateBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { currentPassword, newPassword, confirmPassword } = req.body;

  validateRequiredString(currentPassword, "currentPassword");
  validateRequiredString(newPassword, "newPassword");
  validateRequiredString(confirmPassword, "confirmPassword");

  next();
};

const validateNotificationPreferencesBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { emailAlertsEnabled, productUpdatesEnabled } = req.body;

  if (typeof emailAlertsEnabled !== "boolean") {
    throw new AppError("emailAlertsEnabled must be a boolean.", 400);
  }

  if (typeof productUpdatesEnabled !== "boolean") {
    throw new AppError("productUpdatesEnabled must be a boolean.", 400);
  }

  next();
};

const USER_NOTIFICATION_PREFERENCE_KEYS = [
  "notifyOnDown",
  "notifyOnRecovery",
  "notifyOnSSLWarning",
  "notifyOnDomainWarning",
];

const validateUserNotificationPreferencesBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const bodyKeys = Object.keys(req.body);

  if (bodyKeys.length === 0) {
    throw new AppError("At least one notification preference is required.", 400);
  }

  for (const key of bodyKeys) {
    if (!USER_NOTIFICATION_PREFERENCE_KEYS.includes(key)) {
      throw new AppError(`Unknown notification preference: ${key}.`, 400);
    }

    if (typeof req.body[key] !== "boolean") {
      throw new AppError(`${key} must be a boolean.`, 400);
    }
  }

  next();
};

const validateTimezoneBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { timezone } = req.body;

  validateRequiredString(timezone, "timezone");

  next();
};

const validateVerificationTokenBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { token } = req.body;

  validateRequiredString(token, "token");

  next();
};

const validateCreateMonitorBody = (req, _res, next) => {
  ensureBodyObject(req.body);

  const { name, url, interval, monitorType, domainName, alertBeforeDays, host, port, timeout } =
    req.body;
  const normalizedMonitorType =
    typeof monitorType === "string" ? monitorType.trim().toUpperCase() : "";
  const isDomainExpiryRequest =
    normalizedMonitorType === "DOMAIN_EXPIRY" ||
    (typeof domainName === "string" && domainName.trim().length > 0 && !url);
  const isSslRequest = normalizedMonitorType === "SSL";
  const isTcpRequest = normalizedMonitorType === "TCP";

  validateRequiredString(name, "name");

  if (monitorType !== undefined && typeof monitorType !== "string") {
    throw new AppError("monitorType must be a string.", 400);
  }

  if (isDomainExpiryRequest) {
    validateRequiredString(domainName, "domainName");

    if (
      alertBeforeDays === undefined ||
      alertBeforeDays === null ||
      Number.isNaN(Number(alertBeforeDays))
    ) {
      throw new AppError("alertBeforeDays is required.", 400);
    }

    next();
    return;
  }

  if (isSslRequest) {
    // SSL monitors use a fixed daily schedule — interval is set by the server, not the client
    validateRequiredString(url, "url");
    next();
    return;
  }

  if (isTcpRequest) {
    validateRequiredString(host, "host");

    if (port === undefined || port === null || Number.isNaN(Number(port))) {
      throw new AppError("port is required.", 400);
    }

    if (timeout !== undefined && timeout !== null && Number.isNaN(Number(timeout))) {
      throw new AppError("timeout must be a number.", 400);
    }

    if (interval === undefined || interval === null || Number.isNaN(Number(interval))) {
      throw new AppError("interval is required.", 400);
    }

    next();
    return;
  }

  validateRequiredString(url, "url");

  if (interval === undefined || interval === null || Number.isNaN(Number(interval))) {
    throw new AppError("interval is required.", 400);
  }

  next();
};

module.exports = {
  validateCreateMonitorBody,
  validateLoginBody,
  validateNotificationPreferencesBody,
  validatePasswordUpdateBody,
  validateProfileBody,
  validateRegisterBody,
  validateTimezoneBody,
  validateUserNotificationPreferencesBody,
  validateVerificationTokenBody,
};
