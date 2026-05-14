"use client";

import type { MonitorDetail } from "@/lib/api";

type Props = { monitor: MonitorDetail };

export default function DomainExpiryTimeline({ monitor }: Props) {
  const days = monitor.daysRemaining;
  const expiryDate = monitor.expirationDate ? new Date(monitor.expirationDate) : null;

  // TODO: use actual registration date when the API exposes it; for now assume a 365-day lifespan
  const MAX_DAYS = 365;
  const safeDays = Math.min(Math.max(days ?? 0, 0), MAX_DAYS);
  const progressPct = (safeDays / MAX_DAYS) * 100;

  // Zone thresholds as % of MAX_DAYS
  const redPct = (14 / MAX_DAYS) * 100;
  const amberPct = (60 / MAX_DAYS) * 100;

  const daysValueClass =
    days === null || days === undefined
      ? "text-slate-950 dark:text-white"
      : days <= 14
        ? "text-rose-600 dark:text-rose-300"
        : days <= 60
          ? "text-amber-600 dark:text-amber-300"
          : "text-emerald-600 dark:text-emerald-300";

  const expiryStr = expiryDate
    ? expiryDate.toLocaleDateString("en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }) +
      " · " +
      expiryDate.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        timeZone: "UTC",
        hour12: false,
      }) +
      " UTC"
    : "Expiry unavailable";

  const registrationStatusLabel =
    monitor.currentStatus === "DOWN"
      ? days !== null && days !== undefined && days < 1
        ? "Expired"
        : "Lookup failed"
      : monitor.currentStatus === "WARNING"
        ? "Expiring soon"
        : "Active";

  const registrationStatusClass =
    monitor.currentStatus === "DOWN"
      ? "text-rose-600 dark:text-rose-300"
      : monitor.currentStatus === "WARNING"
        ? "text-amber-600 dark:text-amber-300"
        : "text-emerald-600 dark:text-emerald-300";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        Expiry timeline
      </h2>

      <div className="mt-4 flex items-end gap-3">
        <span className={`text-5xl font-bold leading-none ${daysValueClass}`}>
          {days !== null && days !== undefined ? days : "—"}
        </span>
        <span className="mb-1 text-base font-medium text-slate-500 dark:text-gray-400">
          {days === 1 ? "day remaining" : "days remaining"}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-400 dark:text-gray-500">{expiryStr}</p>

      {/* Three-zone progress bar: green → amber → red (left = critical, right = healthy) */}
      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/8">
        <div className="absolute inset-0 flex">
          <div className="bg-rose-400 dark:bg-rose-500" style={{ width: `${redPct}%` }} />
          <div
            className="bg-amber-400 dark:bg-amber-500"
            style={{ width: `${amberPct - redPct}%` }}
          />
          <div className="flex-1 bg-emerald-400 opacity-30 dark:bg-emerald-500" />
        </div>
        {/* Mask everything right of the current position */}
        <div
          className="absolute inset-y-0 right-0 bg-slate-100 dark:bg-[#131313]"
          style={{ width: `${100 - progressPct}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400 dark:text-gray-600">
        <span>Registered</span>
        <span>Renew (&lt;60d)</span>
        <span>Critical (&lt;14d)</span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Registration
          </dt>
          <dd className={`mt-1 text-sm font-semibold ${registrationStatusClass}`}>
            {registrationStatusLabel}
          </dd>
        </div>
      </dl>
    </div>
  );
}
