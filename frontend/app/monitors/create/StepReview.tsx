"use client";

import { CheckCircle2, Loader2, Zap } from "lucide-react";
import { formatMonitorTypeLabel } from "@/lib/api";
import type { WizardData } from "./wizard-types";

const getIntervalLabel = (seconds: number) => {
  const m = seconds / 60;
  return `${m} minute${m === 1 ? "" : "s"}`;
};

const getTargetSummary = (data: WizardData): string => {
  if (data.monitorType === "HTTP") return data.url.trim() || "Not set";
  if (data.monitorType === "TCP") {
    const h = data.host.trim().toLowerCase();
    return h ? `${h}:${data.port}` : "Not set";
  }
  return data.domain.trim().toLowerCase() || "Not set";
};

const getScheduleSummary = (data: WizardData): string => {
  if (data.monitorType === "SSL" || data.monitorType === "DOMAIN_EXPIRY") return "Daily";
  return `Every ${getIntervalLabel(data.interval)}`;
};

const getAlertsSummary = (data: WizardData): string => {
  if (data.monitorType === "SSL") {
    const parts: string[] = [`expiry < ${data.alertBeforeDays} days`];
    if (data.notifyOnDown) parts.push("expired / invalid");
    return parts.join(", ");
  }
  const events: string[] = [];
  if (data.notifyOnDown) events.push("down");
  if (data.notifyOnRecovery) events.push("recovery");
  if (data.notifyOnExpiry) events.push("expiry");
  return events.length > 0 ? events.join(", ") : "None";
};

type Props = {
  data: WizardData;
  profileEmail: string;
  isSubmitting: boolean;
  error: string | null;
};

export default function StepReview({ data, profileEmail, isSubmitting, error }: Props) {
  const baseRows: [string, string][] = [
    ["Type", formatMonitorTypeLabel(data.monitorType)],
    ["Name", data.name.trim() || "Not set"],
    ["Target", getTargetSummary(data)],
  ];

  const tailRows: [string, string][] = [
    ["Schedule", getScheduleSummary(data)],
    ["Alert to", profileEmail || "Account email"],
    ["Alert on", getAlertsSummary(data)],
  ];

  const midRows: [string, string][] =
    data.monitorType === "DOMAIN_EXPIRY" || data.monitorType === "SSL"
      ? [["Alert before", `${data.alertBeforeDays} day${data.alertBeforeDays === 1 ? "" : "s"}`]]
      : [];

  const rows = [...baseRows, ...midRows, ...tailRows];

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#131313]">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-1 border-t border-slate-100 px-5 py-4 first:border-t-0 dark:border-white/5 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
              {label}
            </p>
            <p className="break-all text-sm font-semibold text-slate-900 dark:text-white sm:text-right">
              {value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#131313]">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-soft) text-(--accent)">
          <Zap size={18} />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-950 dark:text-white">
            First check runs immediately
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
            PulsePanel will run the first check as soon as the monitor is created and repeat on
            the schedule you set.
          </p>
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="ui-button-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="animate-spin" size={16} />
            Creating monitor...
          </>
        ) : (
          <>
            <CheckCircle2 size={16} />
            Create monitor
          </>
        )}
      </button>
    </div>
  );
}
