"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import {
  deleteMonitor,
  fetchMonitorLogs,
  formatIntervalLabel,
  formatMonitorStatusLabel,
  formatMonitorTypeLabel,
  updateMonitorSettings,
  type MonitorLogEntry,
  type MonitorSummary,
} from "@/lib/api";

type MonitorCardProps = {
  monitor: MonitorSummary;
  onActionComplete: () => Promise<void> | void;
};

const DASHBOARD_TIMELINE_LIMIT = 12;

const getStatusClasses = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300";
  }

  if (status === "WARNING" || status === "PENDING") {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300";
  }

  return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300";
};

const getStatusDotClasses = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED") {
    return "bg-emerald-500";
  }

  if (status === "WARNING" || status === "PENDING") {
    return "bg-amber-500";
  }

  return "bg-rose-500";
};

const formatResponseTime = (value?: number | null) => {
  if (value === null || value === undefined) {
    return "Unavailable";
  }

  return `${value} ms`;
};

const getTimelineColor = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED") {
    return "bg-emerald-500";
  }

  if (status === "WARNING" || status === "PENDING") {
    return "bg-amber-500";
  }

  return "bg-rose-500";
};

const formatCompactTimestamp = (value: string | null | undefined) => {
  if (!value) {
    return "Never checked";
  }

  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

const getSignalLabel = (monitor: MonitorSummary) => {
  if (monitor.monitorType === "SSL") {
    return "SSL expiry";
  }

  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    return "Domain expiry";
  }

  return "Response";
};

const getSignalValue = (monitor: MonitorSummary) => {
  if (monitor.monitorType === "SSL") {
    if (monitor.sslDaysRemaining === null || monitor.sslDaysRemaining === undefined) {
      return "Unavailable";
    }

    return `${monitor.sslDaysRemaining} day${monitor.sslDaysRemaining === 1 ? "" : "s"}`;
  }

  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    if (monitor.daysRemaining === null || monitor.daysRemaining === undefined) {
      return "Unavailable";
    }

    return `${monitor.daysRemaining} day${monitor.daysRemaining === 1 ? "" : "s"}`;
  }

  return formatResponseTime(monitor.lastResponseTime);
};

const getCadenceLabel = (monitor: MonitorSummary) => {
  if (monitor.monitorType === "SSL" || monitor.monitorType === "DOMAIN_EXPIRY") {
    return "Daily";
  }

  return formatIntervalLabel(monitor.interval);
};

