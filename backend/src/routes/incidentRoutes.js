const express = require("express");
const incidentController = require("../controllers/incidentController");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get("/", asyncHandler(incidentController.getIncidents));
router.get("/:id", asyncHandler(incidentController.getIncident));
router.get("/:id/comments", asyncHandler(incidentController.getIncidentComments));
router.post("/:id/comments", asyncHandler(incidentController.createIncidentComment));

module.exports = router;
