import type { MonitorType } from "@/lib/api";

const SERVER_SCHEDULER_TICK_MS = 60 * 1000;
const SSL_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;
const DOMAIN_EXPIRY_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;
const REFRESH_GRACE_MS = 2 * 1000;
const MIN_REFRESH_DELAY_MS = 1000;

type MonitorRefreshOptions = {
  interval?: number | null;
  isPaused?: boolean;
  lastCheckedAt?: string | null;
  monitorType?: MonitorType | null;
};

const isValidTimestamp = (value?: string | null) => {
  if (!value) {
    return false;
  }

  return !Number.isNaN(new Date(value).getTime());
};

export const getNextSchedulerRefreshDelayMs = (now = Date.now()) => {
  const msUntilNextMinuteBoundary = SERVER_SCHEDULER_TICK_MS - (now % SERVER_SCHEDULER_TICK_MS);
  return Math.max(
    MIN_REFRESH_DELAY_MS,
    msUntilNextMinuteBoundary + REFRESH_GRACE_MS,
  );
};

export const getMonitorRefreshIntervalMs = ({
  interval,
  monitorType,
}: MonitorRefreshOptions) => {
  if (monitorType === "SSL") {
    return SSL_REFRESH_INTERVAL_MS;
  }

  if (monitorType === "DOMAIN_EXPIRY") {
    return DOMAIN_EXPIRY_REFRESH_INTERVAL_MS;
  }

  return Math.max(interval ?? 60, 60) * 1000;
};

export const getNextMonitorRefreshDelayMs = (
  options: MonitorRefreshOptions,
  now = Date.now(),
) => {
  if (options.isPaused) {
    return getNextSchedulerRefreshDelayMs(now);
  }

  const refreshIntervalMs = getMonitorRefreshIntervalMs(options);

  if (!isValidTimestamp(options.lastCheckedAt)) {
    return Math.max(MIN_REFRESH_DELAY_MS, refreshIntervalMs + REFRESH_GRACE_MS);
  }

  const nextExpectedCheckAt =
    new Date(options.lastCheckedAt as string).getTime() + refreshIntervalMs;

  if (nextExpectedCheckAt <= now) {
    return MIN_REFRESH_DELAY_MS;
  }

  return Math.max(
    MIN_REFRESH_DELAY_MS,
    nextExpectedCheckAt - now + REFRESH_GRACE_MS,
  );
};
