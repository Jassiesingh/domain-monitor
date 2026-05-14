"use client";

import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  Pause,
  Play,
  RefreshCw,
  Settings,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  formatIntervalLabel,
  formatMonitorStatusLabel,
  type IncidentMetrics,
  type MonitorDetail,
  type MonitorLogEntry,
} from "@/lib/api";
import MonitorResponseTimeSection from "@/components/MonitorResponseTimeSection";
import HttpHealthScoreCard from "@/components/monitor/HttpHealthScoreCard";
import HttpInsightsSection from "@/components/monitor/HttpInsightsSection";
import HttpDiagnosticsRow from "@/components/monitor/HttpDiagnosticsRow";
import HttpRecentChecksTable from "@/components/monitor/HttpRecentChecksTable";

export type HttpMonitorIntroProps = {
  chartRefreshToken?: number;
  incidentSummary: IncidentMetrics;
  isCheckingNow: boolean;
  isTogglingPause: boolean;
  logs?: MonitorLogEntry[];
  manualCooldownSeconds: number;
  monitor: MonitorDetail;
  monitorId: string;
  monitorResource?: string | null;
  secondsSinceRefresh?: number;
  timelineLogs: MonitorLogEntry[];
  onCheckNow: () => void;
  onEdit: () => void;
  onPauseToggle: () => void;
};

const isHealthyStatus = (status: string) =>
  status === "HEALTHY" || status === "RECOVERED";

const getStatusDotClass = (status: string) => {
  if (isHealthyStatus(status)) return "bg-emerald-500";
  if (status === "WARNING" || status === "PENDING") return "bg-amber-500";
  return "bg-rose-500";
};

const getStatusRippleClass = (status: string) => {
  if (isHealthyStatus(status)) return "http-status-ripple--healthy";
  if (status === "WARNING" || status === "PENDING") return "http-status-ripple--warning";
  return "http-status-ripple--down";
};

const getStatusBadgeClass = (status: string) => {
  if (isHealthyStatus(status))
    return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  if (status === "WARNING" || status === "PENDING")
    return "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  return "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
};

