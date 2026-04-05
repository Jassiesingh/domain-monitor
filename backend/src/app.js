const express = require("express");
const authRoutes = require("./routes/authRoutes");
const controller = require("./controllers/monitorController");
const asyncHandler = require("./utils/asyncHandler");
const { requireAuth } = require("./middleware/authMiddleware");
const monitorRoutes = require("./routes/monitorRoutes");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const app = express();
const allowedOrigin = process.env.FRONTEND_URL;

app.use((req, res, next) => {
  if (!allowedOrigin) {
    return next();
  }

  const requestOrigin = req.headers.origin;

  if (requestOrigin && requestOrigin === allowedOrigin) {
    res.header("Access-Control-Allow-Origin", allowedOrigin);
    res.header("Vary", "Origin");
  }

  res.header("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Authorization,Content-Type");

  if (req.method === "OPTIONS") {
    if (requestOrigin && requestOrigin !== allowedOrigin) {
      return res.status(403).json({ error: "CORS origin not allowed." });
    }

    return res.sendStatus(204);
  }

  if (requestOrigin && requestOrigin !== allowedOrigin) {
    return res.status(403).json({ error: "CORS origin not allowed." });
  }

  return next();
});

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRoutes);
app.get("/monitors", asyncHandler(requireAuth), asyncHandler(controller.getMonitors));
app.use("/monitor", asyncHandler(requireAuth), monitorRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;