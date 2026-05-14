const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const { BCRYPT_SALT_ROUNDS, JWT_EXPIRES_IN, JWT_SECRET } = require("../config/auth");
const {
  generateVerificationToken,
  getVerificationTokenExpiry,
  hashVerificationToken,
  sendVerificationEmail,
} = require("./authVerificationService");
const AppError = require("../utils/AppError");

const DEFAULT_NOTIFICATION_PREFERENCES = Object.freeze({
  notifyOnDown: true,
  notifyOnRecovery: true,
  notifyOnSSLWarning: true,
  notifyOnDomainWarning: true,
});

const buildNotificationPreferences = (user = {}) => ({
  notifyOnDown:
    typeof user.notifyOnDown === "boolean"
      ? user.notifyOnDown
      : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnDown,
  notifyOnRecovery:
    typeof user.notifyOnRecovery === "boolean"
      ? user.notifyOnRecovery
      : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnRecovery,
  notifyOnSSLWarning:
    typeof user.notifyOnSSLWarning === "boolean"
      ? user.notifyOnSSLWarning
      : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnSSLWarning,
  notifyOnDomainWarning:
    typeof user.notifyOnDomainWarning === "boolean"
      ? user.notifyOnDomainWarning
      : DEFAULT_NOTIFICATION_PREFERENCES.notifyOnDomainWarning,
});

const normalizeEmail = (email) => {
  if (typeof email !== "string" || email.trim().length === 0) {
    throw new AppError("email is required.", 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(normalizedEmail)) {
    throw new AppError("Please provide a valid email address.", 400);
  }

  return normalizedEmail;
};

const normalizeOptionalName = (name) => {
  if (name === undefined || name === null || String(name).trim().length === 0) {
    return null;
  }

  const normalizedName = String(name).trim();

  if (normalizedName.length > 80) {
    throw new AppError("name must be 80 characters or fewer.", 400);
  }

  return normalizedName;
};

const normalizeRequiredName = (name) => {
  const normalizedName = normalizeOptionalName(name);

  if (!normalizedName) {
    throw new AppError("name is required.", 400);
  }

  return normalizedName;
};

const validatePassword = (password) => {
  if (typeof password !== "string" || password.length < 8) {
    throw new AppError("password must be at least 8 characters long.", 400);
  }

  return password;
};

const normalizeTimezone = (timezone) => {
  if (typeof timezone !== "string" || timezone.trim().length === 0) {
    throw new AppError("timezone is required.", 400);
  }

  const normalizedTimezone = timezone.trim();

  if (normalizedTimezone.length > 100) {
    throw new AppError("timezone must be 100 characters or fewer.", 400);
  }

  try {
    Intl.DateTimeFormat(undefined, { timeZone: normalizedTimezone });
  } catch (_error) {
    throw new AppError("Please provide a valid timezone.", 400);
  }

  return normalizedTimezone;
};

const ensureJwtSecret = () => {
  if (!JWT_SECRET) {
    throw new AppError("JWT_SECRET is not configured.", 500);
  }
};

const STATUS_ID_CHARSET = "abcdefghijklmnopqrstuvwxyz0123456789";
const generatePublicStatusId = () =>
  Array.from(crypto.randomBytes(8), (b) => STATUS_ID_CHARSET[b % STATUS_ID_CHARSET.length]).join("");

const STATUS_PAGE_SELECT = {
  statusPageEnabled: true,
  publicStatusId: true,
};

const buildUserProfile = (user) => ({
  id: user.id,
  name: user.name ?? null,
  email: user.email,
  isVerified: Boolean(user.isVerified),
  emailAlertsEnabled: Boolean(user.emailAlertsEnabled),
  productUpdatesEnabled: Boolean(user.productUpdatesEnabled),
  notificationPreferences: buildNotificationPreferences(user),
  timezone: user.timezone,
  statusPageEnabled: Boolean(user.statusPageEnabled),
  publicStatusId: user.publicStatusId ?? null,
  createdAt: user.createdAt,
});

const issueVerificationToken = async (user) => {
  if (user.isVerified) {
    return null;
  }

  const token = generateVerificationToken();
  const verificationTokenHash = hashVerificationToken(token);
  const verificationTokenExpiresAt = getVerificationTokenExpiry();

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      verificationTokenHash,
      verificationTokenExpiresAt,
    },
  });

  return token;
};

