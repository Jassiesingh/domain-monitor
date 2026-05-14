"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  Gauge,
  Plus,
  Search,
  Server,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import EmailVerificationBanner from "@/components/EmailVerificationBanner";
import MonitorCard from "@/components/MonitorCard";
import {
  ApiError,
  clearStoredToken,
  fetchDashboardSummary,
  fetchUserProfile,
  fetchMonitors,
  formatMonitorStatusLabel,
  formatMonitorTypeLabel,
  getStoredToken,
  type DashboardSummary,
  type MonitorSummary,
  type UserProfile,
} from "@/lib/api";
import { getNextSchedulerRefreshDelayMs } from "@/lib/refresh";

type DashboardFilter =
  | "ALL"
  | "HEALTHY"
  | "WARNING"
  | "DOWN"
  | "EXPIRING_SOON"
  | "RESPONSIVE";

const EMPTY_SUMMARY: DashboardSummary = {
  total: 0,
  healthy: 0,
  warning: 0,
  down: 0,
  expiringSoon: 0,
  avgResponseTime: null,
};

const isExpiringSoon = (monitor: MonitorSummary) => {
  if (monitor.monitorType === "SSL") {
    return (
      typeof monitor.sslDaysRemaining === "number" &&
      monitor.sslDaysRemaining <= 30
    );
  }

  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    return (
      typeof monitor.daysRemaining === "number" &&
      typeof monitor.alertBeforeDays === "number" &&
      monitor.daysRemaining <= monitor.alertBeforeDays
    );
  }

  return false;
};

const filterMonitorBySummary = (
  monitor: MonitorSummary,
  filter: DashboardFilter,
) => {
  if (filter === "HEALTHY") {
    return monitor.currentStatus === "HEALTHY";
  }

  if (filter === "WARNING") {
    return (
      monitor.currentStatus === "WARNING" || monitor.currentStatus === "PENDING"
    );
  }

  if (filter === "DOWN") {
    return monitor.currentStatus === "DOWN";
  }

  if (filter === "EXPIRING_SOON") {
    return isExpiringSoon(monitor);
  }

  if (filter === "RESPONSIVE") {
    return monitor.monitorType === "HTTP" || monitor.monitorType === "TCP";
  }

  return true;
};

const getMonitorResource = (monitor: MonitorSummary) => {
  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    return monitor.domainName ?? monitor.url;
  }

  if (monitor.monitorType === "TCP" && monitor.host && monitor.port) {
    return `${monitor.host}:${monitor.port}`;
  }

  return monitor.url;
};

