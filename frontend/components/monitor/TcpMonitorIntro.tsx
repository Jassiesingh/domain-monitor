"use client";

import Link from "next/link";
import { ArrowLeft, Pause, Play, RefreshCw, Settings } from "lucide-react";
import {
  formatIntervalLabel,
  formatMonitorStatusLabel,
  type IncidentMetrics,
  type IncidentSummary,
  type MonitorDetail,
  type MonitorLogEntry,
} from "@/lib/api";
import MonitorResponseTimeSection from "@/components/MonitorResponseTimeSection";
import TcpHealthScoreCard from "./TcpHealthScoreCard";
import TcpConfigCard from "./TcpConfigCard";
import TcpInsightsSection from "./TcpInsightsSection";
import TcpRecentChecksTable from "./TcpRecentChecksTable";

export type TcpMonitorIntroProps = {
  chartRefreshToken?: number;
  incidentSummary: IncidentMetrics;
  isCheckingNow: boolean;
  isTogglingPause: boolean;
  logs: MonitorLogEntry[];
  manualCooldownSeconds: number;
  monitor: MonitorDetail;
  monitorId: string;
  monitorResource?: string | null;
  recentIncidents: IncidentSummary[];
  secondsSinceRefresh?: number;
  onCheckNow: () => void;
  onEdit: () => void;
  onPauseToggle: () => void;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const isHealthy = (s: string) => s === "HEALTHY" || s === "RECOVERED";

const getDotClass = (s: string) => {
  if (isHealthy(s)) return "bg-emerald-500";
  if (s === "WARNING" || s === "PENDING") return "bg-amber-500";
  return "bg-rose-500";
};

const getRippleClass = (s: string) => {
  if (isHealthy(s)) return "http-status-ripple--healthy";
  if (s === "WARNING" || s === "PENDING") return "http-status-ripple--warning";
  return "http-status-ripple--down";
};

const getStatusBadgeClass = (s: string) => {
  if (isHealthy(s)) return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  if (s === "WARNING" || s === "PENDING") return "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  return "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
};

// PENDING = "Verifying..." — a normal transient state, not a failure
const getConnectionLabel = (s: string): string => {
  if (isHealthy(s)) return "Open";
  if (s === "PENDING") return "Verifying...";
  if (s === "WARNING") return "Degraded";
  return "Closed";
};

const getConnectionValueClass = (s: string) => {
  if (isHealthy(s)) return "text-emerald-600 dark:text-emerald-300";
  if (s === "PENDING" || s === "WARNING") return "text-amber-600 dark:text-amber-300";
  return "text-rose-600 dark:text-rose-300";
};

const getUptimeBadgeClass = (pct: number | null | undefined) => {
  if (pct === null || pct === undefined) return "bg-slate-100 text-slate-600 dark:bg-white/8 dark:text-gray-300";
  if (pct >= 99) return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  if (pct >= 95) return "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  return "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
};

function formatTs(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatDuration(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.round((ms % 3_600_000) / 60_000);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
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
      <p className={`mt-3 text-2xl font-semibold tracking-tight ${valueClass}`}>{value}</p>
      {sub ? <p className={`mt-1.5 text-xs font-medium ${subClass}`}>{sub}</p> : null}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function TcpMonitorIntro({
  chartRefreshToken = 0,
  incidentSummary,
  isCheckingNow,
  isTogglingPause,
  logs,
  manualCooldownSeconds,
  monitor,
  monitorId,
  monitorResource,
  recentIncidents,
  secondsSinceRefresh,
  onCheckNow,
  onEdit,
  onPauseToggle,
}: TcpMonitorIntroProps) {
  const statusLabel = formatMonitorStatusLabel(monitor.currentStatus, monitor.monitorType);
  const displayName =
    monitor.name?.trim() || monitorResource || `Monitor ${monitorId}`;
  const targetResource = monitorResource || (monitor.host && monitor.port ? `${monitor.host}:${monitor.port}` : null) || "Target unavailable";

  const checkTitle = isCheckingNow
    ? "Checking..."
    : manualCooldownSeconds > 0
      ? `Check again in ${manualCooldownSeconds}s`
      : "Check Now";

  const connectionLabel = getConnectionLabel(monitor.currentStatus);

  return (
    <div className="flex flex-col gap-5">

      {/* ── Top Bar ───────────────────────────────────────────────── */}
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
                  {targetResource}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {/* Connection status badge */}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(monitor.currentStatus)}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${getDotClass(monitor.currentStatus)}`} />
                {connectionLabel}
              </span>

              {/* Interval badge with inline check button */}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/8 dark:bg-white/5 dark:text-gray-300">
                {formatIntervalLabel(monitor.interval)}
                <button
                  type="button"
                  onClick={onCheckNow}
                  disabled={isCheckingNow || monitor.isPaused || manualCooldownSeconds > 0}
                  title={checkTitle}
                  aria-label={checkTitle}
                  className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <RefreshCw className={`h-3 w-3 ${isCheckingNow ? "animate-spin" : ""}`} />
                </button>
              </span>

              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-white/8 dark:bg-white/5 dark:text-gray-300">
                TCP monitor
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
              onClick={onPauseToggle}
              disabled={isTogglingPause}
              className="ui-button-secondary inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {monitor.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {isTogglingPause
                ? monitor.isPaused ? "Resuming…" : "Pausing…"
                : monitor.isPaused ? "Resume" : "Pause"}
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

      {/* ── KPI Row ───────────────────────────────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Connection"
          value={connectionLabel}
          valueClass={getConnectionValueClass(monitor.currentStatus)}
          sub={isHealthy(monitor.currentStatus) ? "Port accepting connections" : statusLabel}
          subClass={
            isHealthy(monitor.currentStatus)
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-slate-400 dark:text-gray-500"
          }
        />
        <KpiCard
          label="Up since"
          value={formatTs(monitor.upSince)}
          sub={
            monitor.upSince
              ? `Since ${new Date(monitor.upSince).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
              : "No recovery recorded"
          }
          subClass="text-slate-400 dark:text-gray-500"
        />
        <KpiCard
          label="Last checked"
          value={formatTs(monitor.lastCheckedAt)}
          subClass="text-slate-400 dark:text-gray-500"
        />
        <KpiCard
          label="Check interval"
          value={formatIntervalLabel(monitor.interval)}
          subClass="text-slate-400 dark:text-gray-500"
        />
      </div>

      {/* ── Health Score Card ─────────────────────────────────────── */}
      <TcpHealthScoreCard monitor={monitor} incidentSummary={incidentSummary} />

      {/* ── Uptime Stats ──────────────────────────────────────────── */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Uptime
          </h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${getUptimeBadgeClass(monitor.uptimePercentage)}`}
          >
            {(monitor.uptimePercentage ?? 0).toFixed(2)}% overall
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {(
            [
              ["24h", monitor.uptimePercentage24Hours],
              ["7 days", monitor.uptimePercentage7Days],
              ["30 days", monitor.uptimePercentage30Days],
            ] as const
          ).map(([label, pct]) => (
            <div
              key={label}
              className="rounded-lg border border-slate-100 bg-slate-50 p-4 dark:border-white/5 dark:bg-[#171717]"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
                {label}
              </p>
              <p className={`mt-2 text-2xl font-semibold ${getUptimeBadgeClass(pct).split(" ").find(c => c.startsWith("text-")) ?? "text-slate-950 dark:text-white"}`}>
                {(pct ?? 0).toFixed(2)}%
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ── TCP Configuration ─────────────────────────────────────── */}
      <TcpConfigCard monitor={monitor} />

      {/* ── Response Time Chart ───────────────────────────────────── */}
      <MonitorResponseTimeSection monitorId={monitorId} refreshToken={chartRefreshToken} />

      {/* ── Insights ──────────────────────────────────────────────── */}
      <TcpInsightsSection
        monitor={monitor}
        incidentSummary={incidentSummary}
        logs={logs}
        onSetupAlerting={onEdit}
      />

      {/* ── Recent Checks ─────────────────────────────────────────── */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
          Recent Checks
        </h2>
        <TcpRecentChecksTable logs={logs} />
      </section>

      {/* ── Incidents ─────────────────────────────────────────────── */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Incidents
          </h2>
          {incidentSummary.totalIncidents > 0 ? (
            <div className="flex flex-wrap gap-4 text-sm">
              <span className="text-slate-500 dark:text-gray-400">
                <span className="font-semibold text-slate-950 dark:text-white">
                  {incidentSummary.totalIncidents}
                </span>{" "}
                total
              </span>
              <span className="text-slate-500 dark:text-gray-400">
                <span className="font-semibold text-slate-950 dark:text-white">
                  {formatDuration(incidentSummary.totalDowntimeMs)}
                </span>{" "}
                total downtime
              </span>
              <span className="text-slate-500 dark:text-gray-400">
                <span className="font-semibold text-slate-950 dark:text-white">
                  {formatDuration(incidentSummary.longestIncidentMs)}
                </span>{" "}
                longest
              </span>
            </div>
          ) : null}
        </div>

        {recentIncidents.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-white/8 dark:text-gray-400">
            No incidents recorded yet.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 dark:divide-white/5 dark:border-white/8">
            <div className="grid grid-cols-[1fr_120px_100px] gap-x-4 bg-slate-50 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 dark:bg-[#171717] dark:text-gray-500">
              <span>Started</span>
              <span>Duration</span>
              <span>Status</span>
            </div>
            {recentIncidents.slice(0, 10).map((incident, i) => (
              <div
                key={`${incident.startedAt}-${i}`}
                className="grid grid-cols-[1fr_120px_100px] gap-x-4 bg-white px-4 py-3 text-sm dark:bg-[#131313]"
              >
                <span className="text-slate-700 dark:text-gray-200">
                  {new Date(incident.startedAt).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                  })}
                </span>
                <span className="font-medium text-slate-700 dark:text-gray-200">
                  {incident.durationMs !== null && incident.durationMs !== undefined
                    ? formatDuration(incident.durationMs)
                    : "Ongoing"}
                </span>
                <span
                  className={
                    incident.isActive
                      ? "font-semibold text-rose-600 dark:text-rose-300"
                      : "text-slate-500 dark:text-gray-400"
                  }
                >
                  {incident.isActive ? "Active" : "Resolved"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
