import type { PublicRecentIncident } from "@/lib/api";

const CAUSE_LABEL: Record<string, string> = {
  HTTP_STATUS: "HTTP error", TIMEOUT: "Timed out",
  DNS_FAILURE: "DNS failure", SSL_ISSUE: "SSL error",
  CONNECTION_FAILED: "Connection refused", INVALID_HOST: "Invalid host",
  INVALID_REDIRECT: "Invalid redirect", TOO_MANY_REDIRECTS: "Too many redirects",
};

function formatCause(cause: string | null): string {
  if (!cause) return "—";
  return CAUSE_LABEL[cause] ?? cause;
}

function formatDuration(sec: number | null): string {
  if (sec === null) return "—";
  const s = Math.max(0, sec);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60), rs = s % 60;
  if (s < 3600) return rs > 0 ? `${m}m ${rs}s` : `${m}m`;
  const h = Math.floor(m / 60), rm = m % 60;
  return rm > 0 ? `${h}h ${rm}m` : `${h}h`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

type Props = { incidents: PublicRecentIncident[] };

export default function StatusRecentIncidents({ incidents }: Props) {
  if (incidents.length === 0) return null;

  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-gray-400">
        Past incidents
      </h2>
      <div className="divide-y divide-slate-100 dark:divide-white/6">
        {incidents.map((inc) => (
          <div key={inc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="min-w-0">
              <span className="text-sm font-medium text-slate-800 dark:text-gray-200">
                {inc.monitorName?.trim() || inc.monitorTarget}
              </span>
              <span className="mx-2 text-slate-300 dark:text-gray-600">·</span>
              <span className="text-xs text-slate-500 dark:text-gray-400">
                {formatCause(inc.cause)}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400 dark:text-gray-500">
              <span>{formatDuration(inc.durationSec)}</span>
              <span>{formatDate(inc.startedAt)}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
