"use client";

import { useEffect, useState } from "react";
import type { FullIncident } from "@/lib/api";
import {
  calcLiveSeconds,
  formatDurationSec,
  formatTimeAgo,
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
  incidentNumber: number;
};

export default function IncidentDetailHeader({ incident, incidentNumber }: Props) {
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

  const typeLabel = MONITOR_TYPE_LABELS[incident.monitorType] ?? incident.monitorType;
  const monitorDisplay = incident.monitorName?.trim() || incident.monitorTarget;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-white/8 dark:text-gray-300">
              {typeLabel}
            </span>
            <h1 className="truncate text-xl font-bold text-slate-950 dark:text-white">
              {monitorDisplay}
            </h1>
          </div>
          <p className="mt-1 text-xs font-medium uppercase tracking-[0.2em] text-slate-400 dark:text-gray-500">
            Incident {incidentNumber}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${
              incident.isActive
                ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                : "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                incident.isActive ? "animate-pulse bg-rose-500" : "bg-emerald-500"
              }`}
            />
            {incident.isActive ? "Active" : "Resolved"}
          </span>
          {!incident.isActive && incident.durationSec !== null && (
            <span className="text-xs text-slate-500 dark:text-gray-400">
              Lasted {formatDurationSec(incident.durationSec)}
            </span>
          )}
          {incident.isActive && liveSec !== null && (
            <span className="text-xs text-slate-500 dark:text-gray-400">
              Running for {formatDurationSec(liveSec)}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-6 border-t border-slate-100 pt-4 dark:border-white/6">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 dark:text-gray-500">
            Started
          </p>
          <p className="mt-1 text-base font-semibold text-slate-800 dark:text-gray-100">
            {formatTimeAgo(incident.startedAt)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-gray-400">
            {formatTimestamp(incident.startedAt)}
          </p>
        </div>
        {incident.resolvedAt && (
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 dark:text-gray-500">
              Resolved
            </p>
            <p className="mt-1 text-base font-semibold text-slate-800 dark:text-gray-100">
              {formatTimeAgo(incident.resolvedAt)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-gray-400">
              {formatTimestamp(incident.resolvedAt)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
