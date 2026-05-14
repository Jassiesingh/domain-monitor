"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import IncidentFilters, {
  type DaysFilter,
  type StatusFilter,
} from "@/components/incidents/IncidentFilters";
import IncidentKpiCards from "@/components/incidents/IncidentKpiCards";
import IncidentTimeline from "@/components/incidents/IncidentTimeline";
import {
  ApiError,
  clearStoredToken,
  fetchIncidents,
  fetchMonitors,
  type FullIncident,
  type MonitorSummary,
} from "@/lib/api";

export default function IncidentsPage() {
  const router = useRouter();
  const [incidents, setIncidents] = useState<FullIncident[]>([]);
  const [monitors, setMonitors] = useState<MonitorSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonitorId, setSelectedMonitorId] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [days, setDays] = useState<DaysFilter>("30");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      const [incidentsData, monitorsData] = await Promise.all([
        fetchIncidents(),
        fetchMonitors(),
      ]);
      setIncidents(incidentsData.incidents);
      setMonitors(monitorsData);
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
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const cutoff =
      days !== "all" ? Date.now() - Number(days) * 24 * 60 * 60 * 1000 : null;

    return incidents.filter((inc) => {
      if (selectedMonitorId && inc.monitorId !== selectedMonitorId) return false;
      if (status === "active" && !inc.isActive) return false;
      if (status === "resolved" && inc.isActive) return false;
      if (cutoff && new Date(inc.startedAt).getTime() < cutoff) return false;
      return true;
    });
  }, [incidents, selectedMonitorId, status, days]);

  const handleFilterChange = useCallback(() => setPage(1), []);

  const handleMonitorChange = useCallback(
    (id: string) => {
      setSelectedMonitorId(id);
      handleFilterChange();
    },
    [handleFilterChange],
  );

  const handleStatusChange = useCallback(
    (s: StatusFilter) => {
      setStatus(s);
      handleFilterChange();
    },
    [handleFilterChange],
  );

  const handleDaysChange = useCallback(
    (d: DaysFilter) => {
      setDays(d);
      handleFilterChange();
    },
    [handleFilterChange],
  );

  return (
    <AppShell>
      <div className="space-y-6 pb-12">
        <div className="ui-page-header">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Incidents
          </h1>
          <p className="text-sm text-slate-500 dark:text-gray-400">
            All incidents across your monitors
          </p>
        </div>

        <IncidentFilters
          monitors={monitors}
          selectedMonitorId={selectedMonitorId}
          status={status}
          days={days}
          onMonitorChange={handleMonitorChange}
          onStatusChange={handleStatusChange}
          onDaysChange={handleDaysChange}
        />

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-white/5" />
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
              <h2 className="mb-6 text-base font-semibold text-slate-950 dark:text-white">
                Timeline
              </h2>
              <IncidentTimeline
                incidents={filtered}
                page={page}
                onPageChange={setPage}
                showMonitor
                linkable
              />
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
