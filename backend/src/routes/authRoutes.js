const express = require("express");
const controller = require("../controllers/authController");
const { requireAuth } = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.post("/register", asyncHandler(controller.register));
router.post("/login", asyncHandler(controller.login));
router.get("/profile", asyncHandler(requireAuth), asyncHandler(controller.getProfile));
router.put("/profile", asyncHandler(requireAuth), asyncHandler(controller.updateProfile));
router.put("/password", asyncHandler(requireAuth), asyncHandler(controller.updatePassword));

module.exports = router;
