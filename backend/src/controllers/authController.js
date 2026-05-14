const authService = require("../services/authService");
const { AUTH_EVENT_TYPES, logAuthEvent } = require("../services/authEventService");
const notificationService = require("../services/notificationService");
const {
  assertLoginAllowed,
  recordFailedLoginAttempt,
  resetFailedLoginAttempts,
} = require("../services/loginThrottleService");
const { getAuthEventMetadata } = require("../utils/requestMetadata");

const register = async (req, res) => {
  const { name, email, password } = req.body || {};
  const metadata = getAuthEventMetadata(req);

  try {
    const user = await authService.registerUser({ name, email, password });
    await logAuthEvent({
      ...metadata,
      eventType: AUTH_EVENT_TYPES.REGISTER_SUCCESS,
      userId: user.id,
    });
    await notificationService.notifyVerificationEmailSent({
      email: user.email,
      userId: user.id,
    });

    return res.status(201).json({
      message: "User registered successfully.",
      user,
    });
  } catch (error) {
    await logAuthEvent({
      ...metadata,
      eventType: AUTH_EVENT_TYPES.REGISTER_FAILED,
    });
    throw error;
  }
};

const login = async (req, res) => {
  const { email, password } = req.body || {};
  const metadata = getAuthEventMetadata(req);
  const throttleContext = {
    email,
    ipAddress: metadata.ipAddress,
  };

  try {
    assertLoginAllowed(throttleContext);
    const result = await authService.loginUser({ email, password });
    resetFailedLoginAttempts(throttleContext);
    await logAuthEvent({
      ...metadata,
      eventType: AUTH_EVENT_TYPES.LOGIN_SUCCESS,
      userId: result.user.id,
    });

    return res.json(result);
  } catch (error) {
    if (!error || error.statusCode !== 429) {
      recordFailedLoginAttempt(throttleContext);
    }

    await logAuthEvent({
      ...metadata,
      eventType: AUTH_EVENT_TYPES.LOGIN_FAILED,
    });
    throw error;
  }
};

const getProfile = async (req, res) => {
  const user = await authService.getCurrentUserProfile(req.user.id);

  return res.json(user);
};

const getNotificationPreferences = async (req, res) => {
  const result = await authService.getUserNotificationPreferences(req.user.id);

  return res.json(result);
};

const updateProfile = async (req, res) => {
  const { name, email } = req.body || {};
  const currentUser = await authService.getCurrentUserProfile(req.user.id);
  const user = await authService.updateUserProfile(req.user.id, { name, email });

  if (currentUser.email !== user.email) {
    await notificationService.notifyVerificationEmailSent({
      email: user.email,
      userId: user.id,
    });
  }

  return res.json({
    message: "Profile updated successfully.",
    user,
  });
};

const updatePassword = async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  const result = await authService.updateUserPassword(req.user.id, {
    currentPassword,
    newPassword,
    confirmPassword,
  });

  await logAuthEvent({
    ...getAuthEventMetadata(req),
    eventType: AUTH_EVENT_TYPES.PASSWORD_CHANGED,
    userId: req.user.id,
  });
  await notificationService.notifyPasswordChanged({
    userId: req.user.id,
  });

  return res.json(result);
};

const updateNotifications = async (req, res) => {
  const { emailAlertsEnabled, productUpdatesEnabled } = req.body || {};
  const result = await authService.updateUserNotifications(req.user.id, {
    emailAlertsEnabled,
    productUpdatesEnabled,
  });

  return res.json(result);
};

const updateNotificationPreferences = async (req, res) => {
  const result = await authService.updateUserNotificationPreferences(req.user.id, req.body || {});

  return res.json(result);
};

const updateTimezone = async (req, res) => {
  const { timezone } = req.body || {};
  const result = await authService.updateUserTimezone(req.user.id, timezone);

  return res.json(result);
};

const resendVerification = async (req, res) => {
  const result = await authService.resendVerificationEmail(req.user.id);
  const shouldNotify = !req.user.isVerified;

  await logAuthEvent({
    ...getAuthEventMetadata(req),
    eventType: AUTH_EVENT_TYPES.VERIFICATION_EMAIL_SENT,
    userId: req.user.id,
  });

  if (shouldNotify) {
    await notificationService.notifyVerificationEmailSent({
      email: req.user.email,
      userId: req.user.id,
    });
  }

  return res.json(result);
};

const verifyEmail = async (req, res) => {
  const { token } = req.body || {};
  const result = await authService.verifyEmail(token);

  await logAuthEvent({
    ...getAuthEventMetadata(req),
    eventType: AUTH_EVENT_TYPES.EMAIL_VERIFIED,
    userId: result.user.id,
  });
  await notificationService.notifyEmailVerified({
    email: result.user.email,
    userId: result.user.id,
  });

  return res.json(result);
};

const regenerateStatusPageId = async (req, res) => {
  const result = await authService.regenerateStatusPageId(req.user.id);
  return res.json(result);
};

const updateStatusPage = async (req, res) => {
  const { enabled } = req.body || {};
  const result = await authService.updateStatusPage(req.user.id, enabled);
  return res.json(result);
};

const logout = async (req, res) => {
  await logAuthEvent({
    ...getAuthEventMetadata(req),
    eventType: AUTH_EVENT_TYPES.LOGOUT,
    userId: req.user.id,
  });

  return res.status(204).send();
};

module.exports = {
  getNotificationPreferences,
  getProfile,
  regenerateStatusPageId,
  updateStatusPage,
  login,
  logout,
  register,
  resendVerification,
  updateNotificationPreferences,
  updateNotifications,
  updatePassword,
  updateProfile,
  updateTimezone,
  verifyEmail,
};
