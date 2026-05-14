"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import {
  ApiError,
  clearStoredToken,
  fetchUserProfile,
  getStoredToken,
  regenerateStatusPageId,
  updateStatusPage,
} from "@/lib/api";

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border transition ${
        checked
          ? "border-emerald-500/60 bg-emerald-500/90"
          : "border-slate-300 bg-slate-300 dark:border-white/10 dark:bg-white/10"
      }`}
    >
      <span
        className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-sm transition ${
          checked ? "left-[1.45rem]" : "left-0.5"
        }`}
      />
    </button>
  );
}

export default function StatusPageSettingsPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [publicStatusId, setPublicStatusId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) { router.replace("/login"); return; }

    fetchUserProfile()
      .then((user) => {
        setEnabled(user.statusPageEnabled ?? false);
        setPublicStatusId(user.publicStatusId ?? null);
      })
      .catch((err) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          clearStoredToken(); router.replace("/login"); return;
        }
        setError("Failed to load settings.");
      })
      .finally(() => setIsLoading(false));
  }, [router]);

  const handleToggle = async (value: boolean) => {
    setEnabled(value);
    setError(null);
    try {
      const result = await updateStatusPage(value);
      setEnabled(result.user.statusPageEnabled);
      setPublicStatusId(result.user.publicStatusId ?? null);
    } catch {
      setEnabled(!value);
      setError("Failed to update status page settings.");
    }
  };

  const handleCopy = () => {
    if (!publicStatusId) return;
    void navigator.clipboard.writeText(`${window.location.origin}/status/${publicStatusId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerate = async () => {
    if (!confirmRegen) { setConfirmRegen(true); return; }
    setIsRegenerating(true);
    setError(null);
    try {
      const result = await regenerateStatusPageId();
      setPublicStatusId(result.user.publicStatusId ?? null);
      setConfirmRegen(false);
    } catch {
      setError("Failed to regenerate URL.");
    } finally {
      setIsRegenerating(false);
    }
  };

  const statusUrl = publicStatusId
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/status/${publicStatusId}`
    : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6 pb-12">
        <nav className="flex items-center gap-2 text-sm text-slate-500 dark:text-gray-400">
          <Link href="/settings" className="hover:text-slate-700 dark:hover:text-gray-200">Settings</Link>
          <span>/</span>
          <span className="text-slate-700 dark:text-gray-200">Status Page</span>
        </nav>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Public status page</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
            Share a public URL so your customers can see your service status without logging in.
          </p>
        </div>

        {isLoading ? (
          <div className="h-32 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/5" />
        ) : (
          <>
            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300">
                {error}
              </p>
            )}

            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/8 dark:bg-[#131313]">
              <label className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Enable public status page</p>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-gray-400">
                    When enabled, a unique URL is generated for your status page.
                  </p>
                </div>
                <Toggle checked={enabled} onChange={handleToggle} />
              </label>

              {enabled && statusUrl && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/8 dark:bg-white/5">
                    <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-gray-400">Your status page URL</p>
                    <div className="flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all text-sm text-[var(--accent)]">{statusUrl}</code>
                      <button
                        onClick={handleCopy}
                        className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/8 dark:bg-white/5 dark:text-gray-200"
                      >
                        {copied ? "Copied!" : "Copy"}
                      </button>
                      <Link
                        href={`/status/${publicStatusId}`}
                        target="_blank"
                        className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/8 dark:bg-white/5 dark:text-gray-200"
                      >
                        Open ↗
                      </Link>
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
                    <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Regenerate URL</p>
                    <p className="mt-1 text-sm text-amber-700/80 dark:text-amber-400/80">
                      This generates a new URL and permanently invalidates the old one. Anyone with the old link will lose access.
                    </p>
                    <button
                      onClick={handleRegenerate}
                      disabled={isRegenerating}
                      className="mt-3 rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-800 transition hover:bg-amber-50 disabled:opacity-50 dark:border-amber-700/60 dark:bg-white/5 dark:text-amber-300"
                    >
                      {isRegenerating ? "Regenerating…" : confirmRegen ? "Confirm — invalidate old URL" : "Regenerate URL"}
                    </button>
                    {confirmRegen && !isRegenerating && (
                      <button onClick={() => setConfirmRegen(false)} className="ml-3 text-sm text-slate-500 hover:underline dark:text-gray-400">
                        Cancel
                      </button>
                    )}
                  </div>
                </>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/8 dark:bg-[#131313]">
              <h2 className="font-semibold text-slate-900 dark:text-white">How it works</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-gray-400">
                <li>· Enable the toggle to get a unique, shareable link.</li>
                <li>· Share the link with customers or embed it in your app.</li>
                <li>· Control which monitors appear via each monitor's <strong className="text-slate-700 dark:text-gray-200">Configure → Details</strong> section.</li>
                <li>· Regenerate the URL to revoke access to the old link.</li>
              </ul>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
