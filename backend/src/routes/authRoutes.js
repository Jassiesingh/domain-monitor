const express = require("express");
const controller = require("../controllers/authController");
const { requireAuth } = require("../middleware/authMiddleware");
const {
  validateNotificationPreferencesBody,
  validatePasswordUpdateBody,
  validateProfileBody,
  validateTimezoneBody,
  validateVerificationTokenBody,
} = require("../middleware/validationMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.post("/register", asyncHandler(controller.register));
router.post("/login", asyncHandler(controller.login));
router.post("/verify-email", asyncHandler(validateVerificationTokenBody), asyncHandler(controller.verifyEmail));
router.get("/profile", asyncHandler(requireAuth), asyncHandler(controller.getProfile));
router.post("/logout", asyncHandler(requireAuth), asyncHandler(controller.logout));
router.post(
  "/resend-verification",
  asyncHandler(requireAuth),
  asyncHandler(controller.resendVerification),
);
router.put(
  "/profile",
  asyncHandler(requireAuth),
  asyncHandler(validateProfileBody),
  asyncHandler(controller.updateProfile),
);
router.put(
  "/password",
  asyncHandler(requireAuth),
  asyncHandler(validatePasswordUpdateBody),
  asyncHandler(controller.updatePassword),
);
router.put(
  "/notifications",
  asyncHandler(requireAuth),
  asyncHandler(validateNotificationPreferencesBody),
  asyncHandler(controller.updateNotifications),
);
router.put(
  "/timezone",
  asyncHandler(requireAuth),
  asyncHandler(validateTimezoneBody),
  asyncHandler(controller.updateTimezone),
);
router.patch(
  "/status-page",
  asyncHandler(requireAuth),
  asyncHandler(controller.updateStatusPage),
);
router.post(
  "/status-page/regenerate",
  asyncHandler(requireAuth),
  asyncHandler(controller.regenerateStatusPageId),
);

module.exports = router;
