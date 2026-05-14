const prisma = require("../config/prisma");
const AppError = require("../utils/AppError");

const DEFAULT_NOTIFICATION_LIMIT = 30;
const MAX_NOTIFICATION_LIMIT = 75;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const NOTIFICATION_TYPES = Object.freeze({
  EMAIL_VERIFICATION_SENT: "EMAIL_VERIFICATION_SENT",
  EMAIL_VERIFIED: "EMAIL_VERIFIED",
  MONITOR_CHECKED: "MONITOR_CHECKED",
  MONITOR_CREATED: "MONITOR_CREATED",
  MONITOR_DELETED: "MONITOR_DELETED",
  MONITOR_DOWN: "MONITOR_DOWN",
  MONITOR_PAUSED: "MONITOR_PAUSED",
  MONITOR_RECOVERED: "MONITOR_RECOVERED",
  MONITOR_RESUMED: "MONITOR_RESUMED",
  MONITOR_UPDATED: "MONITOR_UPDATED",
  MONITOR_WARNING: "MONITOR_WARNING",
  PASSWORD_CHANGED: "PASSWORD_CHANGED",
});

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  title: true,
  message: true,
  metadata: true,
  monitorId: true,
  readAt: true,
  createdAt: true,
};

const isMissingNotificationStorage = (error) => {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();

  return (
    message.includes("notification") ||
    message.includes("unknown field") ||
    message.includes("does not exist in the current database") ||
    message.includes("table") ||
    message.includes("column")
  );
};

const normalizeLimit = (limit) => {
  const numericLimit = Number(limit);

  if (!Number.isInteger(numericLimit) || numericLimit <= 0) {
    return DEFAULT_NOTIFICATION_LIMIT;
  }

  return Math.min(numericLimit, MAX_NOTIFICATION_LIMIT);
};

const normalizeNotificationId = (notificationId) => {
  if (typeof notificationId !== "string" || !UUID_PATTERN.test(notificationId)) {
    throw new AppError("notification id must be a valid UUID.", 400);
  }

  return notificationId;
};

const assertNotificationStorage = () => {
  if (typeof prisma.notification?.findMany !== "function") {
    throw new AppError("Notification storage is unavailable.", 503);
  }
};

const formatStatusLabel = (status) => {
  if (status === "HEALTHY") {
    return "Healthy";
  }

  if (status === "WARNING") {
    return "Warning";
  }

  if (status === "PENDING") {
    return "Verifying";
  }

  if (status === "DOWN") {
    return "Down";
  }

  if (status === "RECOVERED") {
    return "Recovered";
  }

  return status || "Unknown";
};

const getMonitorTarget = (monitor = {}) => {
  if (monitor.monitorType === "TCP" && monitor.host && monitor.port) {
    return `${monitor.host}:${monitor.port}`;
  }

  return monitor.domainName || monitor.url || null;
};

const getMonitorLabel = (monitor = {}) =>
  monitor.name?.trim() || getMonitorTarget(monitor) || "Monitor";

const getMonitorMetadata = (monitor = {}, extraMetadata = {}) => ({
  monitorId: monitor.id,
  monitorName: monitor.name ?? null,
  monitorType: monitor.monitorType ?? null,
  target: getMonitorTarget(monitor),
  ...extraMetadata,
});

const createNotification = async ({
  userId,
  monitorId = null,
  type,
  title,
  message,
  metadata,
}) => {
  if (!userId || typeof prisma.notification?.create !== "function") {
    return null;
  }

  const data = {
    userId,
    type,
    title,
    message,
    ...(monitorId ? { monitorId } : {}),
    ...(metadata ? { metadata } : {}),
  };

  try {
    return await prisma.notification.create({
      data,
      select: NOTIFICATION_SELECT,
    });
  } catch (error) {
    if (!isMissingNotificationStorage(error)) {
      throw error;
    }

    console.warn("Notification creation skipped:", error.message);
    return null;
  }
};

