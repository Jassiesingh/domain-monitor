"use client";

import type { MonitorLogEntry } from "@/lib/api";

function compute7dAvg(logs: MonitorLogEntry[]): number | null {
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = logs.filter(
    (l) => new Date(l.createdAt).getTime() > sevenDaysAgo,
  );
  if (recent.length === 0) return null;
  return recent.reduce((s, l) => s + l.responseTime, 0) / recent.length;
}

function DeltaBadge({ responseTime, avg }: { responseTime: number; avg: number }) {
  const pct = Math.round(((responseTime - avg) / avg) * 100);

  if (Math.abs(pct) <= 5) {
    return (
      <span className="text-slate-400 dark:text-gray-500">→ avg</span>
    );
  }

  if (pct > 0) {
    const cls =
      pct > 60
        ? "text-rose-600 dark:text-rose-300"
        : pct > 20
          ? "text-amber-600 dark:text-amber-300"
          : "text-slate-500 dark:text-gray-400";
    return <span className={cls}>↑ +{pct}%</span>;
  }

  return (
    <span className="text-emerald-600 dark:text-emerald-400">↓ {pct}%</span>
  );
}

function isAnomaly(responseTime: number, avg: number): boolean {
  return responseTime > avg * 1.6 && responseTime > 400;
}

function getStatusClasses(status: string): string {
  if (status === "HEALTHY" || status === "RECOVERED") {
    return "text-emerald-600 dark:text-emerald-300";
  }
  if (status === "WARNING" || status === "PENDING") {
    return "text-amber-600 dark:text-amber-300";
  }
  return "text-rose-600 dark:text-rose-300";
}

function formatStatus(status: string): string {
  if (status === "RECOVERED") return "Healthy";
  return status.charAt(0) + status.slice(1).toLowerCase();
}

type Props = {
  logs: MonitorLogEntry[];
};

export default function HttpRecentChecksTable({ logs }: Props) {
  const displayed = [...logs].reverse().slice(0, 8);
  const avg7d = compute7dAvg(logs);

  const anomalyCount = avg7d
    ? displayed.filter((l) => isAnomaly(l.responseTime, avg7d)).length
    : 0;

  if (displayed.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-gray-700 dark:text-gray-400">
        No checks recorded yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/8">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 dark:border-white/5 dark:bg-[#171717]">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
          Latest {displayed.length} entries · All{" "}
          {displayed.every(
            (l) => l.status === "HEALTHY" || l.status === "RECOVERED",
          )
            ? "healthy"
            : "mixed"}{" "}
          {anomalyCount > 0 ? `· ${anomalyCount} anomaly flagged` : ""}
        </p>
      </div>

      <div className="grid grid-cols-[80px_120px_100px_1fr] gap-x-4 bg-slate-50 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 dark:bg-[#171717] dark:text-gray-500">
        <span>Status</span>
        <span>Response</span>
        <span>vs avg</span>
        <span>Timestamp</span>
      </div>

      <div className="divide-y divide-slate-100 bg-white dark:divide-white/5 dark:bg-[#131313]">
        {displayed.map((log, index) => {
          const flagged = avg7d ? isAnomaly(log.responseTime, avg7d) : false;
          return (
            <div
              key={`${log.createdAt}-${index}`}
              className={`grid grid-cols-[80px_120px_100px_1fr] gap-x-4 px-4 py-3 text-sm ${
                flagged
                  ? "bg-amber-50/60 dark:bg-amber-950/20"
                  : ""
              }`}
            >
              <span className={`font-semibold ${getStatusClasses(log.status)}`}>
                {formatStatus(log.status)}
                {flagged ? " ⚠" : ""}
              </span>
              <span className="font-medium text-slate-700 dark:text-gray-200">
                {log.responseTime} ms
              </span>
              <span className="text-sm font-medium">
                {avg7d ? (
                  <DeltaBadge responseTime={log.responseTime} avg={avg7d} />
                ) : (
                  <span className="text-slate-400 dark:text-gray-500">—</span>
                )}
              </span>
              <span className="text-slate-500 dark:text-gray-400">
                {new Date(log.createdAt).toLocaleString("en-US", {
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
