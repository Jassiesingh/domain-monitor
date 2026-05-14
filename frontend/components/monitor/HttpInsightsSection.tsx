"use client";

import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { IncidentMetrics, MonitorDetail, MonitorLogEntry } from "@/lib/api";

type InsightLevel = "ok" | "info" | "warn" | "danger";

type Insight = {
  id: string;
  level: InsightLevel;
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
};

const LEVEL_STYLES: Record<
  InsightLevel,
  { card: string; iconWrapper: string; icon: string }
> = {
  ok: {
    card: "border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/30",
    iconWrapper: "bg-emerald-100 dark:bg-emerald-950/60",
    icon: "text-emerald-600 dark:text-emerald-300",
  },
  info: {
    card: "border-slate-200 bg-slate-50 dark:border-white/8 dark:bg-[#171717]",
    iconWrapper: "bg-slate-100 dark:bg-white/8",
    icon: "text-slate-500 dark:text-gray-400",
  },
  warn: {
    card: "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30",
    iconWrapper: "bg-amber-100 dark:bg-amber-950/60",
    icon: "text-amber-600 dark:text-amber-300",
  },
  danger: {
    card: "border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30",
    iconWrapper: "bg-rose-100 dark:bg-rose-950/60",
    icon: "text-rose-600 dark:text-rose-300",
  },
};

function buildInsights(
  monitor: MonitorDetail,
  incidentSummary: IncidentMetrics,
  logs: MonitorLogEntry[],
  onSetupAlerting: () => void,
): Insight[] {
  const insights: Insight[] = [];

  // SSL expiry insight
  const isHttps = (monitor.finalUrl ?? monitor.url ?? "")
    .toLowerCase()
    .startsWith("https://");
  if (isHttps && monitor.sslDaysRemaining !== null && monitor.sslDaysRemaining !== undefined) {
    const days = monitor.sslDaysRemaining;
    if (days <= 14) {
      insights.push({
        id: "ssl-critical",
        level: "danger",
        icon: ShieldAlert,
        title: `SSL certificate expires in ${days} days`,
        description:
          "Your certificate is in the critical window. Most CAs take 1–3 days to issue. Renew now to avoid downtime.",
      });
    } else if (days <= 60) {
      insights.push({
        id: "ssl-warn",
        level: "warn",
        icon: ShieldAlert,
        title: `SSL certificate expires in ${days} days`,
        description:
          "Your certificate is valid but approaching the 60-day mark — the common renewal window for Let's Encrypt and most CAs. Consider renewing soon to avoid accidental expiry.",
      });
    }
  }

  // Missing alert recipient
  if (!monitor.email && !monitor.webhookUrl) {
    insights.push({
      id: "no-alert",
      level: "warn",
      icon: BellOff,
      title: "No alert recipient configured",
      description: `You have ${incidentSummary.totalIncidents} incident${incidentSummary.totalIncidents === 1 ? "" : "s"}, but if downtime occurs you won't be notified. Add an email or webhook so you're alerted within the first check cycle.`,
      actionLabel: "Set up alerting",
      onAction: onSetupAlerting,
    });
  }

  // Response spike — any log > 1.5× 7d average
  if (logs.length >= 3) {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent7d = logs.filter(
      (l) => new Date(l.createdAt).getTime() > sevenDaysAgo,
    );
    if (recent7d.length >= 2) {
      const avg7d =
        recent7d.reduce((s, l) => s + l.responseTime, 0) / recent7d.length;
      const spikes = logs.filter(
        (l) => l.responseTime > avg7d * 1.5 && l.responseTime > 500,
      );
      if (spikes.length > 0) {
        const peak = Math.max(...spikes.map((l) => l.responseTime));
        const pctOver = Math.round((peak / avg7d - 1) * 100);
        insights.push({
          id: "response-spike",
          level: "warn",
          icon: TrendingUp,
          title: "Response time spikes detected",
          description: `Peak response of ${peak} ms was ${pctOver}% above your 7-day average of ${Math.round(avg7d)} ms. Consider profiling your server or checking for upstream slowdowns.`,
        });
      }
    }
  }

  // Clean incident record
  if (incidentSummary.totalIncidents === 0) {
    const since = monitor.upSince
      ? new Date(monitor.upSince).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;
    const uptime30 = (monitor.uptimePercentage30Days ?? 100).toFixed(2);
    const downtimeMins = Math.round((1 - (monitor.uptimePercentage30Days ?? 100) / 100) * 30 * 24 * 60);
    insights.push({
      id: "clean-record",
      level: "ok",
      icon: CheckCircle2,
      title: "Clean incident record",
      description: `Zero downtime incidents${since ? ` since monitoring began on ${since}` : ""}. At ${uptime30}% over 30 days, you have ${downtimeMins <= 0 ? "zero" : `less than ${downtimeMins + 1} minutes of`} monthly downtime exposure — better than the 99.9% SLA standard.`,
    });
  }

  // Fallback: always show at least one info insight
  if (insights.length === 0) {
    insights.push({
      id: "info-default",
      level: "info",
      icon: AlertTriangle,
      title: "Monitor is active",
      description: "All checks are running normally. No anomalies detected.",
    });
  }

  return insights;
}

function InsightCard({ insight }: { insight: Insight }) {
  const styles = LEVEL_STYLES[insight.level];
  const Icon = insight.icon;

  return (
    <div className={`flex gap-4 rounded-lg border p-4 ${styles.card}`}>
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.iconWrapper}`}
      >
        <Icon className={`h-4 w-4 ${styles.icon}`} />
      </div>
      <div className="min-w-0">
        <p className="font-semibold text-slate-950 dark:text-white">
          {insight.title}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-gray-300">
          {insight.description}
        </p>
        {insight.actionLabel && insight.onAction ? (
          <button
            type="button"
            onClick={insight.onAction}
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            {insight.actionLabel} ↗
          </button>
        ) : null}
      </div>
    </div>
  );
}

type Props = {
  incidentSummary: IncidentMetrics;
  logs: MonitorLogEntry[];
  monitor: MonitorDetail;
  onSetupAlerting: () => void;
};

export default function HttpInsightsSection({
  monitor,
  incidentSummary,
  logs,
  onSetupAlerting,
}: Props) {
  const insights = buildInsights(monitor, incidentSummary, logs, onSetupAlerting);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        Insights &amp; Recommendations
      </h2>
      <div className="mt-4 flex flex-col gap-3">
        {insights.map((insight) => (
          <InsightCard key={insight.id} insight={insight} />
        ))}
      </div>
    </div>
  );
}
