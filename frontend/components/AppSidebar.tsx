"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { fetchMonitors, type MonitorSummary } from "@/lib/api";
import { getNextSchedulerRefreshDelayMs } from "@/lib/refresh";

const isHealthyStatus = (status: string) =>
  status === "HEALTHY" || status === "RECOVERED";

export default function AppSidebar() {
  const pathname = usePathname();
  const [monitors, setMonitors] = useState<MonitorSummary[]>([]);

  const loadMonitors = useCallback(async () => {
    try {
      const data = await fetchMonitors();
      setMonitors(data);
    } catch {
      setMonitors([]);
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    fetchMonitors()
      .then((data) => {
        if (isActive) {
          setMonitors(data);
        }
      })
      .catch(() => {
        if (isActive) {
          setMonitors([]);
        }
      });

    return () => {
      isActive = false;
    };
  }, [loadMonitors, pathname]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadMonitors();
    }, getNextSchedulerRefreshDelayMs());

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadMonitors, monitors]);

  return (
    <aside className="sticky top-0 flex h-screen w-full flex-col border-r border-slate-200 bg-white p-4 shadow-none dark:border-white/8 dark:bg-[#131313]">
      <Link
        href="/"
        className="flex items-center gap-3 rounded-[1.25rem] px-2 py-2 text-slate-950 dark:text-white"
      >
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
          PM
        </span>
        <div>
          <p className="text-base font-semibold tracking-tight">PulsePanel</p>
          <p className="text-xs uppercase tracking-[0.24em] text-slate-500 dark:text-gray-400">
            Reliability Ops
          </p>
        </div>
      </Link>

      <div className="mt-8 space-y-2">
        <p className="px-2 text-xs font-medium uppercase tracking-[0.22em] text-slate-500 dark:text-gray-400">
          Main
        </p>
        <Link
          href="/"
          className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium transition ${
            pathname === "/"
              ? "border border-[color:var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white"
          }`}
        >
          <span>Dashboard</span>
          <span className="text-xs">{monitors.length}</span>
        </Link>
        <Link
          href="/incidents"
          className={`flex items-center rounded-2xl px-4 py-3 text-sm font-medium transition ${
            pathname === "/incidents"
              ? "border border-[color:var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white"
          }`}
        >
          Incidents
        </Link>
        <Link
          href="/settings/status-page"
          className={`flex items-center rounded-2xl px-4 py-3 text-sm font-medium transition ${
            pathname === "/settings/status-page"
              ? "border border-[color:var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white"
          }`}
        >
          Status Page
        </Link>
      </div>

      <div className="mt-8 min-h-0 flex-1">
        <div className="mb-3 flex items-center justify-between px-2">
          <p className="text-xs font-medium uppercase tracking-[0.22em] text-slate-500 dark:text-gray-400">
            Monitors
          </p>
          <span className="text-xs text-slate-400 dark:text-gray-500">
            {monitors.length}
          </span>
        </div>

        <div className="space-y-2 overflow-y-auto pr-1">
          {monitors.length === 0 ? (
            <div className="ui-soft-panel rounded-2xl px-4 py-4 text-sm text-slate-500 dark:text-gray-400">
              No monitors yet.
            </div>
          ) : (
            monitors.map((monitor) => {
              const isActive = pathname === `/monitor/${monitor.id}`;

              return (
                <Link
                  key={monitor.id}
                  href={`/monitor/${encodeURIComponent(monitor.id)}`}
                  className={`block rounded-2xl border px-4 py-3 transition ${
                    isActive
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-transparent bg-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-white/8 dark:hover:bg-white/5"
                  }`}
                >
	                  <div className="flex items-start justify-between gap-3">
	                    <div className="min-w-0">
                        {(() => {
                          const monitorTarget =
                            monitor.monitorType === "TCP" && monitor.host && monitor.port
                              ? `${monitor.host}:${monitor.port}`
                              : monitor.domainName || monitor.url;

                          return (
                            <>
	                      <p className="truncate text-sm font-medium text-slate-800 dark:text-white">
	                        {monitor.name?.trim() || monitorTarget}
	                      </p>
	                      <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">
	                        {monitor.name
	                          ? monitorTarget
	                          : monitor.monitorType === "DOMAIN_EXPIRY"
	                            ? "Domain expiry monitor"
                                : monitor.monitorType === "TCP"
                                  ? "TCP monitor"
	                            : `${monitor.monitorType} monitor`}
	                      </p>
                            </>
                          );
                        })()}
	                    </div>
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                        isHealthyStatus(monitor.currentStatus)
                          ? "bg-emerald-400"
                          : monitor.currentStatus === "WARNING" || monitor.currentStatus === "PENDING"
                            ? "bg-amber-400"
                            : "bg-rose-400"
                      }`}
                    />
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>

    </aside>
  );
}
