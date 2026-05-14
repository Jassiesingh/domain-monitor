"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import IncidentDetailHeader from "@/components/incidents/IncidentDetailHeader";
import IncidentEventTimeline from "@/components/incidents/IncidentEventTimeline";
import {
  ApiError,
  clearStoredToken,
  fetchIncident,
  fetchIncidentComments,
  type FullIncident,
  type IncidentComment,
} from "@/lib/api";
import {
  calcLiveSeconds,
  formatDurationSec,
  formatIncidentReason,
  formatTimestamp,
} from "@/components/incidents/incidentUtils";

export default function IncidentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [incident, setIncident] = useState<FullIncident | null>(null);
  const [incidentNumber, setIncidentNumber] = useState(1);
  const [comments, setComments] = useState<IncidentComment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [liveSec, setLiveSec] = useState<number | null>(null);
  const liveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const [detailData, commentsData] = await Promise.all([
        fetchIncident(id),
        fetchIncidentComments(id),
      ]);
      setIncident(detailData.incident);
      setIncidentNumber(detailData.incidentNumber);
      setComments(commentsData.comments);
      if (detailData.incident.isActive) {
        setLiveSec(calcLiveSeconds(detailData.incident.startedAt));
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401 || err.status === 403) {
          clearStoredToken();
          router.push("/login");
          return;
        }
        if (err.status === 404) { setNotFound(true); return; }
      }
      setNotFound(true);
    } finally {
      setIsLoading(false);
    }
  }, [id, router]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!incident?.isActive) return;
    liveRef.current = window.setInterval(() => {
      setLiveSec(calcLiveSeconds(incident.startedAt));
    }, 1000);
    return () => { if (liveRef.current) window.clearInterval(liveRef.current); };
  }, [incident?.isActive, incident?.startedAt]);

  const handleCommentAdded = useCallback((c: IncidentComment) => {
    setComments((prev) => [c, ...prev]);
  }, []);

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-4 pb-12">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/5" />
          ))}
        </div>
      </AppShell>
    );
  }

  if (notFound || !incident) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-5xl font-bold text-slate-200 dark:text-white/10">404</p>
          <p className="mt-4 text-lg font-semibold text-slate-700 dark:text-gray-200">
            Incident not found
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
            This incident may have been deleted or you don't have access to it.
          </p>
          <Link
            href="/incidents"
            className="mt-6 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--accent-strong)]"
          >
            Back to all incidents
          </Link>
        </div>
      </AppShell>
    );
  }

  const monitorName = incident.monitorName?.trim() || incident.monitorTarget;

  return (
    <AppShell>
      <div className="space-y-5 pb-12">
        {/* Nav row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-2 text-sm text-slate-500 dark:text-gray-400">
            <Link href="/incidents" className="hover:text-slate-700 dark:hover:text-gray-200">
              Incidents
            </Link>
            <span>/</span>
            <span className="max-w-[140px] truncate">{monitorName}</span>
            <span>/</span>
            <span className="text-slate-700 dark:text-gray-200">
              Incident {incidentNumber}
            </span>
          </nav>
          <Link
            href={`/monitor/${incident.monitorId}`}
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            View monitor →
          </Link>
        </div>

        {/* Header */}
        <IncidentDetailHeader incident={incident} incidentNumber={incidentNumber} />

        {/* KPI row */}
        <div className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ["Started at", formatTimestamp(incident.startedAt)],
              [
                "Resolved at",
                incident.resolvedAt ? formatTimestamp(incident.resolvedAt) : "Still active",
              ],
              [
                "Duration",
                incident.isActive
                  ? liveSec !== null
                    ? `${formatDurationSec(liveSec)} (ongoing)`
                    : "Ongoing"
                  : formatDurationSec(incident.durationSec),
              ],
            ] as [string, string][]
          ).map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-4 dark:bg-[#131313]">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
                {label}
              </p>
              <p className="mt-3 text-sm font-semibold text-slate-950 dark:text-white">
                {value}
              </p>
            </div>
          ))}
        </div>

        {/* Details card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
          <h2 className="mb-4 text-base font-semibold text-slate-950 dark:text-white">
            Incident details
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["Failure reason", formatIncidentReason(incident)],
                ["Monitor target", incident.monitorTarget || "—"],
                ["First detected", formatTimestamp(incident.startedAt)],
                [
                  "Recovery detected",
                  incident.resolvedAt ? formatTimestamp(incident.resolvedAt) : "Ongoing",
                ],
              ] as [string, string][]
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] font-medium uppercase tracking-[0.22em] text-slate-400 dark:text-gray-500">
                  {label}
                </dt>
                <dd className="mt-1.5 text-sm font-medium text-slate-800 dark:text-gray-200">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Event timeline + comments */}
        <IncidentEventTimeline
          incident={incident}
          comments={comments}
          onCommentAdded={handleCommentAdded}
        />
      </div>
    </AppShell>
  );
}
