const AppError = require("../utils/AppError");

const MAX_FAILED_ATTEMPTS = 5;
const FAILED_ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
const BLOCK_DURATION_MS = 15 * 60 * 1000;

const loginAttemptBuckets = new Map();

const normalizeThrottleEmail = (email) => {
  if (typeof email !== "string") {
    return "";
  }

  return email.trim().toLowerCase();
};

const buildThrottleKey = ({ email, ipAddress }) =>
  `${normalizeThrottleEmail(email)}::${ipAddress || "unknown-ip"}`;

const cleanupExpiredEntries = (now) => {
  for (const [key, entry] of loginAttemptBuckets.entries()) {
    const hasRecentAttempts = entry.failedAttemptTimestamps.some(
      (timestamp) => now - timestamp <= FAILED_ATTEMPT_WINDOW_MS,
    );
    const isBlocked = entry.blockedUntil && entry.blockedUntil > now;

    if (!hasRecentAttempts && !isBlocked) {
      loginAttemptBuckets.delete(key);
    }
  }
};

const getOrCreateEntry = (key) => {
  const existingEntry = loginAttemptBuckets.get(key);

  if (existingEntry) {
    return existingEntry;
  }

  const nextEntry = {
    blockedUntil: null,
    failedAttemptTimestamps: [],
  };

  loginAttemptBuckets.set(key, nextEntry);
  return nextEntry;
};

const assertLoginAllowed = ({ email, ipAddress }) => {
  const now = Date.now();
  cleanupExpiredEntries(now);

  const key = buildThrottleKey({ email, ipAddress });
  const entry = loginAttemptBuckets.get(key);

  if (entry?.blockedUntil && entry.blockedUntil > now) {
    throw new AppError("Too many login attempts. Please try again later.", 429);
  }
};

const recordFailedLoginAttempt = ({ email, ipAddress }) => {
  const now = Date.now();
  cleanupExpiredEntries(now);

  const key = buildThrottleKey({ email, ipAddress });
  const entry = getOrCreateEntry(key);

  entry.failedAttemptTimestamps = entry.failedAttemptTimestamps.filter(
    (timestamp) => now - timestamp <= FAILED_ATTEMPT_WINDOW_MS,
  );
  entry.failedAttemptTimestamps.push(now);

  if (entry.failedAttemptTimestamps.length >= MAX_FAILED_ATTEMPTS) {
    entry.blockedUntil = now + BLOCK_DURATION_MS;
    entry.failedAttemptTimestamps = [];
  }
};

const resetFailedLoginAttempts = ({ email, ipAddress }) => {
  const key = buildThrottleKey({ email, ipAddress });
  loginAttemptBuckets.delete(key);
};

module.exports = {
  assertLoginAllowed,
  recordFailedLoginAttempt,
  resetFailedLoginAttempts,
};
