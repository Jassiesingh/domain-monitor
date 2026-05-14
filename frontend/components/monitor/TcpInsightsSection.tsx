"use client";

import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  Info,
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

const PORT_CONTEXT: Record<number, { name: string; impact: string }> = {
  21: {
    name: "FTP",
    impact: "A TCP failure here means file transfers to/from this server will fail.",
  },
  22: {
    name: "SSH",
    impact:
      "A TCP failure here means no SSH access — deployments, remote commands, and tunnel-based workflows will be blocked.",
  },
  25: {
    name: "SMTP",
    impact: "A TCP failure here means outbound email delivery from this server will fail.",
  },
  80: {
    name: "HTTP",
    impact:
      "A TCP failure here means your site is unreachable over plain HTTP. HTTPS (port 443) may still work.",
  },
  443: {
    name: "HTTPS",
    impact:
      "A TCP failure here means your site is unreachable even if the server is running. Use the HTTP and SSL monitors to verify the full response and certificate.",
  },
  3306: {
    name: "MySQL",
    impact: "A TCP failure here means your MySQL database is not accepting connections.",
  },
  5432: {
    name: "PostgreSQL",
    impact:
      "A TCP failure here means your PostgreSQL database is not accepting connections.",
  },
  6379: {
    name: "Redis",
    impact:
      "A TCP failure here means Redis is unreachable — caching, queues, and session stores relying on it will fail.",
  },
  27017: {
    name: "MongoDB",
    impact:
      "A TCP failure here means your MongoDB instance is not accepting connections.",
  },
};

function buildInsights(
  monitor: MonitorDetail,
  incidentSummary: IncidentMetrics,
  logs: MonitorLogEntry[],
  onSetupAlerting: () => void,
): Insight[] {
  const insights: Insight[] = [];
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent7d = logs.filter((l) => new Date(l.createdAt).getTime() > sevenDaysAgo);
  const avg7d =
    recent7d.length > 0
      ? recent7d.reduce((s, l) => s + l.responseTime, 0) / recent7d.length
      : null;

  // High connection time variance: peak > 5× avg over 7d
  if (avg7d !== null && recent7d.length >= 3) {
    const peak = Math.max(...recent7d.map((l) => l.responseTime));
    if (peak > avg7d * 5) {
      insights.push({
        id: "tcp-variance",
        level: "warn",
        icon: TrendingUp,
        title: "High connection time variance detected",
        description: `Peak was ${peak} ms vs ${Math.round(avg7d)} ms average over 7 days. This may indicate server load spikes or network instability on this port.`,
      });
    }
  }

  // Uptime < 99.9%
  const uptime30 = monitor.uptimePercentage30Days ?? null;
  if (uptime30 !== null && uptime30 < 99.9) {
    const downtimeMins = Math.round((1 - uptime30 / 100) * 30 * 24 * 60);
    insights.push({
      id: "tcp-uptime-warn",
      level: "warn",
      icon: AlertTriangle,
      title: `Port availability is ${uptime30.toFixed(2)}% over 30 days`,
      description: `That's approximately ${downtimeMins} minutes of downtime this month — below the 99.9% SLA threshold. Investigate whether the host, port, or network path is intermittently unreachable.`,
    });
  } else if (uptime30 !== null && uptime30 >= 100) {
    insights.push({
      id: "tcp-uptime-perfect",
      level: "ok",
      icon: CheckCircle2,
      title: "Port has been consistently reachable",
      description: "100% availability over the last 30 days. No connection failures recorded.",
    });
  } else if (uptime30 !== null && incidentSummary.totalIncidents === 0) {
    insights.push({
      id: "tcp-clean",
      level: "ok",
      icon: CheckCircle2,
      title: "Clean incident record",
      description: `${uptime30.toFixed(2)}% uptime over 30 days with zero incidents — better than the 99.9% SLA standard.`,
    });
  }

  // No alert configured
  if (!monitor.email && !monitor.webhookUrl) {
    insights.push({
      id: "no-alert",
      level: "danger",
      icon: BellOff,
      title: "No alert recipient configured",
      description:
        "If this port goes down you won't be notified. Add an email or webhook so you're alerted within the first check cycle.",
      actionLabel: "Set up alerting",
      onAction: onSetupAlerting,
    });
  }

  // Known port: service context card
  const portContext = monitor.port ? PORT_CONTEXT[monitor.port] : undefined;
  if (portContext) {
    insights.push({
      id: "port-context",
      level: "info",
      icon: Info,
      title: `This port handles ${portContext.name} traffic`,
      description: portContext.impact,
    });
  }

  // Always: TCP vs HTTP explanation
  insights.push({
    id: "tcp-vs-http",
    level: "info",
    icon: Info,
    title: "TCP monitoring vs HTTP monitoring",
    description:
      "TCP monitoring confirms the port is open and accepting connections. It does not verify the HTTP response or SSL certificate — use the HTTP and SSL monitors for that.",
  });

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
  incidentSummary: IncidentMetrics;
  logs: MonitorLogEntry[];
  monitor: MonitorDetail;
  onSetupAlerting: () => void;
};

export default function TcpInsightsSection({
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
