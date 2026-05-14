"use client";

import { useEffect, useState } from "react";
import type { PublicActiveIncident, PublicStatusMonitor } from "@/lib/api";

const CAUSE_LABEL: Record<string, string> = {
  HTTP_STATUS: "HTTP error", TIMEOUT: "Request timed out",
  DNS_FAILURE: "DNS lookup failed", SSL_ISSUE: "SSL error",
  CONNECTION_FAILED: "Connection refused", INVALID_HOST: "Invalid host",
  INVALID_REDIRECT: "Invalid redirect", TOO_MANY_REDIRECTS: "Too many redirects",
};

function formatCause(cause: string | null, lastError: string | null): string {
  if (!cause) return "Unknown error";
  if (cause === "HTTP_STATUS") return lastError ?? "HTTP error";
  return CAUSE_LABEL[cause] ?? cause;
}

function liveDuration(startedAt: string): string {
  const secs = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  if (secs < 60) return `${secs}s`;
  const m = Math.floor(secs / 60), s = secs % 60;
  if (secs < 3600) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60), rm = m % 60;
  return rm > 0 ? `${h}h ${rm}m` : `${h}h`;
}

type FlatIncident = PublicActiveIncident & { monitorName: string | null; monitorTarget: string };

function IncidentRow({ incident }: { incident: FlatIncident }) {
  const [dur, setDur] = useState(() => liveDuration(incident.startedAt));

  useEffect(() => {
    const id = window.setInterval(() => setDur(liveDuration(incident.startedAt)), 1000);
    return () => window.clearInterval(id);
  }, [incident.startedAt]);

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-200/70 bg-rose-50/60 px-4 py-3 dark:border-rose-900/40 dark:bg-rose-950/20">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {incident.monitorName?.trim() || incident.monitorTarget}
          </p>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">
          {formatCause(incident.cause, incident.lastError)}
        </p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold text-rose-700 dark:text-rose-400 tabular-nums">{dur}</p>
        <p className="text-xs text-slate-400 dark:text-gray-500">ongoing</p>
      </div>
    </div>
  );
}

type Props = { monitors: PublicStatusMonitor[] };

export default function StatusActiveIncidents({ monitors }: Props) {
  const flat: FlatIncident[] = monitors.flatMap((m) =>
    m.activeIncidents.map((inc) => ({
      ...inc,
      monitorName: m.name,
      monitorTarget: m.target,
    })),
  );

  if (flat.length === 0) return null;

  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-rose-600 dark:text-rose-400">
        Active incidents
      </h2>
      <div className="space-y-2">
        {flat.map((inc) => (
          <IncidentRow key={inc.id} incident={inc} />
        ))}
      </div>
    </section>
  );
}
