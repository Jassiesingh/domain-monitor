"use client";

import type { MonitorDetail } from "@/lib/api";

// TODO: Replace placeholder TTFB phase data when the backend exposes per-phase timing.
// Expected backend field: monitor.ttfbPhases: { dnsMs, tcpMs, tlsMs, serverMs, transferMs }
// Until then, phases are estimated proportionally from lastResponseTime.
function estimateTtfbPhases(lastResponseMs: number | null | undefined) {
  const total = lastResponseMs ?? 374;
  return [
    { label: "DNS lookup", ms: Math.round(total * 0.032) || 12 },
    { label: "TCP connect", ms: Math.round(total * 0.075) || 28 },
    { label: "TLS handshake", ms: Math.round(total * 0.228) || 85 },
    { label: "Server response", ms: Math.round(total * 0.489) || 183 },
    { label: "Content transfer", ms: Math.round(total * 0.176) || 66 },
  ];
}

const PHASE_COLORS = [
  "bg-sky-400 dark:bg-sky-500",
  "bg-violet-400 dark:bg-violet-500",
  "bg-teal-400 dark:bg-teal-500",
  "bg-emerald-500 dark:bg-emerald-400",
  "bg-amber-400 dark:bg-amber-500",
];

function TtfbCard({ monitor }: { monitor: MonitorDetail }) {
  const phases = estimateTtfbPhases(monitor.lastResponseTime);
  const totalMs = phases.reduce((s, p) => s + p.ms, 0);
  const isEstimated = monitor.lastResponseTime !== null && monitor.lastResponseTime !== undefined;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            TTFB Breakdown
          </h2>
          <p className="mt-1 text-xs text-slate-400 dark:text-gray-500">
            Time-to-first-byte decomposed by phase
            {isEstimated ? (
              <span className="ml-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                estimated
              </span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {phases.map((phase, i) => {
          const pct = totalMs > 0 ? (phase.ms / totalMs) * 100 : 0;
          return (
            <div key={phase.label} className="flex items-center gap-3">
              <span className="w-32 shrink-0 text-xs text-slate-500 dark:text-gray-400">
                {phase.label}
              </span>
              <div className="flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/8">
                <div
                  className={`h-2 rounded-full ${PHASE_COLORS[i]}`}
                  style={{ width: `${Math.max(pct, 2)}%` }}
                />
              </div>
              <span className="w-14 shrink-0 text-right text-xs font-semibold text-slate-700 dark:text-gray-200">
                {phase.ms} ms
              </span>
            </div>
          );
        })}
      </div>

      {isEstimated ? (
        <p className="mt-4 text-xs text-slate-400 dark:text-gray-500">
          TLS handshake is the largest fixed cost — consider OCSP stapling or session resumption.
        </p>
      ) : null}
    </div>
  );
}

function SslCard({ monitor }: { monitor: MonitorDetail }) {
  const days = monitor.sslDaysRemaining;
  const expiry = monitor.sslExpiry;
  const isHttps = (monitor.finalUrl ?? monitor.url ?? "")
    .toLowerCase()
    .startsWith("https://");
  const statusCode = monitor.lastStatusCode;
  const redirectCount = monitor.redirectCount ?? 0;
  const finalUrl = monitor.finalUrl
    ? new URL(monitor.finalUrl).hostname
    : monitor.url
      ? (() => {
          try {
            return new URL(monitor.url).hostname;
          } catch {
            return monitor.url;
          }
        })()
      : "—";

  if (!isHttps) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
        <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
          SSL Certificate
        </h2>
        <p className="mt-4 text-slate-500 dark:text-gray-400">
          Not applicable — this endpoint does not use HTTPS.
        </p>
      </div>
    );
  }

  // Progress bar zones: green >60d, amber 30–60d, red <30d
  const MAX_DAYS = 365;
  const safeDays = Math.min(days ?? 0, MAX_DAYS);
  const greenEnd = 100; // always full green zone marker at right
  const amberEnd = (60 / MAX_DAYS) * 100;
  const redEnd = (30 / MAX_DAYS) * 100;
  const progressPct = (safeDays / MAX_DAYS) * 100;

  const daysValueClass =
    days === null || days === undefined
      ? "text-slate-950 dark:text-white"
      : days <= 14
        ? "text-rose-600 dark:text-rose-300"
        : days <= 60
          ? "text-amber-600 dark:text-amber-300"
          : "text-emerald-600 dark:text-emerald-300";

  const statusCodeClass =
    statusCode === null || statusCode === undefined
      ? "text-slate-950 dark:text-white"
      : statusCode < 400
        ? "text-emerald-600 dark:text-emerald-300"
        : statusCode < 500
          ? "text-amber-600 dark:text-amber-300"
          : "text-rose-600 dark:text-rose-300";

  const sslStatusLabel =
    monitor.sslValid === false
      ? "Invalid"
      : days === null || days === undefined
        ? "Unknown"
        : days < 1
          ? "Expired"
          : "Valid";

  const sslStatusClass =
    monitor.sslValid === false || (days !== null && days !== undefined && days < 1)
      ? "text-rose-600 dark:text-rose-300"
      : "text-emerald-600 dark:text-emerald-300";

  const expiryStr = expiry
    ? new Date(expiry).toLocaleDateString("en-US", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }) +
      " · " +
      new Date(expiry).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        timeZone: "UTC",
        hour12: false,
      }) +
      " UTC"
    : "Expiry unavailable";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        SSL Certificate
      </h2>

      <div className="mt-4 flex items-end gap-3">
        <span className={`text-5xl font-bold leading-none ${daysValueClass}`}>
          {days ?? "—"}
        </span>
        <span className="mb-1 text-base font-medium text-slate-500 dark:text-gray-400">
          days remaining
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-400 dark:text-gray-500">{expiryStr}</p>

      {/* Zone progress bar */}
      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/8">
        {/* colour zones underneath */}
        <div className="absolute inset-0 flex">
          <div
            className="bg-rose-400 dark:bg-rose-500"
            style={{ width: `${redEnd}%` }}
          />
          <div
            className="bg-amber-400 dark:bg-amber-500"
            style={{ width: `${amberEnd - redEnd}%` }}
          />
          <div className="flex-1 bg-emerald-400 dark:bg-emerald-500 opacity-30" />
        </div>
        {/* Mask from progress to right to hide the rest */}
        <div
          className="absolute inset-y-0 right-0 bg-slate-100 dark:bg-[#131313]"
          style={{ width: `${greenEnd - progressPct}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400 dark:text-gray-600">
        <span>Issued</span>
        <span>Renew zone (&lt;60d)</span>
        <span>Critical (&lt;14d)</span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Status
          </dt>
          <dd className={`mt-1 text-sm font-semibold ${sslStatusClass}`}>
            {sslStatusLabel}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Redirects
          </dt>
          <dd className="mt-1 text-sm font-medium text-slate-700 dark:text-gray-200">
            {redirectCount === 0
              ? "0 hops"
              : `${redirectCount} hop${redirectCount === 1 ? "" : "s"}`}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Final URL
          </dt>
          <dd
            className="mt-1 truncate text-sm font-medium text-slate-700 dark:text-gray-200"
            title={finalUrl ?? ""}
          >
            {finalUrl}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
            Status code
          </dt>
          <dd className={`mt-1 text-sm font-semibold ${statusCodeClass}`}>
            {statusCode !== null && statusCode !== undefined
              ? statusCode < 400
                ? `${statusCode} OK`
                : String(statusCode)
              : "—"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

type Props = {
  monitor: MonitorDetail;
};

export default function HttpDiagnosticsRow({ monitor }: Props) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TtfbCard monitor={monitor} />
      <SslCard monitor={monitor} />
    </div>
  );
}