const issueAndSendVerificationEmail = async (user) => {
  const token = await issueVerificationToken(user);

  if (!token) {
    return;
  }

  await sendVerificationEmail({
    email: user.email,
    name: user.name,
    token,
  });
};

const sendVerificationEmailSafely = async (user) => {
  try {
    await issueAndSendVerificationEmail(user);
  } catch (error) {
    console.warn(
      `Verification email failed for ${user.email}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
};

const buildAuthToken = (user) => {
  ensureJwtSecret();

  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
    },
  );
};

const FULL_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  isVerified: true,
  emailAlertsEnabled: true,
  productUpdatesEnabled: true,
  notifyOnDown: true,
  notifyOnRecovery: true,
  notifyOnSSLWarning: true,
  notifyOnDomainWarning: true,
  timezone: true,
  createdAt: true,
  ...STATUS_PAGE_SELECT,
};

const getCurrentUserProfile = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: FULL_USER_SELECT,
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  return buildUserProfile(user);
};

const registerUser = async ({ name, email, password }) => {
  const normalizedName = normalizeRequiredName(name);
  const normalizedEmail = normalizeEmail(email);
  const validatedPassword = validatePassword(password);

  const existingUser = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
  });

  if (existingUser) {
    throw new AppError("A user with this email already exists.", 409);
  }

  const hashedPassword = await bcrypt.hash(validatedPassword, BCRYPT_SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
    },
    select: FULL_USER_SELECT,
  });

  await sendVerificationEmailSafely(user);

  return buildUserProfile(user);
};

const loginUser = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const validatedPassword = validatePassword(password);

  const user = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
  });

  if (!user) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isPasswordValid = await bcrypt.compare(validatedPassword, user.password);

  if (!isPasswordValid) {
    throw new AppError("Invalid email or password.", 401);
  }

  const token = buildAuthToken(user);

  return {
    token,
    user: buildUserProfile(user),
  };
};

const updateUserProfile = async (userId, { name, email }) => {
  const normalizedEmail = normalizeEmail(email);
  const normalizedName = normalizeOptionalName(name);

  const existingUser = await prisma.user.findFirst({
    where: {
      email: normalizedEmail,
      id: {
        not: userId,
      },
    },
    select: {
      id: true,
    },
  });

  if (existingUser) {
    throw new AppError("A user with this email already exists.", 409);
  }

  const currentUser = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      email: true,
      emailAlertsEnabled: true,
      productUpdatesEnabled: true,
      notifyOnDown: true,
      notifyOnRecovery: true,
      notifyOnSSLWarning: true,
      notifyOnDomainWarning: true,
      timezone: true,
    },
  });

  if (!currentUser) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  const isEmailChanged = currentUser.email !== normalizedEmail;
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      name: normalizedName,
      email: normalizedEmail,
      ...(isEmailChanged
        ? {
            isVerified: false,
            verifiedAt: null,
            verificationTokenHash: null,
            verificationTokenExpiresAt: null,
          }
        : {}),
    },
    select: FULL_USER_SELECT,
  });

  if (isEmailChanged) {
    await sendVerificationEmailSafely(updatedUser);
  }

  return buildUserProfile(updatedUser);
};

const updateUserNotifications = async (
  userId,
  { emailAlertsEnabled, productUpdatesEnabled },
) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { emailAlertsEnabled, productUpdatesEnabled },
    select: FULL_USER_SELECT,
  });

  return {
    message: "Notification preferences updated successfully.",
    user: buildUserProfile(updatedUser),
  };
};

const getUserNotificationPreferences = async (userId) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      notifyOnDown: true,
      notifyOnRecovery: true,
      notifyOnSSLWarning: true,
      notifyOnDomainWarning: true,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  return {
    notificationPreferences: buildNotificationPreferences(user),
  };
};

const updateUserNotificationPreferences = async (userId, notificationPreferences) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  const updatedUser = await prisma.user.update({
    where: {
      id: userId,
    },
    data: notificationPreferences,
    select: {
      notifyOnDown: true,
      notifyOnRecovery: true,
      notifyOnSSLWarning: true,
      notifyOnDomainWarning: true,
    },
  });

  return {
    message: "Alert notification preferences updated successfully.",
    notificationPreferences: buildNotificationPreferences(updatedUser),
  };
};

const updateUserPassword = async (
  userId,
  { currentPassword, newPassword, confirmPassword },
) => {
  const validatedCurrentPassword = validatePassword(currentPassword);
  const validatedNewPassword = validatePassword(newPassword);

  if (validatedNewPassword !== confirmPassword) {
    throw new AppError("New password and confirmation must match.", 400);
  }

  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  const isCurrentPasswordValid = await bcrypt.compare(
    validatedCurrentPassword,
    user.password,
  );

  if (!isCurrentPasswordValid) {
    throw new AppError("Current password is incorrect.", 401);
  }

  const hashedPassword = await bcrypt.hash(validatedNewPassword, BCRYPT_SALT_ROUNDS);

  await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      password: hashedPassword,
    },
  });

  return { message: "Password updated successfully." };
};

const updateUserTimezone = async (userId, timezone) => {
  const normalizedTimezone = normalizeTimezone(timezone);

  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { timezone: normalizedTimezone },
    select: FULL_USER_SELECT,
  });

  return {
    message: "Timezone updated successfully.",
    user: buildUserProfile(updatedUser),
  };
};

const verifyAuthToken = (token) => {
  ensureJwtSecret();

  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (_error) {
    throw new AppError("Invalid or expired authentication token.", 401);
  }
};

const resendVerificationEmail = async (userId) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      isVerified: true,
    },
  });

  if (!user) {
    throw new AppError("Authenticated user was not found.", 404);
  }

  if (user.isVerified) {
    return { message: "Your email is already verified." };
  }

  await issueAndSendVerificationEmail(user);

  return {
    message: "Verification email sent. Please check your inbox.",
  };
};

const verifyEmail = async (token) => {
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new AppError("Verification token is required.", 400);
  }

  const verificationTokenHash = hashVerificationToken(token.trim());
  const user = await prisma.user.findFirst({
    where: {
      verificationTokenHash,
      verificationTokenExpiresAt: { gt: new Date() },
    },
    select: FULL_USER_SELECT,
  });

  if (!user) {
    throw new AppError("This verification link is invalid or has expired.", 400);
  }

  if (!user.isVerified) {
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        isVerified: true,
        verifiedAt: new Date(),
        verificationTokenHash: null,
        verificationTokenExpiresAt: null,
      },
    });
  }

  return {
    message: "Email verified successfully.",
    user: {
      ...buildUserProfile(user),
      isVerified: true,
    },
  };
};

const regenerateStatusPageId = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) throw new AppError("Authenticated user was not found.", 404);

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { publicStatusId: generatePublicStatusId() },
    select: FULL_USER_SELECT,
  });

  return {
    message: "Status page URL regenerated successfully.",
    user: buildUserProfile(updatedUser),
  };
};

const updateStatusPage = async (userId, enabled) => {
  if (typeof enabled !== "boolean") {
    throw new AppError("enabled must be a boolean.", 400);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, publicStatusId: true },
  });

  if (!user) throw new AppError("Authenticated user was not found.", 404);

  const publicStatusId = enabled && !user.publicStatusId
    ? generatePublicStatusId()
    : user.publicStatusId;

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      statusPageEnabled: enabled,
      ...(publicStatusId !== user.publicStatusId ? { publicStatusId } : {}),
    },
    select: FULL_USER_SELECT,
  });

  return {
    message: enabled ? "Status page enabled." : "Status page disabled.",
    user: buildUserProfile(updatedUser),
  };
};

module.exports = {
  DEFAULT_NOTIFICATION_PREFERENCES,
  getCurrentUserProfile,
  getUserNotificationPreferences,
  loginUser,
  registerUser,
  resendVerificationEmail,
  updateUserNotifications,
  updateUserNotificationPreferences,
  updateUserPassword,
  updateUserProfile,
  regenerateStatusPageId,
  updateStatusPage,
  updateUserTimezone,
  verifyEmail,
  verifyAuthToken,
};
