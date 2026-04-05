const express = require("express");
const controller = require("../controllers/monitorController");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.post("/", asyncHandler(controller.createMonitor));
router.get("/:id", asyncHandler(controller.getMonitor));
router.patch("/:id", asyncHandler(controller.updateMonitor));
router.delete("/:id", asyncHandler(controller.deleteMonitor));
router.get("/:id/status", asyncHandler(controller.getMonitorStatus));
router.post("/:id/check", asyncHandler(controller.checkMonitor));
router.post("/:id/check-now", asyncHandler(controller.checkNow));
router.get("/:id/logs", asyncHandler(controller.getMonitorLogs));

module.exports = router;