import type { FullIncident } from "@/lib/api";

export const formatDurationSec = (sec: number | null | undefined): string => {
  if (sec === null || sec === undefined) return "—";
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}s`;
  const totalMin = Math.floor(s / 60);
  const remSec = s % 60;
  if (s < 3600) return remSec > 0 ? `${totalMin}m ${remSec}s` : `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  return remMin > 0 ? `${h}h ${remMin}m` : `${h}h`;
};

export const formatTimestamp = (value: string | null | undefined): string => {
  if (!value) return "—";
  return new Date(value).toLocaleString();
};

export const formatIncidentReason = (incident: FullIncident): string => {
  const { cause, lastError } = incident;
  if (!cause) return "—";
  if (cause === "HTTP_STATUS") return lastError ?? "HTTP error";
  if (cause === "TIMEOUT") return "Timeout";
  if (cause === "DNS_FAILURE") return "DNS failure";
  if (cause === "SSL_ISSUE") return "SSL issue";
  if (cause === "CONNECTION_FAILED") return "Connection failed";
  if (cause === "INVALID_HOST") return "Invalid host";
  if (cause === "INVALID_REDIRECT") return "Invalid redirect";
  if (cause === "TOO_MANY_REDIRECTS") return "Too many redirects";
  return lastError ?? cause;
};

export const getDateGroup = (dateStr: string): string => {
  const date = new Date(dateStr);
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

export const formatTimeAgo = (value: string | null | undefined): string => {
  if (!value) return "—";
  const diffMs = Date.now() - new Date(value).getTime();
  if (diffMs < 60_000) return "Just now";
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
};

export const calcLiveSeconds = (startedAt: string): number =>
  Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));

export const calcUptime = (incidents: FullIncident[], periodMinutes: number): number => {
  const now = Date.now();
  const periodStart = now - periodMinutes * 60 * 1000;
  let downtimeMs = 0;
  for (const inc of incidents) {
    const start = Math.max(new Date(inc.startedAt).getTime(), periodStart);
    const end = inc.resolvedAt
      ? Math.min(new Date(inc.resolvedAt).getTime(), now)
      : now;
    if (end > start) downtimeMs += end - start;
  }
  const periodMs = periodMinutes * 60 * 1000;
  return Math.max(0, Math.min(100, ((periodMs - downtimeMs) / periodMs) * 100));
};