export default function MonitorCard({ monitor, onActionComplete }: MonitorCardProps) {
  const [recentChecks, setRecentChecks] = useState<MonitorLogEntry[]>(
    monitor.recentChecks ?? [],
  );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let isActive = true;

    fetchMonitorLogs(monitor.id)
      .then((logs) => {
        if (isActive) {
          setRecentChecks(logs.slice(0, DASHBOARD_TIMELINE_LIMIT));
        }
      })
      .catch(() => {
        if (isActive) {
          setRecentChecks(monitor.recentChecks ?? []);
        }
      });

    return () => {
      isActive = false;
    };
  }, [monitor.id, monitor.lastCheckedAt, monitor.recentChecks]);

  const timelineChecks = useMemo(
    () => [...recentChecks].reverse(),
    [recentChecks],
  );
  const timelineSlots = useMemo(() => {
    const emptySlotCount = Math.max(0, DASHBOARD_TIMELINE_LIMIT - timelineChecks.length);

    return [
      ...Array.from({ length: emptySlotCount }, () => null),
      ...timelineChecks,
    ];
  }, [timelineChecks]);

  const lastCheckedLabel = formatCompactTimestamp(monitor.lastCheckedAt);
  const monitorResource = getMonitorResource(monitor);
  const monitorTitle = monitor.name?.trim() || monitorResource || monitor.url;

  const statusClasses = getStatusClasses(monitor.currentStatus);
  const statusLabel = formatMonitorStatusLabel(
    monitor.currentStatus,
    monitor.monitorType,
  );
  const signalLabel = getSignalLabel(monitor);
  const signalValue = getSignalValue(monitor);
  const cadenceLabel = getCadenceLabel(monitor);

  useEffect(() => {
    if (!isMenuOpen) {
      return undefined;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (menuContainerRef.current?.contains(event.target as Node)) {
        return;
      }

      setIsMenuOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isMenuOpen]);

  const handleMenuToggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsMenuOpen((current) => !current);
  };

  const handlePauseToggle = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      setIsMutating(true);
      setActionError(null);
      setIsMenuOpen(false);
      await updateMonitorSettings(monitor.id, { isPaused: !monitor.isPaused });
      await onActionComplete();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Failed to update monitor state.",
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleDelete = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const confirmed = window.confirm(`Delete monitor for ${monitorResource ?? monitor.url}? This cannot be undone.`);

    if (!confirmed) {
      return;
    }

    const doubleConfirmed = window.confirm(
      "Please confirm again. This will permanently remove the monitor and its logs.",
    );

    if (!doubleConfirmed) {
      return;
    }

    try {
      setIsMutating(true);
      setActionError(null);
      setIsMenuOpen(false);
      await deleteMonitor(monitor.id);
      await onActionComplete();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Failed to delete monitor.",
      );
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <article className="px-4 py-4 transition hover:bg-slate-50 dark:hover:bg-white/[0.03]">
      <div className="grid gap-3 xl:grid-cols-[minmax(160px,1fr)_110px_110px_100px_130px_128px_44px] xl:items-center">
        <Link
          href={`/monitor/${encodeURIComponent(monitor.id)}`}
          className="min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-soft)]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${getStatusDotClasses(monitor.currentStatus)}`} />
            <h2 className="truncate text-sm font-semibold text-slate-950 dark:text-white">
              {monitorTitle}
            </h2>
          </div>
          <p className="mt-1 truncate text-sm text-slate-500 dark:text-gray-400">
            {monitorResource || "No target"}
          </p>
          <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-slate-400 dark:text-gray-500">
            {formatMonitorTypeLabel(monitor.monitorType)}
          </p>
        </Link>

        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-gray-400 xl:sr-only">
            Status
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${statusClasses}`}
            >
              {statusLabel}
            </span>
            {monitor.isPaused ? (
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-white/8 dark:bg-white/8 dark:text-gray-300">
                Paused
              </span>
            ) : null}
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-gray-400">
            {signalLabel}
          </p>
          <p className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-gray-100">
            {signalValue}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-gray-400">
            Cadence
          </p>
          <p className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-gray-100">
            {cadenceLabel}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-gray-400">
            Last checked
          </p>
          <p className="mt-1 text-sm font-medium text-slate-900 dark:text-gray-100">
            {lastCheckedLabel}
          </p>
        </div>

        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-gray-400 xl:sr-only">
            History
          </p>
          {timelineChecks.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-gray-400">No checks</p>
          ) : (
            <div className="grid grid-cols-12 gap-1" aria-label={`${timelineChecks.length} recent checks`}>
              {timelineSlots.map((check, index) => (
                <span
                  key={check ? `${check.createdAt}-${index}` : `empty-${index}`}
                  title={
                    check
                      ? `${formatMonitorStatusLabel(check.status, monitor.monitorType)} · ${formatCompactTimestamp(check.createdAt)} · ${check.responseTime} ms`
                      : "No check"
                  }
                  className={
                    check
                      ? `h-7 rounded-sm ${getTimelineColor(check.status)}`
                      : "h-7 rounded-sm bg-slate-200/75 dark:bg-white/8"
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div ref={menuContainerRef} className="relative flex justify-end" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            onClick={handleMenuToggle}
            disabled={isMutating}
            className="ui-button-secondary inline-flex h-10 w-10 items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Open monitor options"
            aria-expanded={isMenuOpen}
          >
            <MoreHorizontal size={18} />
          </button>

          {isMenuOpen ? (
            <div className="absolute right-0 top-12 z-30 w-48 rounded-lg border border-slate-200 bg-white p-2 shadow-xl dark:border-white/8 dark:bg-[#151515]">
              <button
                type="button"
                onClick={handlePauseToggle}
                disabled={isMutating}
                className="flex w-full items-center rounded-md px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:text-gray-200 dark:hover:bg-white/8"
              >
                {monitor.isPaused ? "Resume monitor" : "Pause monitor"}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isMutating}
                className="mt-1 flex w-full items-center rounded-md px-3 py-2.5 text-left text-sm text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-rose-300 dark:hover:bg-rose-950/30"
              >
                Delete monitor
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {actionError ? (
        <p className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {actionError}
        </p>
      ) : null}

      {monitor.statusMessage ? (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          {monitor.statusMessage}
        </p>
      ) : null}
    </article>
  );
}
