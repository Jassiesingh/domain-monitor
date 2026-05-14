"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FullIncident } from "@/lib/api";
import {
  calcLiveSeconds,
  formatDurationSec,
  formatIncidentReason,
  formatTimestamp,
} from "./incidentUtils";

const MONITOR_TYPE_LABELS: Record<string, string> = {
  HTTP: "HTTP",
  SSL: "SSL",
  DOMAIN_EXPIRY: "Domain",
  TCP: "TCP",
};

type Props = {
  incident: FullIncident;
  index: number;
  showMonitor?: boolean;
  href?: string;
};

export default function IncidentCard({
  incident,
  index,
  showMonitor = false,
  href,
}: Props) {
  const [liveSec, setLiveSec] = useState<number | null>(
    incident.isActive ? calcLiveSeconds(incident.startedAt) : null,
  );

  useEffect(() => {
    if (!incident.isActive) return;
    const id = window.setInterval(() => {
      setLiveSec(calcLiveSeconds(incident.startedAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [incident.isActive, incident.startedAt]);

  const displayDuration = incident.isActive
    ? liveSec !== null
      ? `Active for ${formatDurationSec(liveSec)}`
      : "Active"
    : formatDurationSec(incident.durationSec);

  const badgeClasses = incident.isActive
    ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
    : "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300";

  const baseCardClass = incident.isActive
    ? "rounded-2xl border border-rose-200/60 bg-rose-50/40 px-4 py-4 shadow-sm dark:border-rose-900/30 dark:bg-rose-950/10"
    : "rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-4 shadow-sm dark:border-gray-800 dark:bg-[#131313]";

  const cardClass = href
    ? `${baseCardClass} block cursor-pointer transition-colors hover:bg-white dark:hover:bg-[#171717]`
    : baseCardClass;

  const inner = (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium uppercase tracking-[0.24em] text-slate-500 dark:text-gray-400">
              Incident {index}
            </p>
            {showMonitor && (
              <>
                <span className="text-slate-300 dark:text-gray-600">·</span>
                <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/8 dark:text-gray-300">
                  {MONITOR_TYPE_LABELS[incident.monitorType] ?? incident.monitorType}
                </span>
                <span className="max-w-[180px] truncate text-xs text-slate-500 dark:text-gray-400">
                  {incident.monitorName ?? incident.monitorTarget}
                </span>
              </>
            )}
          </div>
          <p className="mt-2 text-base font-semibold text-slate-950 dark:text-white">
            {formatTimestamp(incident.startedAt)}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{displayDuration}</p>
        </div>
        <span
          className={`inline-flex w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${badgeClasses}`}
        >
          {incident.isActive ? "Active" : "Resolved"}
        </span>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(
          [
            ["Started at", formatTimestamp(incident.startedAt)],
            [
              "Resolved at",
              incident.isActive ? "Still active" : formatTimestamp(incident.resolvedAt),
            ],
            ["Duration", displayDuration],
            ["Failure reason", formatIncidentReason(incident)],
          ] as [string, string][]
        ).map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200/80 bg-white px-3 py-3 dark:border-gray-800 dark:bg-[#101010]"
          >
            <dt className="text-[11px] font-medium uppercase tracking-[0.22em] text-slate-500 dark:text-gray-400">
              {label}
            </dt>
            <dd className="mt-2 text-sm font-medium text-slate-700 dark:text-gray-200">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );

  return (
    <article className="group relative pl-8 sm:pl-10">
      <div
        className="absolute left-3 top-0 bottom-0 w-px bg-slate-200 dark:bg-gray-800 sm:left-4"
        aria-hidden="true"
      />
      <div
        className={`absolute left-0 top-6 h-6 w-6 rounded-full border-4 border-white shadow-sm dark:border-[#131313] sm:left-1 ${
          incident.isActive
            ? "animate-pulse bg-rose-500 shadow-rose-500/20"
            : "bg-emerald-500 shadow-emerald-500/20"
        }`}
        aria-hidden="true"
      />
      {href ? (
        <Link href={href} className={cardClass}>
          {inner}
        </Link>
      ) : (
        <div className={cardClass}>{inner}</div>
      )}
    </article>
  );
}