export default function DashboardPage() {
  const router = useRouter();
  const [monitors, setMonitors] = useState<MonitorSummary[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState("");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeFilter, setActiveFilter] = useState<DashboardFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const loadMonitors = useCallback(async (options?: { silent?: boolean }) => {
    const isSilent = options?.silent ?? false;

    try {
      setError(null);

      if (!isSilent) {
        setIsLoading(true);
      }

      const [monitorData, summaryData] = await Promise.all([
        fetchMonitors(),
        fetchDashboardSummary(),
      ]);
      setMonitors(monitorData);
      setSummary(summaryData);
    } catch (loadError) {
      const message =
        loadError instanceof Error ? loadError.message : "Failed to load monitors.";

      if (loadError instanceof ApiError && (loadError.status === 401 || loadError.status === 403)) {
        clearStoredToken();
        router.replace("/login");
        return;
      }

      setError(message);
    } finally {
      if (!isSilent) {
        setIsLoading(false);
      }
    }
  }, [router]);

  useEffect(() => {
    const token = getStoredToken();

    if (!token) {
      router.replace("/login");
      return;
    }

    setAuthToken(token);
    setIsAuthenticated(true);

    Promise.all([loadMonitors(), fetchUserProfile()])
      .then(([, user]) => {
        setProfile(user);
      })
      .catch((loadError) => {
        if (loadError instanceof ApiError && (loadError.status === 401 || loadError.status === 403)) {
          clearStoredToken();
          router.replace("/login");
          return;
        }

        setError(
          loadError instanceof Error ? loadError.message : "Failed to load dashboard.",
        );
      });
  }, [loadMonitors, router]);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      void loadMonitors({ silent: true });
    }, getNextSchedulerRefreshDelayMs());

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isAuthenticated, loadMonitors, monitors]);

  const filteredMonitors = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return monitors.filter((monitor) => {
      if (!filterMonitorBySummary(monitor, activeFilter)) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const searchableText = [
        monitor.name,
        getMonitorResource(monitor),
        monitor.url,
        monitor.domainName,
        monitor.host,
        monitor.port?.toString(),
        formatMonitorTypeLabel(monitor.monitorType),
        formatMonitorStatusLabel(monitor.currentStatus, monitor.monitorType),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedQuery);
    });
  }, [activeFilter, monitors, searchQuery]);

  const summaryCards = useMemo(
    () => [
      {
        key: "ALL" as const,
        label: "Total",
        value: String(summary.total),
        subtitle: "Configured",
        accentClassName: "text-slate-950 dark:text-white",
        icon: Server,
      },
      {
        key: "HEALTHY" as const,
        label: "Healthy",
        value: String(summary.healthy),
        subtitle: "Passing checks",
        accentClassName: "text-emerald-600 dark:text-emerald-400",
        icon: CheckCircle2,
      },
      {
        key: "WARNING" as const,
        label: "Warning",
        value: String(summary.warning),
        subtitle: "Needs review",
        accentClassName: "text-amber-600 dark:text-amber-400",
        icon: AlertCircle,
      },
      {
        key: "DOWN" as const,
        label: "Down",
        value: String(summary.down),
        subtitle: "Action required",
        accentClassName: "text-rose-600 dark:text-rose-400",
        icon: Activity,
      },
      {
        key: "EXPIRING_SOON" as const,
        label: "Expiring soon",
        value: String(summary.expiringSoon),
        subtitle: "SSL / domain",
        accentClassName: "text-orange-600 dark:text-orange-400",
        icon: Clock3,
      },
      {
        key: "RESPONSIVE" as const,
        label: "Avg response",
        value:
          summary.avgResponseTime === null ? "N/A" : `${summary.avgResponseTime} ms`,
        subtitle: "HTTP / TCP",
        accentClassName: "text-sky-600 dark:text-sky-400",
        icon: Gauge,
      },
    ],
    [summary],
  );

  const activeFilterLabel = useMemo(() => {
    const activeCard = summaryCards.find((card) => card.key === activeFilter);
    return activeCard?.label ?? "Total monitors";
  }, [activeFilter, summaryCards]);

  if (!isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10 text-slate-600 dark:bg-[#0e0e0e] dark:text-gray-300">
        Loading...
      </main>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-5 py-4">
        {profile ? (
          <EmailVerificationBanner authToken={authToken} isVerified={profile.isVerified} />
        ) : null}

        <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="ui-page-header">
            <p className="ui-kicker">Dashboard</p>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Monitor dashboard
            </h1>
          </div>
          <Link
            href="/monitors/create"
            className="ui-button-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold"
          >
            <Plus size={17} aria-hidden="true" />
            New Monitor
          </Link>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {summaryCards.map((card) => {
            const isActive = activeFilter === card.key;
            const Icon = card.icon;

            return (
              <button
                key={card.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setActiveFilter((currentFilter) =>
                    currentFilter === card.key ? "ALL" : card.key,
                  );
                }}
                className={`rounded-lg border bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50 dark:bg-[#131313] dark:hover:border-white/16 dark:hover:bg-white/5 ${
                  isActive
                    ? "border-[var(--accent)] ring-2 ring-[var(--accent-soft)]"
                    : "border-slate-200 dark:border-white/8"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
                    {card.label}
                  </span>
                  <Icon className={card.accentClassName} size={18} aria-hidden="true" />
                </div>
                <p className={`mt-3 text-2xl font-semibold ${card.accentClassName}`}>
                  {card.value}
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
                  {card.subtitle}
                </p>
              </button>
            );
          })}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-950 dark:text-white">Monitor list</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
                {activeFilterLabel} · {filteredMonitors.length} visible of {monitors.length}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="relative block sm:w-80">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-gray-500"
                  size={17}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search monitors"
                  className="ui-input h-11 w-full rounded-lg px-10 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                />
              </label>
              {activeFilter !== "ALL" || searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter("ALL");
                    setSearchQuery("");
                  }}
                  className="ui-button-secondary inline-flex h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium"
                >
                  <X size={16} aria-hidden="true" />
                  Clear
                </button>
              ) : null}
            </div>
          </div>

          {isLoading ? <p className="text-sm text-slate-600 dark:text-gray-300">Loading...</p> : null}

          {error ? (
            <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </p>
          ) : null}

          {!isLoading && !error && monitors.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm dark:border-white/10 dark:bg-[#131313]">
              <p className="text-lg font-medium text-slate-800 dark:text-white">
                Start by adding your first monitor
              </p>
            </div>
          ) : null}

          {!isLoading && !error && monitors.length > 0 && filteredMonitors.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm dark:border-white/10 dark:bg-[#131313]">
              <p className="text-lg font-medium text-slate-800 dark:text-white">
                No monitors match this view
              </p>
            </div>
          ) : null}

          {!isLoading && !error && filteredMonitors.length > 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-white/8 dark:bg-[#131313]">
              <div className="hidden grid-cols-[minmax(160px,1fr)_110px_110px_100px_130px_128px_44px] gap-3 border-b border-slate-200 px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:border-white/8 dark:text-gray-400 xl:grid">
                <span>Monitor</span>
                <span>Status</span>
                <span>Signal</span>
                <span>Cadence</span>
                <span>Last checked</span>
                <span>History</span>
                <span className="sr-only">Actions</span>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-white/8">
              {filteredMonitors.map((monitor) => (
                <MonitorCard
                  key={monitor.id}
                  monitor={monitor}
                  onActionComplete={() => loadMonitors({ silent: true })}
                />
              ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