const createNotificationSafely = async (payload) => {
  try {
    return await createNotification(payload);
  } catch (error) {
    console.error(
      "Notification creation failed:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return null;
  }
};

const listNotifications = async (userId, options = {}) => {
  if (typeof prisma.notification?.findMany !== "function") {
    return {
      notifications: [],
      unreadCount: 0,
    };
  }

  try {
    const [notifications, unreadCount] = await prisma.$transaction([
      prisma.notification.findMany({
        where: {
          userId,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: normalizeLimit(options.limit),
        select: NOTIFICATION_SELECT,
      }),
      prisma.notification.count({
        where: {
          userId,
          readAt: null,
        },
      }),
    ]);

    return {
      notifications,
      unreadCount,
    };
  } catch (error) {
    if (!isMissingNotificationStorage(error)) {
      throw error;
    }

    return {
      notifications: [],
      unreadCount: 0,
    };
  }
};

const markNotificationAsRead = async (userId, notificationId) => {
  assertNotificationStorage();

  const normalizedNotificationId = normalizeNotificationId(notificationId);

  const notification = await prisma.notification.findFirst({
    where: {
      id: normalizedNotificationId,
      userId,
    },
    select: NOTIFICATION_SELECT,
  });

  if (!notification) {
    throw new AppError("Notification not found.", 404);
  }

  if (notification.readAt) {
    return notification;
  }

  return prisma.notification.update({
    where: {
      id: normalizedNotificationId,
    },
    data: {
      readAt: new Date(),
    },
    select: NOTIFICATION_SELECT,
  });
};

const markAllNotificationsAsRead = async (userId) => {
  assertNotificationStorage();

  const result = await prisma.notification.updateMany({
    where: {
      userId,
      readAt: null,
    },
    data: {
      readAt: new Date(),
    },
  });

  return {
    updatedCount: result.count,
  };
};

const notifyVerificationEmailSent = ({ email, userId }) =>
  createNotificationSafely({
    userId,
    type: NOTIFICATION_TYPES.EMAIL_VERIFICATION_SENT,
    title: "Verification email sent",
    message: `We sent a verification link to ${email}.`,
    metadata: {
      email,
    },
  });

const notifyEmailVerified = ({ email, userId }) =>
  createNotificationSafely({
    userId,
    type: NOTIFICATION_TYPES.EMAIL_VERIFIED,
    title: "Email verified",
    message: "Your account email is verified and ready for monitor alerts.",
    metadata: {
      email,
    },
  });

const notifyPasswordChanged = ({ userId }) =>
  createNotificationSafely({
    userId,
    type: NOTIFICATION_TYPES.PASSWORD_CHANGED,
    title: "Password changed",
    message: "Your account password was updated successfully.",
  });

const notifyMonitorCreated = (monitor) =>
  createNotificationSafely({
    userId: monitor.userId,
    monitorId: monitor.id,
    type: NOTIFICATION_TYPES.MONITOR_CREATED,
    title: "Monitor created",
    message: `${getMonitorLabel(monitor)} is now being checked.`,
    metadata: getMonitorMetadata(monitor),
  });

const notifyMonitorUpdated = ({ changes = [], monitor }) =>
  createNotificationSafely({
    userId: monitor.userId,
    monitorId: monitor.id,
    type: NOTIFICATION_TYPES.MONITOR_UPDATED,
    title: "Monitor updated",
    message:
      changes.length > 0
        ? `${getMonitorLabel(monitor)} settings changed: ${changes.join(", ")}.`
        : `${getMonitorLabel(monitor)} settings were updated.`,
    metadata: getMonitorMetadata(monitor, {
      changes,
    }),
  });

const notifyMonitorPaused = (monitor) =>
  createNotificationSafely({
    userId: monitor.userId,
    monitorId: monitor.id,
    type: NOTIFICATION_TYPES.MONITOR_PAUSED,
    title: "Monitor paused",
    message: `${getMonitorLabel(monitor)} is paused. Scheduled checks are temporarily stopped.`,
    metadata: getMonitorMetadata(monitor),
  });

const notifyMonitorResumed = (monitor) =>
  createNotificationSafely({
    userId: monitor.userId,
    monitorId: monitor.id,
    type: NOTIFICATION_TYPES.MONITOR_RESUMED,
    title: "Monitor resumed",
    message: `${getMonitorLabel(monitor)} is active again.`,
    metadata: getMonitorMetadata(monitor),
  });

const notifyMonitorDeleted = (monitor) =>
  createNotificationSafely({
    userId: monitor.userId,
    type: NOTIFICATION_TYPES.MONITOR_DELETED,
    title: "Monitor deleted",
    message: `${getMonitorLabel(monitor)} was removed.`,
    metadata: getMonitorMetadata(monitor),
  });

const notifyManualMonitorCheck = ({ monitor, result }) =>
  createNotificationSafely({
    userId: monitor.userId,
    monitorId: monitor.id,
    type: NOTIFICATION_TYPES.MONITOR_CHECKED,
    title: "Manual check completed",
    message: `${getMonitorLabel(monitor)} is ${formatStatusLabel(result.status)}.`,
    metadata: getMonitorMetadata(monitor, {
      responseTime: result.responseTime,
      status: result.status,
      statusChanged: result.statusChanged,
    }),
  });

const notifyMonitorAlert = ({ eventType, monitor }) => {
  if (eventType === "DOWN") {
    return createNotificationSafely({
      userId: monitor.userId,
      monitorId: monitor.id,
      type: NOTIFICATION_TYPES.MONITOR_DOWN,
      title: "Monitor down",
      message: `${getMonitorLabel(monitor)} is confirmed down.`,
      metadata: getMonitorMetadata(monitor, {
        status: monitor.currentStatus,
      }),
    });
  }

  if (eventType === "RECOVERED") {
    return createNotificationSafely({
      userId: monitor.userId,
      monitorId: monitor.id,
      type: NOTIFICATION_TYPES.MONITOR_RECOVERED,
      title: "Monitor recovered",
      message: `${getMonitorLabel(monitor)} recovered and is passing checks again.`,
      metadata: getMonitorMetadata(monitor, {
        status: monitor.currentStatus,
      }),
    });
  }

  return createNotificationSafely({
    userId: monitor.userId,
    monitorId: monitor.id,
    type: NOTIFICATION_TYPES.MONITOR_WARNING,
    title: "Monitor warning",
    message: `${getMonitorLabel(monitor)} needs attention.`,
    metadata: getMonitorMetadata(monitor, {
      status: monitor.currentStatus,
    }),
  });
};

module.exports = {
  NOTIFICATION_TYPES,
  listNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  notifyEmailVerified,
  notifyManualMonitorCheck,
  notifyMonitorAlert,
  notifyMonitorCreated,
  notifyMonitorDeleted,
  notifyMonitorPaused,
  notifyMonitorResumed,
  notifyMonitorUpdated,
  notifyPasswordChanged,
  notifyVerificationEmailSent,
};
