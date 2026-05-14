const express = require("express");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const controller = require("./controllers/monitorController");
const asyncHandler = require("./utils/asyncHandler");
const { requireAuth } = require("./middleware/authMiddleware");
const { requireApiRateLimit } = require("./middleware/rateLimitMiddleware");
const monitorRoutes = require("./routes/monitorRoutes");
const incidentRoutes = require("./routes/incidentRoutes");
const statusController = require("./controllers/statusController");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const app = express();
const allowedOrigin = process.env.FRONTEND_URL;
const localOrigins = new Set(["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000", "http://127.0.0.1:3001"]);

app.use((req, res, next) => {
  const requestOrigin = req.headers.origin;
  const activeAllowedOrigin = allowedOrigin || requestOrigin;
  const isAllowedOrigin =
    !requestOrigin ||
    requestOrigin === allowedOrigin ||
    localOrigins.has(requestOrigin) ||
    !allowedOrigin;

  if (requestOrigin && activeAllowedOrigin && isAllowedOrigin) {
    res.header("Access-Control-Allow-Origin", requestOrigin === allowedOrigin ? allowedOrigin : requestOrigin);
    res.header("Vary", "Origin");
  }

  res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Authorization,Content-Type");

  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin) {
      return res.status(403).json({ error: "CORS origin not allowed." });
    }

    return res.sendStatus(204);
  }

  if (!isAllowedOrigin) {
    return res.status(403).json({ error: "CORS origin not allowed." });
  }

  return next();
});

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRoutes);
app.use("/user", userRoutes);
app.get(
  "/dashboard/summary",
  asyncHandler(requireAuth),
  requireApiRateLimit,
  asyncHandler(controller.getDashboardSummary),
);
app.get(
  "/monitors",
  asyncHandler(requireAuth),
  requireApiRateLimit,
  asyncHandler(controller.getMonitors),
);
app.use("/monitor", asyncHandler(requireAuth), requireApiRateLimit, monitorRoutes);
app.use("/incidents", asyncHandler(requireAuth), requireApiRateLimit, incidentRoutes);
app.get("/status/:publicId", asyncHandler(statusController.getPublicStatus));
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
