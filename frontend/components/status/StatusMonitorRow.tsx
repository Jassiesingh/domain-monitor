import type { PublicStatusMonitor } from "@/lib/api";
import StatusUptimeBar from "./StatusUptimeBar";

const STATUS_PILL: Record<string, { label: string; classes: string }> = {
  HEALTHY:   { label: "Operational", classes: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  RECOVERED: { label: "Operational", classes: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  WARNING:   { label: "Degraded",    classes: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
  PENDING:   { label: "Checking…",  classes: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
  DOWN:      { label: "Outage",      classes: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" },
};

const STATUS_DOT: Record<string, string> = {
  HEALTHY: "bg-emerald-500", RECOVERED: "bg-emerald-500",
  WARNING: "bg-amber-400",   PENDING: "bg-amber-400",
  DOWN: "bg-rose-500",
};

const TYPE_LABEL: Record<string, string> = {
  HTTP: "HTTP", SSL: "SSL", DOMAIN_EXPIRY: "Domain", TCP: "TCP",
};

function UptimeValue({ monitor }: { monitor: PublicStatusMonitor }) {
  if (monitor.monitorType === "SSL") {
    const d = monitor.sslDaysRemaining;
    if (d === null) return <span className="text-slate-400 dark:text-gray-500 text-xs">—</span>;
    const color = d > 30 ? "text-emerald-600 dark:text-emerald-400" : d > 7 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400";
    return <span className={`text-xs font-semibold ${color}`}>{d}d left</span>;
  }
  if (monitor.monitorType === "DOMAIN_EXPIRY") {
    const d = monitor.daysRemaining;
    if (d === null) return <span className="text-slate-400 dark:text-gray-500 text-xs">—</span>;
    const color = d > 30 ? "text-emerald-600 dark:text-emerald-400" : d > 7 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400";
    return <span className={`text-xs font-semibold ${color}`}>{d}d left</span>;
  }
  if (monitor.uptime30d === null) return <span className="text-slate-400 dark:text-gray-500 text-xs">—</span>;
  const pct = monitor.uptime30d;
  const color = pct >= 99 ? "text-emerald-600 dark:text-emerald-400" : pct >= 95 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400";
  return <span className={`text-xs font-semibold tabular-nums ${color}`}>{pct.toFixed(2)}%</span>;
}

type Props = { monitor: PublicStatusMonitor };

export default function StatusMonitorRow({ monitor }: Props) {
  const pill = monitor.isPaused
    ? { label: "Paused", classes: "bg-slate-100 text-slate-500 dark:bg-white/8 dark:text-gray-400" }
    : (STATUS_PILL[monitor.currentStatus] ?? STATUS_PILL.DOWN);
  const dot = monitor.isPaused ? "bg-slate-400" : (STATUS_DOT[monitor.currentStatus] ?? "bg-rose-500");

  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-white/8 dark:bg-[#131313]">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {monitor.name?.trim() || monitor.target}
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-white/8 dark:text-gray-400">
              {TYPE_LABEL[monitor.monitorType] ?? monitor.monitorType}
            </span>
          </div>
          {monitor.name?.trim() && (
            <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-gray-500">
              {monitor.target}
            </p>
          )}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${pill.classes}`}>
          {pill.label}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <StatusUptimeBar bars={monitor.uptimeBars} />
          <p className="mt-1 text-[11px] text-slate-400 dark:text-gray-500">30-day history</p>
        </div>
        <UptimeValue monitor={monitor} />
      </div>
    </div>
  );
}
