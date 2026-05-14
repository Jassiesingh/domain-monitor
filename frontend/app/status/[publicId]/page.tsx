"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import StatusActiveIncidents from "@/components/status/StatusActiveIncidents";
import StatusMonitorRow from "@/components/status/StatusMonitorRow";
import StatusRecentIncidents from "@/components/status/StatusRecentIncidents";
import { ApiError, fetchPublicStatus, type PublicStatusResponse } from "@/lib/api";

const POLL_INTERVAL = 60_000;

function OverallBanner({ data }: { data: PublicStatusResponse }) {
  const hasDown = data.monitors.some((m) => !m.isPaused && m.currentStatus === "DOWN");
  const hasWarn = data.monitors.some((m) => !m.isPaused && (m.currentStatus === "WARNING" || m.currentStatus === "PENDING"));

  if (data.allOperational) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 px-5 py-4 dark:bg-emerald-950/30">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
        </span>
        <div>
          <p className="font-semibold text-emerald-800 dark:text-emerald-300">All systems operational</p>
          <p className="text-sm text-emerald-700/70 dark:text-emerald-400/70">All public services are running normally.</p>
        </div>
      </div>
    );
  }

  if (hasDown || data.activeIncidentCount > 0) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-rose-50 px-5 py-4 dark:bg-rose-950/30">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
        </span>
        <div>
          <p className="font-semibold text-rose-800 dark:text-rose-300">Active incident in progress</p>
          <p className="text-sm text-rose-700/70 dark:text-rose-400/70">One or more services are currently experiencing issues.</p>
        </div>
      </div>
    );
  }

  if (hasWarn) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-5 py-4 dark:bg-amber-950/30">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
        </span>
        <div>
          <p className="font-semibold text-amber-800 dark:text-amber-300">Some systems degraded</p>
          <p className="text-sm text-amber-700/70 dark:text-amber-400/70">Some services are operating at reduced capacity.</p>
        </div>
      </div>
    );
  }

  return null;
}

export default function PublicStatusPage() {
  const params = useParams<{ publicId: string }>();
  const publicId = Array.isArray(params?.publicId) ? params.publicId[0] : params?.publicId;

  const [data, setData] = useState<PublicStatusResponse | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "notFound" | "disabled">("loading");
  const [secondsSince, setSecondsSince] = useState(0);
  const lastFetchRef = useRef<number>(0);

  const load = (silent = false) => {
    if (!publicId) return;
    if (!silent) setState("loading");
    fetchPublicStatus(publicId)
      .then((d) => { setData(d); setState("ok"); lastFetchRef.current = Date.now(); setSecondsSince(0); })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 410) setState("disabled");
        else setState("notFound");
      });
  };

  useEffect(() => { load(); }, [publicId]);

  useEffect(() => {
    const poll = window.setInterval(() => load(true), POLL_INTERVAL);
    return () => window.clearInterval(poll);
  }, [publicId]);

  useEffect(() => {
    if (state !== "ok") return;
    const tick = window.setInterval(() => {
      setSecondsSince(Math.floor((Date.now() - lastFetchRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(tick);
  }, [state]);

  useEffect(() => {
    if (data) document.title = `${data.ownerName ? `${data.ownerName} — ` : ""}System Status | PulsePanel`;
  }, [data]);

  if (state === "loading") return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#0e0e0e]">
      <p className="text-sm text-slate-400">Loading…</p>
    </main>
  );

  if (state === "disabled") return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center dark:bg-[#0e0e0e]">
      <p className="text-lg font-semibold text-slate-700 dark:text-gray-200">This status page is currently unavailable.</p>
      <p className="text-sm text-slate-400">The owner has temporarily disabled this page.</p>
    </main>
  );

  if (state === "notFound" || !data) return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center dark:bg-[#0e0e0e]">
      <p className="text-5xl font-bold text-slate-200 dark:text-white/10">404</p>
      <p className="text-lg font-semibold text-slate-700 dark:text-gray-200">Status page not found</p>
      <p className="text-sm text-slate-400">This link may be invalid or the status page may have been removed.</p>
    </main>
  );

  const title = data.ownerName ? `${data.ownerName}'s Status` : "System Status";

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#0e0e0e]">
      <header className="border-b border-slate-200 bg-white dark:border-white/8 dark:bg-[#131313]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h1>
          <Link href="/" className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 dark:text-gray-500 dark:hover:text-gray-300">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--accent)]">PM</span>
            <span>PulsePanel</span>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <OverallBanner data={data} />

        {data.monitors.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500 dark:border-white/8 dark:text-gray-400">
            No services are currently listed on this status page.
          </p>
        ) : (
          <section className="space-y-2">
            {data.monitors.map((m) => <StatusMonitorRow key={m.id} monitor={m} />)}
          </section>
        )}

        <StatusActiveIncidents monitors={data.monitors} />
        <StatusRecentIncidents incidents={data.recentIncidents} />
      </div>

      <footer className="mx-auto max-w-3xl px-4 pb-10 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-white/8">
          <p className="text-xs text-slate-400 dark:text-gray-500">
            Updated {secondsSince}s ago · auto-refreshes every 60s
          </p>
          <Link href="/" className="text-xs text-slate-400 hover:underline dark:text-gray-500">
            Powered by PulsePanel
          </Link>
        </div>
      </footer>
    </main>
  );
}
