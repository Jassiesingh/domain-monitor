const express = require("express");
const authController = require("../controllers/authController");
const notificationController = require("../controllers/notificationController");
const { requireAuth } = require("../middleware/authMiddleware");
const { validateUserNotificationPreferencesBody } = require("../middleware/validationMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get(
  "/notification-preferences",
  asyncHandler(requireAuth),
  asyncHandler(authController.getNotificationPreferences),
);
router.put(
  "/notification-preferences",
  asyncHandler(requireAuth),
  asyncHandler(validateUserNotificationPreferencesBody),
  asyncHandler(authController.updateNotificationPreferences),
);
router.get(
  "/notifications",
  asyncHandler(requireAuth),
  asyncHandler(notificationController.getNotifications),
);
router.patch(
  "/notifications/read-all",
  asyncHandler(requireAuth),
  asyncHandler(notificationController.markAllNotificationsAsRead),
);
router.patch(
  "/notifications/:id/read",
  asyncHandler(requireAuth),
  asyncHandler(notificationController.markNotificationAsRead),
);

module.exports = router;