function formatBytes(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  if (value < 1024) return `${value} B`;
  const units = ["KB", "MB", "GB"] as const;
  let v = value / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${units[i]}`;
}

function formatPct(value: number | null | undefined) {
  return `${(value ?? 0).toFixed(2)}%`;
}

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
      <p className={`mt-3 text-2xl font-semibold tracking-tight ${valueClass}`}>
        {value}
      </p>
      {sub ? (
        <p className={`mt-1.5 text-xs font-medium ${subClass}`}>{sub}</p>
      ) : null}
    </div>
  );
}

function computePeakResponse(logs: MonitorLogEntry[]): {
  ms: number | null;
  deltaLabel: string | null;
} {
  if (logs.length === 0) return { ms: null, deltaLabel: null };

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent7d = logs.filter(
    (l) => new Date(l.createdAt).getTime() > sevenDaysAgo,
  );
  if (recent7d.length === 0) return { ms: null, deltaLabel: null };

  const peak = Math.max(...recent7d.map((l) => l.responseTime));
  const avg = recent7d.reduce((s, l) => s + l.responseTime, 0) / recent7d.length;
  const pct = Math.round(((peak - avg) / avg) * 100);

  // Find approximate date of peak
  const peakLog = recent7d.find((l) => l.responseTime === peak);
  const peakDate = peakLog
    ? new Date(peakLog.createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : null;

  const label = peakDate ? `↑ Spike on ${peakDate}` : pct > 0 ? `↑ +${pct}% vs avg` : "→ Stable";
  return { ms: peak, deltaLabel: label };
}

function computeUptimeTrend(
  pct24h: number | null | undefined,
  pct7d: number | null | undefined,
): string {
  if (pct24h === null || pct24h === undefined || pct7d === null || pct7d === undefined) {
    return "→ No change";
  }
  const diff = pct24h - pct7d;
  if (Math.abs(diff) < 0.01) return "↑ No change";
  if (diff > 0) return `↑ +${diff.toFixed(2)}% vs 7d`;
  return `↓ ${diff.toFixed(2)}% vs 7d`;
}

function computeUptimeTrend7d(
  pct7d: number | null | undefined,
  pct30d: number | null | undefined,
): string {
  if (pct7d === null || pct7d === undefined || pct30d === null || pct30d === undefined) {
    return "→ Stable";
  }
  const diff = pct7d - pct30d;
  if (Math.abs(diff) < 0.05) return "→ Stable";
  if (diff > 0) return `↑ Improving`;
  return `↓ Declining`;
}

function computeBodyTrend(logs: MonitorLogEntry[]): string {
  const sizes = logs
    .filter((l) => l.responseSize !== null && l.responseSize !== undefined)
    .map((l) => l.responseSize as number);
  if (sizes.length < 2) return "→ Consistent";
  const recent = sizes.slice(-3);
  const older = sizes.slice(0, Math.max(1, sizes.length - 3));
  const recentAvg = recent.reduce((s, v) => s + v, 0) / recent.length;
  const olderAvg = older.reduce((s, v) => s + v, 0) / older.length;
  const diff = Math.abs(recentAvg - olderAvg) / olderAvg;
  if (diff < 0.05) return "→ Consistent";
  if (recentAvg > olderAvg) return "↑ Growing";
  return "↓ Shrinking";
}

export default function HttpMonitorIntro({
  chartRefreshToken = 0,
  incidentSummary,
  isCheckingNow,
  isTogglingPause,
  logs,
  manualCooldownSeconds,
  monitor,
  monitorId,
  monitorResource,
  secondsSinceRefresh,
  timelineLogs,
  onCheckNow,
  onEdit,
  onPauseToggle,
}: HttpMonitorIntroProps) {
  // Use passed logs if available, fall back to timelineLogs
  const allLogs = logs ?? timelineLogs;

  const statusLabel = formatMonitorStatusLabel(monitor.currentStatus, monitor.monitorType);
  const displayName =
    monitor.name?.trim() || monitorResource || monitor.url || `Monitor ${monitorId}`;
  const targetUrl = monitorResource || monitor.url || "Target unavailable";
  const isHealthy = isHealthyStatus(monitor.currentStatus);

  const checkTitle = isCheckingNow
    ? "Checking..."
    : manualCooldownSeconds > 0
      ? `Check again in ${manualCooldownSeconds}s`
      : "Check Now";

  const { ms: peakMs, deltaLabel: peakDelta } = computePeakResponse(allLogs);
  const trend24h = computeUptimeTrend(
    monitor.uptimePercentage24Hours,
    monitor.uptimePercentage7Days,
  );
  const trend7d = computeUptimeTrend7d(
    monitor.uptimePercentage7Days,
    monitor.uptimePercentage30Days,
  );
  const bodyTrend = computeBodyTrend(allLogs);

  const uptimeTrendClass = trend24h.startsWith("↑")
    ? "text-emerald-600 dark:text-emerald-400"
    : trend24h.startsWith("↓")
      ? "text-rose-600 dark:text-rose-400"
      : "text-slate-400 dark:text-gray-500";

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
              {/* Status ripple dot */}
              <div
                className={`http-status-ripple relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-white/8 ${getStatusRippleClass(monitor.currentStatus)}`}
              >
                <span
                  className={`h-4 w-4 rounded-full ${getStatusDotClass(monitor.currentStatus)}`}
                />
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
                  {targetUrl}
                </p>
              </div>
            </div>

            {/* Status badges row */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(monitor.currentStatus)}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${getStatusDotClass(monitor.currentStatus)}`}
                />
                {isHealthy ? "Healthy" : statusLabel}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/8 dark:bg-white/5 dark:text-gray-300">
                Checks {formatIntervalLabel(monitor.interval)}
                <button
                  type="button"
                  onClick={onCheckNow}
                  disabled={isCheckingNow || monitor.isPaused || manualCooldownSeconds > 0}
                  title={checkTitle}
                  aria-label={checkTitle}
                  className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isCheckingNow ? "animate-spin" : ""}`}
                  />
                </button>
              </span>

              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/8 dark:bg-white/5 dark:text-gray-300">
                HTTP/S monitor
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

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2 lg:shrink-0">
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

        {monitor.statusMessage || monitor.sslError ? (
          <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            {monitor.statusMessage ?? monitor.sslError}
          </div>
        ) : null}
      </section>

      {/* ── Health Score Card ────────────────────────────────────── */}
      <HttpHealthScoreCard monitor={monitor} incidentSummary={incidentSummary} />

      {/* ── KPI Row ─────────────────────────────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="24h uptime"
          value={formatPct(monitor.uptimePercentage24Hours)}
          sub={trend24h}
          subClass={uptimeTrendClass}
        />
        <KpiCard
          label="7d uptime"
          value={formatPct(monitor.uptimePercentage7Days)}
          sub={trend7d}
          subClass={
            trend7d.startsWith("↑")
              ? "text-emerald-600 dark:text-emerald-400"
              : trend7d.startsWith("↓")
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-400 dark:text-gray-500"
          }
        />
        <KpiCard
          label="Peak response (7d)"
          value={peakMs !== null ? `~${peakMs} ms` : "—"}
          sub={peakDelta ?? undefined}
          subClass="text-amber-600 dark:text-amber-400"
        />
        <KpiCard
          label="Response body"
          value={formatBytes(monitor.responseSize)}
          sub={bodyTrend}
          subClass="text-slate-400 dark:text-gray-500"
        />
      </div>

      {/* ── Response Time Chart ──────────────────────────────────── */}
      <MonitorResponseTimeSection
        monitorId={monitorId}
        refreshToken={chartRefreshToken}
      />

      {/* ── Insights & Recommendations ──────────────────────────── */}
      <HttpInsightsSection
        monitor={monitor}
        incidentSummary={incidentSummary}
        logs={allLogs}
        onSetupAlerting={onEdit}
      />

      {/* ── TTFB Breakdown + SSL Certificate ────────────────────── */}
      <HttpDiagnosticsRow monitor={monitor} />

      {/* ── Recent Checks ───────────────────────────────────────── */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
          Recent Checks
        </h2>
        <HttpRecentChecksTable logs={allLogs} />
      </section>
    </div>
  );
}
