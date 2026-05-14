"use client";

import type { MonitorLogEntry } from "@/lib/api";

type Props = { logs: MonitorLogEntry[]; sslExpiry?: string | null };

const retroactiveDays = (sslExpiry: string | null | undefined, createdAt: string): number | null => {
  if (!sslExpiry) return null;
  return Math.max(0, Math.ceil(
    (new Date(sslExpiry).getTime() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24),
  ));
};

const getStatusClasses = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED")
    return "text-emerald-600 dark:text-emerald-300";
  if (status === "WARNING" || status === "PENDING")
    return "text-amber-600 dark:text-amber-300";
  return "text-rose-600 dark:text-rose-300";
};

const formatStatus = (status: string) => {
  if (status === "RECOVERED") return "Healthy";
  return status.charAt(0) + status.slice(1).toLowerCase();
};

export default function SslRecentChecksTable({ logs, sslExpiry }: Props) {
  if (logs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-gray-700 dark:text-gray-400">
        No checks recorded yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/8">
      <div className="grid grid-cols-[100px_90px_110px_1fr] gap-x-4 bg-slate-50 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 dark:bg-[#171717] dark:text-gray-500">
        <span>Status</span>
        <span>Days left</span>
        <span>Response</span>
        <span>Timestamp</span>
      </div>

      <div className="divide-y divide-slate-100 bg-white dark:divide-white/5 dark:bg-[#131313]">
        {logs.map((log, index) => (
          <div
            key={`${log.createdAt}-${index}`}
            className="grid grid-cols-[100px_90px_110px_1fr] gap-x-4 px-4 py-3 text-sm"
          >
            <span className={`font-semibold ${getStatusClasses(log.status)}`}>
              {formatStatus(log.status)}
            </span>
            <span className="font-medium text-slate-700 dark:text-gray-200">
              {(() => {
                const d = log.sslDaysRemaining ?? retroactiveDays(sslExpiry, log.createdAt);
                return d !== null ? `${d}d` : "—";
              })()}
            </span>
            <span className="font-medium text-slate-700 dark:text-gray-200">
              {log.responseTime} ms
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
        ))}
      </div>
    </div>
  );
}
