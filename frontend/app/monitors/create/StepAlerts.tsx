"use client";

import { Bell, CheckCircle2, LockKeyhole, Mail, MessageSquare, Repeat2 } from "lucide-react";
import { DOMAIN_ALERT_BEFORE_DAYS } from "@/lib/api";
import type { DomainAlertBeforeDays, MonitorType } from "@/lib/api";
import type { WizardData } from "./wizard-types";

// TODO: Alert after N consecutive failures (failureThreshold) — not yet in backend

const SSL_THRESHOLD_LABELS: Record<number, string> = {
  30: "30 days",
  14: "14 days",
  7: "7 days",
  3: "3 days",
  1: "1 day",
};

function EmailChannelCard({ profileEmail }: { profileEmail: string }) {
  return (
    <div className="rounded-xl border border-(--accent) bg-(--accent-soft) p-5 ring-2 ring-(--accent)/20">
      <div className="flex items-start justify-between gap-4">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-(--accent) text-white">
          <Mail size={20} />
        </span>
        <CheckCircle2 size={20} className="mt-0.5 text-(--accent)" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-950 dark:text-white">E-mail</h3>
      <p className="mt-1 break-all text-sm text-slate-500 dark:text-gray-400">
        {profileEmail || "Account email"}
      </p>
      <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-sm text-slate-500 dark:bg-black/20 dark:text-gray-400">
        <Repeat2 size={16} />
        No delay, no repeat
      </p>
    </div>
  );
}

function SslAlerts({
  alertBeforeDays,
  notifyOnDown,
  onChange,
}: {
  alertBeforeDays: DomainAlertBeforeDays;
  notifyOnDown: boolean;
  onChange: (updates: Partial<WizardData>) => void;
}) {
  const thresholdsWillFire = DOMAIN_ALERT_BEFORE_DAYS.filter((t) => t <= alertBeforeDays);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-3 text-sm font-medium text-slate-700 dark:text-gray-300">
          Start alerting when expiry is less than
        </p>
        <div className="flex flex-wrap gap-2">
          {DOMAIN_ALERT_BEFORE_DAYS.map((days) => {
            const isSelected = days === alertBeforeDays;
            return (
              <button
                key={days}
                type="button"
                onClick={() =>
                  onChange({ alertBeforeDays: days as DomainAlertBeforeDays })
                }
                className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                  isSelected
                    ? "border-(--accent) bg-(--accent) text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-[#171717] dark:text-gray-200 dark:hover:border-white/20"
                }`}
              >
                {SSL_THRESHOLD_LABELS[days]}
              </button>
            );
          })}
        </div>
        {thresholdsWillFire.length > 1 ? (
          <p className="mt-3 text-xs text-slate-400 dark:text-gray-500">
            Alerts will also fire at all closer thresholds:{" "}
            {thresholdsWillFire
              .filter((t) => t !== alertBeforeDays)
              .map((t) => SSL_THRESHOLD_LABELS[t])
              .join(", ")}
            .
          </p>
        ) : null}
      </div>

      <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 dark:border-white/10 dark:bg-[#131313] dark:hover:border-white/20">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded accent-(--accent)"
          checked={notifyOnDown}
          onChange={(e) => onChange({ notifyOnDown: e.target.checked })}
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            SSL certificate expired or invalid
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-gray-400">
            Alert immediately when the certificate has expired, is self-signed, or cannot be
            validated.
          </p>
        </div>
      </label>
    </div>
  );
}

type Props = {
  monitorType: MonitorType;
  profileEmail: string;
  alertBeforeDays: DomainAlertBeforeDays;
  notifyOnDown: boolean;
  notifyOnRecovery: boolean;
  notifyOnExpiry: boolean;
  showExpiryToggle: boolean;
  onChange: (updates: Partial<WizardData>) => void;
};

export default function StepAlerts({
  monitorType,
  profileEmail,
  alertBeforeDays,
  notifyOnDown,
  notifyOnRecovery,
  notifyOnExpiry,
  showExpiryToggle,
  onChange,
}: Props) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="mb-4 text-sm font-medium text-slate-700 dark:text-gray-300">
          Alert channel
        </p>
        <div className="grid gap-4 lg:grid-cols-3">
          <EmailChannelCard profileEmail={profileEmail} />

          {[
            { label: "SMS", icon: MessageSquare },
            { label: "Push notification", icon: Bell },
          ].map(({ label, icon: Icon }) => (
            <div
              key={label}
              className="cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 p-5 opacity-60 dark:border-white/10 dark:bg-white/5"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-gray-300">
                  <Icon size={20} />
                </span>
                <LockKeyhole size={16} className="mt-0.5 text-slate-400 dark:text-gray-500" />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-700 dark:text-gray-200">
                  {label}
                </h3>
                <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-gray-300">
                  Coming soon
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {monitorType === "SSL" ? (
        <SslAlerts
          alertBeforeDays={alertBeforeDays}
          notifyOnDown={notifyOnDown}
          onChange={onChange}
        />
      ) : (
        <div>
          <p className="mb-3 text-sm font-medium text-slate-700 dark:text-gray-300">
            Notify me when
          </p>
          <div className="flex flex-col gap-3">
            <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 dark:border-white/10 dark:bg-[#131313] dark:hover:border-white/20">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded accent-(--accent)"
                checked={notifyOnDown}
                onChange={(e) => onChange({ notifyOnDown: e.target.checked })}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Monitor goes down
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-gray-400">
                  Get alerted immediately when a check fails.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 dark:border-white/10 dark:bg-[#131313] dark:hover:border-white/20">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded accent-(--accent)"
                checked={notifyOnRecovery}
                onChange={(e) => onChange({ notifyOnRecovery: e.target.checked })}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Monitor recovers
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-gray-400">
                  Know as soon as it comes back up.
                </p>
              </div>
            </label>

            {showExpiryToggle ? (
              <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 dark:border-white/10 dark:bg-[#131313] dark:hover:border-white/20">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded accent-(--accent)"
                  checked={notifyOnExpiry}
                  onChange={(e) => onChange({ notifyOnExpiry: e.target.checked })}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Domain is about to expire
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-gray-400">
                    Advance warning before expiry, based on the threshold you set.
                  </p>
                </div>
              </label>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
