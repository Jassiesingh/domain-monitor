"use client";

import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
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
  const days = monitor.sslDaysRemaining;

  if (days !== null && days !== undefined) {
    if (days <= 0) {
      insights.push({
        id: "ssl-expired",
        level: "danger",
        icon: ShieldAlert,
        title: "Certificate expired",
        description:
          "This certificate has expired. Visitors will see browser security warnings. Renew immediately to restore service.",
      });
    } else if (days <= 14) {
      insights.push({
        id: "ssl-critical",
        level: "danger",
        icon: ShieldAlert,
        title: `Certificate expires in ${days} day${days === 1 ? "" : "s"}`,
        description:
          "You are in the critical window. Most CAs take 1–3 days to issue. Renew now to avoid downtime.",
      });
    } else if (days <= 60) {
      insights.push({
        id: "ssl-warn",
        level: "warn",
        icon: ShieldAlert,
        title: `Certificate expires in ${days} days`,
        description:
          "Your certificate is approaching the 60-day renewal window used by Let's Encrypt and most CAs. Consider renewing soon.",
      });
    } else {
      insights.push({
        id: "ssl-healthy",
        level: "ok",
        icon: ShieldCheck,
        title: "Certificate is healthy",
        description: `${days} days remaining — no action required. You'll be alerted before expiry based on your threshold.`,
      });
    }
  }

  if (monitor.sslIssuer?.toLowerCase().includes("let's encrypt")) {
    insights.push({
      id: "auto-renewal",
      level: "info",
      icon: RefreshCw,
      title: "Auto-renewal likely",
      description:
        "Let's Encrypt certificates are typically renewed automatically every ~60 days by your hosting provider or ACME client (e.g. Certbot).",
    });
  }

  if (!monitor.email && !monitor.webhookUrl) {
    insights.push({
      id: "no-alert",
      level: "warn",
      icon: AlertTriangle,
      title: "No alert recipient configured",
      description:
        "If this certificate expires you won't be notified. Add an email or webhook so you're alerted before the critical window.",
      actionLabel: "Set up alerting",
      onAction: onEdit,
    });
  }

  const sanCount = monitor.sslSans?.length ?? 0;
  if (sanCount > 1) {
    insights.push({
      id: "san-count",
      level: "info",
      icon: CheckCircle2,
      title: `Covers ${sanCount} domains`,
      description: `This certificate is valid for ${sanCount} domain${sanCount === 1 ? "" : "s"} or subdomains listed in its Subject Alternative Names.`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: "default",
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

export default function SslInsightsSection({ monitor, onEdit }: Props) {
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
