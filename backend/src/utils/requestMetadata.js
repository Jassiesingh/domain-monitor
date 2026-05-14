const getRequestIpAddress = (req) => {
  const forwardedFor = req.headers["x-forwarded-for"];

  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    return forwardedFor.split(",")[0].trim();
  }

  if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
    return forwardedFor[0]?.trim() || null;
  }

  return req.ip || req.socket?.remoteAddress || null;
};

const getRequestUserAgent = (req) => {
  const userAgent = req.headers["user-agent"];
  return typeof userAgent === "string" && userAgent.trim() ? userAgent.trim() : null;
};

const getAuthEventMetadata = (req) => ({
  ipAddress: getRequestIpAddress(req),
  userAgent: getRequestUserAgent(req),
});

module.exports = {
  getAuthEventMetadata,
  getRequestIpAddress,
  getRequestUserAgent,
};
