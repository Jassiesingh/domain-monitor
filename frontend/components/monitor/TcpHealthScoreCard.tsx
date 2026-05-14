"use client";

import type { IncidentMetrics, MonitorDetail } from "@/lib/api";

function computeHealthScore(
  monitor: MonitorDetail,
  incidentSummary: IncidentMetrics,
): number {
  // 30d uptime → 40 pts
  const uptime30 = ((monitor.uptimePercentage30Days ?? 100) / 100) * 40;

  // Avg connection time → 30 pts (TCP thresholds, tighter than HTTP)
  const avgMs = monitor.averageResponseTime ?? monitor.lastResponseTime ?? null;
  let responseScore = 15;
  if (avgMs !== null) {
    if (avgMs <= 100) responseScore = 30;
    else if (avgMs <= 300) responseScore = 24;
    else if (avgMs <= 600) responseScore = 16;
    else if (avgMs <= 1200) responseScore = 8;
    else responseScore = 0;
  }

  // Incident count → 20 pts
  const n = incidentSummary.totalIncidents;
  const incidentScore = n === 0 ? 20 : n <= 2 ? 14 : n <= 5 ? 8 : 0;

  // Alert configured → 10 pts
  const alertScore = monitor.email || monitor.webhookUrl ? 10 : 0;

  return Math.round(Math.min(100, uptime30 + responseScore + incidentScore + alertScore));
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
    <svg viewBox="0 0 120 120" className="h-28 w-28 -rotate-90" aria-hidden="true">
      <circle
        cx="60" cy="60" r={r}
        fill="none" strokeWidth="9" stroke="currentColor"
        className="text-slate-200 dark:text-white/8"
      />
      <circle
        cx="60" cy="60" r={r}
        fill="none" strokeWidth="9" stroke={color}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
    </svg>
  );
}

function downtimeLabel(uptime30: number | null | undefined): string {
  if (uptime30 === null || uptime30 === undefined) return "";
  const mins = Math.round((1 - uptime30 / 100) * 30 * 24 * 60);
  if (mins === 0) return "No downtime this month";
  return `≈ ${mins} min downtime/mo`;
}

function connectionBenchmark(avgMs: number | null | undefined): string {
  if (avgMs === null || avgMs === undefined) return "";
  if (avgMs < 50) return "Sub-50ms — excellent";
  if (avgMs < 150) return "Fast connection";
  if (avgMs < 400) return "Moderate latency";
  return "High latency";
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
      <p className={`text-lg font-semibold tracking-tight ${valueClass}`}>{value}</p>
      {sub ? <p className={`text-xs ${subClass}`}>{sub}</p> : null}
    </div>
  );
}

type Props = {
  incidentSummary: IncidentMetrics;
  monitor: MonitorDetail;
};

export default function TcpHealthScoreCard({ monitor, incidentSummary }: Props) {
  const score = computeHealthScore(monitor, incidentSummary);
  const color = scoreColorHex(score);

  const uptimePct30 = monitor.uptimePercentage30Days ?? 0;
  const avgMs = monitor.averageResponseTime ?? monitor.lastResponseTime;
  const formatMs = (v: number | null | undefined) =>
    v !== null && v !== undefined ? `${v} ms` : "—";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        Health Score
      </h2>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="relative flex shrink-0 items-center justify-center">
          <ScoreArc score={score} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold leading-none" style={{ color }}>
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
            value={`${uptimePct30.toFixed(2)}%`}
            sub={downtimeLabel(monitor.uptimePercentage30Days)}
          />
          <StatCell
            label="Avg connection"
            value={formatMs(avgMs)}
            sub={connectionBenchmark(avgMs)}
          />
          <StatCell
            label="Total incidents"
            value={String(incidentSummary.totalIncidents)}
            sub={incidentSummary.totalIncidents === 0 ? "Clean record" : undefined}
          />
        </div>
      </div>
    </div>
  );
}
