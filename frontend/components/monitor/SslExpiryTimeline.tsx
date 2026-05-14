"use client";

import type { MonitorDetail } from "@/lib/api";

type Props = { monitor: MonitorDetail };

export default function SslExpiryTimeline({ monitor }: Props) {
  const days = monitor.sslDaysRemaining;
  const expiry = monitor.sslExpiry;
  const issuedDate = monitor.sslValidFrom ? new Date(monitor.sslValidFrom) : null;
  const expiryDate = expiry ? new Date(expiry) : null;

  // Progress bar: 100% = full cert lifetime (capped at 398 days for modern certs)
  const MAX_DAYS = issuedDate && expiryDate
    ? Math.ceil((expiryDate.getTime() - issuedDate.getTime()) / (1000 * 60 * 60 * 24))
    : 365;
  const safeDays = Math.min(days ?? 0, MAX_DAYS);
  const progressPct = MAX_DAYS > 0 ? (safeDays / MAX_DAYS) * 100 : 0;

  // Zone thresholds (relative to MAX_DAYS)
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

  const sslStatusLabel =
    monitor.currentStatus === "DOWN"
      ? days !== null && days !== undefined && days < 1
        ? "Expired"
        : "Invalid / unreachable"
      : monitor.currentStatus === "WARNING"
        ? "Expiring soon"
        : "Valid";

  const sslStatusClass =
    monitor.currentStatus === "DOWN"
      ? "text-rose-600 dark:text-rose-300"
      : monitor.currentStatus === "WARNING"
        ? "text-amber-600 dark:text-amber-300"
        : "text-emerald-600 dark:text-emerald-300";

  const isLetEncrypt = monitor.sslIssuer?.toLowerCase().includes("let's encrypt") ?? false;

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

      {/* Zone progress bar */}
      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/8">
        <div className="absolute inset-0 flex">
          <div className="bg-rose-400 dark:bg-rose-500" style={{ width: `${redPct}%` }} />
          <div
            className="bg-amber-400 dark:bg-amber-500"
            style={{ width: `${amberPct - redPct}%` }}
          />
          <div className="flex-1 bg-emerald-400 opacity-30 dark:bg-emerald-500" />
        </div>
        {/* Mask from progress point to right edge */}
        <div
          className="absolute inset-y-0 right-0 bg-slate-100 dark:bg-[#131313]"
          style={{ width: `${100 - progressPct}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400 dark:text-gray-600">
        <span>Issued</span>
        <span>Renew (&lt;60d)</span>
        <span>Critical (&lt;14d)</span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Validity
          </dt>
          <dd className={`mt-1 text-sm font-semibold ${sslStatusClass}`}>
            {sslStatusLabel}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Alert threshold
          </dt>
          <dd className="mt-1 text-sm font-medium text-slate-700 dark:text-gray-200">
            {monitor.alertBeforeDays ? `${monitor.alertBeforeDays} days` : "Not set"}
          </dd>
        </div>
        {issuedDate ? (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
              Issued
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-700 dark:text-gray-200">
              {issuedDate.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </dd>
          </div>
        ) : null}
        {isLetEncrypt ? (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
              Auto-renewal
            </dt>
            <dd className="mt-1 text-sm font-medium text-emerald-600 dark:text-emerald-300">
              Likely (Let&apos;s Encrypt)
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}
