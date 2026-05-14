"use client";

import type { MonitorDetail } from "@/lib/api";

const getDaysValueClass = (days: number | null | undefined) => {
  if (days === null || days === undefined) return "text-slate-950 dark:text-white";
  if (days > 60) return "text-emerald-600 dark:text-emerald-300";
  if (days > 14) return "text-amber-600 dark:text-amber-300";
  return "text-rose-600 dark:text-rose-300";
};

const getDaysSubClass = (days: number | null | undefined) => {
  if (days === null || days === undefined) return "text-slate-400 dark:text-gray-500";
  if (days > 60) return "text-emerald-600 dark:text-emerald-400";
  if (days > 14) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
};

const getDaysSub = (days: number | null | undefined): string => {
  if (days === null || days === undefined) return "Unavailable";
  if (days <= 0) return "↓ Expired";
  if (days <= 14) return "↓ Critical window";
  if (days <= 60) return "↗ Renew soon";
  return "↑ Healthy";
};

const getRegistrationStatusLabel = (
  status: string,
  days: number | null | undefined,
): string => {
  if (days !== null && days !== undefined && days <= 0) return "Expired";
  if (status === "HEALTHY" || status === "RECOVERED") return "Healthy";
  if (status === "WARNING") return "Expiring";
  if (status === "DOWN") return "Expired";
  return "Pending";
};

const getStatusValueClass = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED")
    return "text-emerald-600 dark:text-emerald-300";
  if (status === "WARNING" || status === "PENDING")
    return "text-amber-600 dark:text-amber-300";
  return "text-rose-600 dark:text-rose-300";
};

function KpiCard({
  label,
  value,
  valueClass = "text-slate-950 dark:text-white",
  sub,
  subClass = "text-slate-500 dark:text-gray-400",
}: {
  label: string;
  value: string;
  valueClass?: string;
  sub?: string;
  subClass?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-white/8 dark:bg-[#171717]">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        {label}
      </p>
      <p className={`mt-3 text-2xl font-semibold tracking-tight ${valueClass}`}>{value}</p>
      {sub ? <p className={`mt-1.5 text-xs font-medium ${subClass}`}>{sub}</p> : null}
    </div>
  );
}

type Props = { monitor: MonitorDetail };

export default function DomainHeroStats({ monitor }: Props) {
  const days = monitor.daysRemaining;
  const daysLabel = days !== null && days !== undefined ? String(days) : "—";

  const lastChecked = monitor.lastCheckedAt
    ? new Date(monitor.lastCheckedAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "Never";

  const statusLabel = getRegistrationStatusLabel(monitor.currentStatus, days);
  const alertBeforeLabel = monitor.alertBeforeDays
    ? `Alert at < ${monitor.alertBeforeDays}d`
    : "No threshold set";

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <KpiCard
        label="Days remaining"
        value={daysLabel}
        valueClass={getDaysValueClass(days)}
        sub={getDaysSub(days)}
        subClass={getDaysSubClass(days)}
      />
      <KpiCard
        label="Registration status"
        value={statusLabel}
        valueClass={getStatusValueClass(monitor.currentStatus)}
        sub={monitor.isPaused ? "Monitor paused" : alertBeforeLabel}
        subClass={
          monitor.isPaused
            ? "text-amber-600 dark:text-amber-400"
            : "text-slate-400 dark:text-gray-500"
        }
      />
      <KpiCard
        label="Last checked"
        value={lastChecked}
        sub="Checks daily"
        subClass="text-slate-400 dark:text-gray-500"
      />
    </div>
  );
}
