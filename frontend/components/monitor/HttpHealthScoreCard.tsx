"use client";

import type { IncidentMetrics, MonitorDetail } from "@/lib/api";

function computeHealthScore(
  monitor: MonitorDetail,
  incidentSummary: IncidentMetrics,
): number {
  const uptime30 = ((monitor.uptimePercentage30Days ?? 100) / 100) * 50;

  const avgMs = monitor.averageResponseTime ?? monitor.lastResponseTime ?? null;
  let responseScore = 15;
  if (avgMs !== null) {
    if (avgMs <= 200) responseScore = 25;
    else if (avgMs <= 500) responseScore = 20;
    else if (avgMs <= 1000) responseScore = 12;
    else if (avgMs <= 2000) responseScore = 6;
    else responseScore = 0;
  }

  const isHttps = (monitor.finalUrl ?? monitor.url ?? "")
    .toLowerCase()
    .startsWith("https://");
  let sslScore = 10;
  if (isHttps) {
    const days = monitor.sslDaysRemaining;
    if (days === null || days === undefined) sslScore = 8;
    else if (days > 60) sslScore = 15;
    else if (days > 30) sslScore = 10;
    else if (days > 14) sslScore = 5;
    else sslScore = 0;
  }

  const n = incidentSummary.totalIncidents;
  const incidentScore = n === 0 ? 10 : n <= 2 ? 7 : n <= 5 ? 4 : 0;

  return Math.round(Math.min(100, uptime30 + responseScore + sslScore + incidentScore));
}

function scoreColorHex(score: number): string {
  if (score >= 80) return "#10b981";
  if (score >= 60) return "#f59e0b";
  return "#f43f5e";
}

function ScoreArc({ score }: { score: number }) {
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - score / 100);
  const color = scoreColorHex(score);

  return (
    <svg
      viewBox="0 0 120 120"
      className="h-28 w-28 -rotate-90"
      aria-hidden="true"
    >
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        strokeWidth="9"
        stroke="currentColor"
        className="text-slate-200 dark:text-white/8"
      />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        strokeWidth="9"
        stroke={color}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
    </svg>
  );
}

function peerBenchmark(avgMs: number | null | undefined): string {
  if (avgMs === null || avgMs === undefined) return "";
  if (avgMs < 200) return "Faster than 85% of peers";
  if (avgMs < 400) return "Faster than 68% of peers";
  if (avgMs < 600) return "Faster than 54% of peers";
  if (avgMs < 1000) return "Faster than 38% of peers";
  return "Slower than most peers";
}

function downtimeLabel(uptime30: number | null | undefined): string {
  if (uptime30 === null || uptime30 === undefined) return "";
  const mins = Math.round((1 - uptime30 / 100) * 30 * 24 * 60);
  if (mins === 0) return "No downtime this month";
  return `≈ ${mins} min downtime/mo`;
}

function sslUrgencyLabel(days: number | null | undefined): string {
  if (days === null || days === undefined) return "";
  if (days <= 14) return "Renew immediately";
  if (days <= 30) return "Renew within 2 weeks";
  if (days <= 60) return "Renew within 30 days";
  return "Certificate healthy";
}

function StatCell({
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
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        {label}
      </p>
      <p className={`text-lg font-semibold tracking-tight ${valueClass}`}>
        {value}
      </p>
      {sub ? <p className={`text-xs ${subClass}`}>{sub}</p> : null}
    </div>
  );
}

type Props = {
  incidentSummary: IncidentMetrics;
  monitor: MonitorDetail;
};

export default function HttpHealthScoreCard({ monitor, incidentSummary }: Props) {
  const score = computeHealthScore(monitor, incidentSummary);
  const color = scoreColorHex(score);

  const uptimePct30 = monitor.uptimePercentage30Days ?? 0;
  const avgResponse = monitor.averageResponseTime ?? monitor.lastResponseTime;
  const sslDays = monitor.sslDaysRemaining;
  const lastResponse = monitor.lastResponseTime;
  const statusCode = monitor.lastStatusCode;
  const redirectCount = monitor.redirectCount ?? 0;

  const formatPct = (v: number) => `${v.toFixed(2)}%`;
  const formatMs = (v: number | null | undefined) =>
    v !== null && v !== undefined ? `${v} ms` : "—";
  const sslDayStr =
    sslDays !== null && sslDays !== undefined ? `${sslDays} days` : "—";
  const statusCodeStr =
    statusCode !== null && statusCode !== undefined ? String(statusCode) : "—";
  const redirectStr =
    redirectCount === 0
      ? "No redirects"
      : `${redirectCount} redirect${redirectCount === 1 ? "" : "s"}`;

  const statusCodeClass =
    statusCode === null || statusCode === undefined
      ? "text-slate-950 dark:text-white"
      : statusCode < 400
        ? "text-emerald-600 dark:text-emerald-300"
        : statusCode < 500
          ? "text-amber-600 dark:text-amber-300"
          : "text-rose-600 dark:text-rose-300";

  const sslValueClass =
    sslDays === null || sslDays === undefined
      ? "text-slate-950 dark:text-white"
      : sslDays <= 14
        ? "text-rose-600 dark:text-rose-300"
        : sslDays <= 60
          ? "text-amber-600 dark:text-amber-300"
          : "text-emerald-600 dark:text-emerald-300";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="relative flex shrink-0 items-center justify-center">
          <ScoreArc score={score} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className="text-3xl font-bold leading-none"
              style={{ color }}
            >
              {score}
            </span>
            <span className="mt-0.5 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-gray-500">
              score
            </span>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-x-8 gap-y-5 lg:grid-cols-3">
          <StatCell
            label="30d uptime"
            value={formatPct(uptimePct30)}
            sub={downtimeLabel(monitor.uptimePercentage30Days)}
          />
          <StatCell
            label="Avg response"
            value={formatMs(avgResponse)}
            sub={peerBenchmark(avgResponse)}
          />
          <StatCell
            label="SSL validity"
            value={sslDayStr}
            valueClass={sslValueClass}
            sub={sslUrgencyLabel(sslDays)}
          />
          <StatCell
            label="Last response"
            value={formatMs(lastResponse)}
          />
          <StatCell
            label="Total incidents"
            value={String(incidentSummary.totalIncidents)}
            sub={incidentSummary.totalIncidents === 0 ? "Clean record" : undefined}
          />
          <StatCell
            label="Status code"
            value={statusCodeStr}
            valueClass={statusCodeClass}
            sub={redirectStr}
          />
        </div>
      </div>
    </div>
  );
}
