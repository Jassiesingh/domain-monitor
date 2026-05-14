const prisma = require("../config/prisma");

const AUTH_EVENT_TYPES = {
  EMAIL_VERIFIED: "EMAIL_VERIFIED",
  LOGIN_FAILED: "LOGIN_FAILED",
  LOGIN_SUCCESS: "LOGIN_SUCCESS",
  LOGOUT: "LOGOUT",
  PASSWORD_CHANGED: "PASSWORD_CHANGED",
  REGISTER_FAILED: "REGISTER_FAILED",
  REGISTER_SUCCESS: "REGISTER_SUCCESS",
  VERIFICATION_EMAIL_SENT: "VERIFICATION_EMAIL_SENT",
};

const isMissingAuthEventStorage = (error) => {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();

  return (
    message.includes("authevent") ||
    message.includes("unknown field") ||
    message.includes("does not exist in the current database") ||
    message.includes("table") ||
    message.includes("column")
  );
};

const logAuthEvent = async ({ eventType, ipAddress, userAgent, userId = null }) => {
  if (typeof prisma.authEvent?.create !== "function") {
    return;
  }

  try {
    await prisma.authEvent.create({
      data: {
        userId,
        eventType,
        ipAddress,
        userAgent,
      },
    });
  } catch (error) {
    if (!isMissingAuthEventStorage(error)) {
      throw error;
    }

    console.warn("Auth event logging skipped:", error.message);
  }
};

module.exports = {
  AUTH_EVENT_TYPES,
  logAuthEvent,
};
