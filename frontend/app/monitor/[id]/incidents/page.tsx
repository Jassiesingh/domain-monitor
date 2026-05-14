"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import IncidentKpiCards from "@/components/incidents/IncidentKpiCards";
import IncidentTimeline from "@/components/incidents/IncidentTimeline";
import UptimeCards from "@/components/incidents/UptimeCards";
import type { DaysFilter, StatusFilter } from "@/components/incidents/IncidentFilters";
import {
  ApiError,
  clearStoredToken,
  fetchMonitorDetails,
  fetchMonitorIncidents,
  formatMonitorStatusLabel,
  type FullIncident,
  type MonitorDetail,
} from "@/lib/api";

const selectClass =
  "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 focus:outline-none dark:border-white/8 dark:bg-[#131313] dark:text-gray-200";

const STATUS_DOT: Record<string, string> = {
  HEALTHY: "bg-emerald-400",
  RECOVERED: "bg-emerald-400",
  WARNING: "bg-amber-400",
  PENDING: "bg-amber-400",
  DOWN: "bg-rose-400",
};

const MONITOR_TYPE_LABELS: Record<string, string> = {
  HTTP: "HTTP",
  SSL: "SSL",
  DOMAIN_EXPIRY: "Domain",
  TCP: "TCP",
};

export default function MonitorIncidentsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const monitorId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [monitor, setMonitor] = useState<MonitorDetail | null>(null);
  const [incidents, setIncidents] = useState<FullIncident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [days, setDays] = useState<DaysFilter>("30");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    if (!monitorId) return;
    try {
      setIsLoading(true);
      const [monitorData, incidentsData] = await Promise.all([
        fetchMonitorDetails(monitorId),
        fetchMonitorIncidents(monitorId),
      ]);
      setMonitor(monitorData);
      setIncidents(incidentsData.incidents);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearStoredToken();
        router.push("/login");
        return;
      }
      setError("Failed to load incidents.");
    } finally {
      setIsLoading(false);
    }
  }, [monitorId, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const cutoff =
      days !== "all" ? Date.now() - Number(days) * 24 * 60 * 60 * 1000 : null;

    return incidents.filter((inc) => {
      if (status === "active" && !inc.isActive) return false;
      if (status === "resolved" && inc.isActive) return false;
      if (cutoff && new Date(inc.startedAt).getTime() < cutoff) return false;
      return true;
    });
  }, [incidents, status, days]);

  const monitorName = monitor?.name?.trim() || monitor?.url || "Monitor";
  const typeLabel = monitor ? (MONITOR_TYPE_LABELS[monitor.monitorType] ?? monitor.monitorType) : "";
  const dotClass = monitor ? (STATUS_DOT[monitor.currentStatus] ?? "bg-slate-400") : "bg-slate-400";

  return (
    <AppShell>
      <div className="space-y-6 pb-12">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-slate-500 dark:text-gray-400">
          <Link href="/monitors" className="hover:text-slate-700 dark:hover:text-gray-200">
            Monitors
          </Link>
          <span>/</span>
          {monitor ? (
            <Link
              href={`/monitor/${monitorId}`}
              className="hover:text-slate-700 dark:hover:text-gray-200"
            >
              {monitorName}
            </Link>
          ) : (
            <span>…</span>
          )}
          <span>/</span>
          <span className="text-slate-700 dark:text-gray-200">Incidents</span>
        </nav>

        {/* Page header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <span className={`h-3 w-3 shrink-0 rounded-full ${dotClass}`} />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {monitorName}
                </h1>
                {typeLabel ? (
                  <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/8 dark:text-gray-300">
                    {typeLabel}
                  </span>
                ) : null}
              </div>
              {monitor ? (
                <p className="mt-0.5 text-sm text-slate-500 dark:text-gray-400">
                  {formatMonitorStatusLabel(monitor.currentStatus, monitor.monitorType)}
                </p>
              ) : null}
            </div>
          </div>
          <Link
            href={`/monitor/${monitorId}`}
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            ← Back to monitor
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-white/5"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300">
            {error}
          </div>
        ) : (
          <>
            <IncidentKpiCards incidents={filtered} />

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
              <h2 className="mb-4 text-base font-semibold text-slate-950 dark:text-white">
                Uptime
              </h2>
              <UptimeCards incidents={incidents} />
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  Timeline
                </h2>
                <div className="flex flex-wrap gap-3">
                  <select
                    value={status}
                    onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }}
                    className={selectClass}
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <select
                    value={days}
                    onChange={(e) => { setDays(e.target.value as DaysFilter); setPage(1); }}
                    className={selectClass}
                  >
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                    <option value="90">Last 90 days</option>
                    <option value="all">All time</option>
                  </select>
                </div>
              </div>
              <IncidentTimeline
                incidents={filtered}
                page={page}
                onPageChange={setPage}
                linkable
              />
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
