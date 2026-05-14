"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Pause,
  Play,
  RefreshCw,
  Settings,
} from "lucide-react";
import { formatMonitorStatusLabel } from "@/lib/api";
import type { MonitorDetail, MonitorLogEntry } from "@/lib/api";
import DomainHeroStats from "./DomainHeroStats";
import DomainWhoisCard from "./DomainWhoisCard";
import DomainExpiryTimeline from "./DomainExpiryTimeline";
import DomainInsightsSection from "./DomainInsightsSection";
import DomainRecentChecksTable from "./DomainRecentChecksTable";

export type DomainMonitorIntroProps = {
  isCheckingNow: boolean;
  isTogglingPause: boolean;
  logs: MonitorLogEntry[];
  manualCooldownSeconds: number;
  monitor: MonitorDetail;
  monitorId: string;
  monitorResource?: string | null;
  secondsSinceRefresh?: number;
  onCheckNow: () => void;
  onEdit: () => void;
  onPauseToggle: () => void;
};

const isHealthy = (status: string) =>
  status === "HEALTHY" || status === "RECOVERED";

const getDotClass = (status: string) => {
  if (isHealthy(status)) return "bg-emerald-500";
  if (status === "WARNING" || status === "PENDING") return "bg-amber-500";
  return "bg-rose-500";
};

const getRippleClass = (status: string) => {
  if (isHealthy(status)) return "http-status-ripple--healthy";
  if (status === "WARNING" || status === "PENDING") return "http-status-ripple--warning";
  return "http-status-ripple--down";
};

const getStatusBadgeClass = (status: string) => {
  if (isHealthy(status))
    return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  if (status === "WARNING" || status === "PENDING")
    return "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  return "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
};

const getDaysRemainingBadgeClass = (days: number | null | undefined) => {
  if (days === null || days === undefined)
    return "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/8 dark:bg-white/5 dark:text-gray-300";
  if (days > 60)
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300";
  if (days > 14)
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300";
  return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300";
};

export default function DomainMonitorIntro({
  isCheckingNow,
  isTogglingPause,
  logs,
  manualCooldownSeconds,
  monitor,
  monitorId,
  monitorResource,
  secondsSinceRefresh,
  onCheckNow,
  onEdit,
  onPauseToggle,
}: DomainMonitorIntroProps) {
  const statusLabel = formatMonitorStatusLabel(monitor.currentStatus, "DOMAIN_EXPIRY");
  const displayName =
    monitor.name?.trim() || monitorResource || monitor.domainName || `Monitor ${monitorId}`;
  const targetDomain = monitorResource || monitor.domainName || "Domain unavailable";

  const checkTitle = isCheckingNow
    ? "Checking..."
    : manualCooldownSeconds > 0
      ? `Check again in ${manualCooldownSeconds}s`
      : "Check Now";

  const days = monitor.daysRemaining;
  const daysLabel =
    days !== null && days !== undefined
      ? `${days} day${days === 1 ? "" : "s"} remaining`
      : "Expiry unknown";

  return (
    <div className="flex flex-col gap-5">
      {/* ── Top Bar ─────────────────────────────────────────────── */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313] md:p-6">
        <div className="mb-5 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-500 dark:text-gray-400">
          <Link
            href="/"
            className="inline-flex min-h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-700 transition hover:bg-slate-100 dark:border-white/8 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Monitors
          </Link>
          <span>/</span>
          <span className="truncate text-slate-800 dark:text-gray-200">{displayName}</span>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-4">
              <div
                className={`http-status-ripple relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-white/8 ${getRippleClass(monitor.currentStatus)}`}
              >
                <span className={`h-4 w-4 rounded-full ${getDotClass(monitor.currentStatus)}`} />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="break-all text-2xl font-semibold tracking-tight text-slate-950 dark:text-white md:text-3xl">
                    {displayName}
                  </h1>
                  {monitor.isPaused ? (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                      Paused
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 break-all text-sm text-slate-500 dark:text-gray-400">
                  {targetDomain}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(monitor.currentStatus)}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${getDotClass(monitor.currentStatus)}`}
                />
                {isHealthy(monitor.currentStatus) ? "Active" : statusLabel}
              </span>

              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getDaysRemainingBadgeClass(days)}`}
              >
                {daysLabel}
              </span>

              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/8 dark:bg-white/5 dark:text-gray-300">
                Daily checks
              </span>

              {secondsSinceRefresh !== undefined && secondsSinceRefresh > 0 ? (
                <span className="text-xs text-slate-400 dark:text-gray-500">
                  Updated {secondsSinceRefresh < 60
                    ? `${secondsSinceRefresh}s ago`
                    : `${Math.floor(secondsSinceRefresh / 60)}m ago`}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 lg:shrink-0">
            <button
              type="button"
              onClick={onCheckNow}
              disabled={isCheckingNow || monitor.isPaused || manualCooldownSeconds > 0}
              title={checkTitle}
              className="ui-button-primary inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isCheckingNow ? "animate-spin" : ""}`} />
              {checkTitle}
            </button>
            <button
              type="button"
              onClick={onPauseToggle}
              disabled={isTogglingPause}
              className="ui-button-secondary inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {monitor.isPaused ? (
                <Play className="h-4 w-4" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
              {isTogglingPause
                ? monitor.isPaused
                  ? "Resuming…"
                  : "Pausing…"
                : monitor.isPaused
                  ? "Resume"
                  : "Pause"}
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="ui-button-secondary inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
            >
              <Settings className="h-4 w-4" />
              Configure
            </button>
          </div>
        </div>

        {monitor.statusMessage ? (
          <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            {monitor.statusMessage}
          </div>
        ) : null}
      </section>

      {/* ── Hero KPIs ───────────────────────────────────────────── */}
      <DomainHeroStats monitor={monitor} />

      {/* ── WHOIS Details + Expiry Timeline ─────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <DomainWhoisCard monitor={monitor} />

        <div className="flex flex-col gap-4">
          <DomainExpiryTimeline monitor={monitor} />

          {/* Alert threshold + notification */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
            <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
              Alert configuration
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
                  Alert threshold
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-700 dark:text-gray-200">
                  {monitor.alertBeforeDays ? `${monitor.alertBeforeDays} days` : "Not set"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
                  Notification email
                </dt>
                <dd className="mt-1 break-all text-sm font-medium text-slate-700 dark:text-gray-200">
                  {monitor.email ?? "—"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* ── Insights ────────────────────────────────────────────── */}
      <DomainInsightsSection monitor={monitor} onEdit={onEdit} />

      {/* ── Recent Checks ───────────────────────────────────────── */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
          Recent Checks
        </h2>
        <DomainRecentChecksTable
          logs={logs.slice(0, 20)}
          expirationDate={monitor.expirationDate}
        />
      </section>
    </div>
  );
}
