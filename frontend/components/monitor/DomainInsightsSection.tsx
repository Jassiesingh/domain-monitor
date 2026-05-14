"use client";

import {
  AlertTriangle,
  Clock,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { MonitorDetail } from "@/lib/api";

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

const LEVEL_STYLES: Record<InsightLevel, { card: string; iconWrapper: string; icon: string }> = {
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

function buildInsights(monitor: MonitorDetail, onEdit: () => void): Insight[] {
  const insights: Insight[] = [];
  const days = monitor.daysRemaining;

  if (days !== null && days !== undefined) {
    if (days <= 0) {
      insights.push({
        id: "domain-expired",
        level: "danger",
        icon: ShieldAlert,
        title: "Domain registration expired",
        description:
          "This domain has expired. Renew immediately to prevent loss of the domain and service disruption.",
      });
    } else if (days <= 14) {
      insights.push({
        id: "domain-critical",
        level: "danger",
        icon: ShieldAlert,
        title: `Domain expires in ${days} day${days === 1 ? "" : "s"}`,
        description:
          "Critical renewal window. Contact your registrar immediately — domain transfers after expiry can take days.",
      });
    } else if (days <= 30) {
      insights.push({
        id: "domain-urgent",
        level: "warn",
        icon: AlertTriangle,
        title: `Domain expires in ${days} days — renew soon`,
        description:
          "Your domain expires in under 30 days. Renew it now through your registrar to avoid disruption.",
      });
    } else if (days <= 60) {
      insights.push({
        id: "domain-warn",
        level: "warn",
        icon: AlertTriangle,
        title: `Domain expires in ${days} days`,
        description:
          "Your domain is approaching the renewal window. Consider renewing soon to avoid any lapse in registration.",
      });
    } else {
      insights.push({
        id: "domain-healthy",
        level: "ok",
        icon: ShieldCheck,
        title: "Domain registration healthy",
        description: `${days} days remaining — no action required. You'll be alerted before expiry based on your configured threshold.`,
      });
    }
  }

  // Always shown: WHOIS response time context
  insights.push({
    id: "whois-latency",
    level: "info",
    icon: Clock,
    title: "About WHOIS response times",
    description:
      "WHOIS servers are inherently slow (1–7 seconds is normal). Response time here is not a performance indicator.",
  });

  if (!monitor.email && !monitor.webhookUrl) {
    insights.push({
      id: "no-alert",
      level: "warn",
      icon: AlertTriangle,
      title: "No alert recipient configured",
      description:
        "If this domain expires you won't be notified. Add an email or webhook so you're alerted before the critical window.",
      actionLabel: "Set up alerting",
      onAction: onEdit,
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
        <p className="font-semibold text-slate-950 dark:text-white">{insight.title}</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-gray-300">
          {insight.description}
        </p>
        {insight.actionLabel && insight.onAction ? (
          <button
            type="button"
            onClick={insight.onAction}
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-(--accent) hover:underline"
          >
            {insight.actionLabel} ↗
          </button>
        ) : null}
      </div>
    </div>
  );
}

type Props = {
  monitor: MonitorDetail;
  onEdit: () => void;
};

export default function DomainInsightsSection({ monitor, onEdit }: Props) {
  const insights = buildInsights(monitor, onEdit);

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
