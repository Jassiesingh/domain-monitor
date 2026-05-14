const {
  API_RATE_LIMIT_MAX_REQUESTS,
  API_RATE_LIMIT_WINDOW_MS,
} = require("../config/monitor");
const AppError = require("../utils/AppError");

const rateLimitBuckets = new Map();

const cleanupExpiredBuckets = (now) => {
  for (const [key, bucket] of rateLimitBuckets.entries()) {
    if (bucket.resetAt <= now) {
      rateLimitBuckets.delete(key);
    }
  }
};

const requireApiRateLimit = (req, res, next) => {
  if (!req.user?.id) {
    return next();
  }

  const now = Date.now();
  cleanupExpiredBuckets(now);

  const bucketKey = req.user.id;
  const existingBucket = rateLimitBuckets.get(bucketKey);
  const bucket =
    existingBucket && existingBucket.resetAt > now
      ? existingBucket
      : {
          count: 0,
          resetAt: now + API_RATE_LIMIT_WINDOW_MS,
        };

  bucket.count += 1;
  rateLimitBuckets.set(bucketKey, bucket);

  const remainingRequests = Math.max(0, API_RATE_LIMIT_MAX_REQUESTS - bucket.count);

  res.setHeader("X-RateLimit-Limit", String(API_RATE_LIMIT_MAX_REQUESTS));
  res.setHeader("X-RateLimit-Remaining", String(remainingRequests));
  res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

  if (bucket.count > API_RATE_LIMIT_MAX_REQUESTS) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
    return next(
      new AppError(
        `Rate limit exceeded. Try again in ${Math.max(
          1,
          Math.ceil((bucket.resetAt - now) / 1000),
        )} seconds.`,
        429,
      ),
    );
  }

  return next();
};

module.exports = {
  requireApiRateLimit,
};
