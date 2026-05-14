"use client";

import { Calendar } from "lucide-react";
import { FloatingLabelInput } from "@/components/ui/floating-label-input";
import { CREATE_MONITOR_INTERVALS, DOMAIN_ALERT_BEFORE_DAYS } from "@/lib/api";
import type { AllowedInterval, DomainAlertBeforeDays } from "@/lib/api";
import type { TargetFieldErrors, WizardData } from "./wizard-types";

const TCP_TIMEOUT_OPTIONS = [
  { value: "5000", label: "5 seconds" },
  { value: "10000", label: "10 seconds" },
  { value: "30000", label: "30 seconds" },
];

const getIntervalLabel = (seconds: number) => {
  const m = seconds / 60;
  return `${m} minute${m === 1 ? "" : "s"}`;
};

function IntervalSlider({
  value,
  onChange,
}: {
  value: AllowedInterval;
  onChange: (v: AllowedInterval) => void;
}) {
  const index = Math.max(
    0,
    CREATE_MONITOR_INTERVALS.findIndex((v) => v === value),
  );
  const pct = `${(index / (CREATE_MONITOR_INTERVALS.length - 1)) * 100}%`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#131313]">
      <p className="text-sm font-medium text-slate-700 dark:text-gray-300">Check interval</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
        Check every{" "}
        <span className="font-semibold text-slate-950 dark:text-white">
          {getIntervalLabel(value)}
        </span>
        .
      </p>
      <div className="relative mt-8 h-10">
        <div className="absolute left-0 right-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-slate-200 dark:bg-white/10" />
        <div
          className="absolute left-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-(--accent)"
          style={{ width: pct }}
        />
        <span
          className="absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-(--accent) shadow-lg dark:border-[#131313]"
          style={{ left: pct }}
        />
        <input
          type="range"
          min="0"
          max={CREATE_MONITOR_INTERVALS.length - 1}
          step="1"
          value={index}
          onChange={(e) => {
            const next = CREATE_MONITOR_INTERVALS[Number(e.target.value)] ?? 300;
            onChange(next);
          }}
          className="absolute inset-0 h-10 w-full cursor-pointer opacity-0"
          aria-label="Check interval"
        />
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2 text-center text-xs font-medium text-slate-400 dark:text-gray-500">
        {CREATE_MONITOR_INTERVALS.map((v) => (
          <span key={v}>{v < 3600 ? `${v / 60}m` : "60m"}</span>
        ))}
      </div>
    </div>
  );
}

function DailyScheduleInfo() {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#131313]">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-soft) text-(--accent)">
        <Calendar size={20} />
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-950 dark:text-white">Daily checks</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
          Certificate and domain expiry checks run on a fixed daily schedule — frequent polling
          would create unnecessary load without adding useful signal.
        </p>
      </div>
    </div>
  );
}

type Props = {
  data: WizardData;
  errors: TargetFieldErrors;
  onChange: (updates: Partial<WizardData>) => void;
};

export default function StepTarget({ data, errors, onChange }: Props) {
  const { monitorType } = data;

  return (
    <div className="flex flex-col gap-5">
      {monitorType === "HTTP" ? (
        <>
          <div>
            <FloatingLabelInput
              type="url"
              label="URL to monitor"
              value={data.url}
              onChange={(e) => onChange({ url: e.target.value })}
              error={Boolean(errors.url)}
              required
            />
            {errors.url ? (
              <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{errors.url}</p>
            ) : null}
          </div>
          {/* TODO: HTTP method (GET / POST / HEAD) — not yet in backend */}
          {/* TODO: Expected status code (e.g. 200) — not yet in backend */}
          {/* TODO: Keyword to find in response body — not yet in backend */}
          <IntervalSlider
            value={data.interval}
            onChange={(v) => onChange({ interval: v })}
          />
        </>
      ) : null}

      {monitorType === "TCP" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FloatingLabelInput
                type="text"
                label="Host"
                value={data.host}
                onChange={(e) => onChange({ host: e.target.value })}
                error={Boolean(errors.host)}
                required
              />
              {errors.host ? (
                <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{errors.host}</p>
              ) : null}
            </div>
            <div>
              <FloatingLabelInput
                type="number"
                label="Port"
                value={data.port}
                onChange={(e) => onChange({ port: e.target.value })}
                error={Boolean(errors.port)}
                min="1"
                max="65535"
                required
              />
              {errors.port ? (
                <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{errors.port}</p>
              ) : null}
            </div>
          </div>
          <label className="flex flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
            <span className="font-medium">Connection timeout</span>
            <select
              value={data.timeout}
              onChange={(e) => onChange({ timeout: e.target.value })}
              className="ui-input min-h-11 rounded-xl px-4 text-sm text-slate-900 outline-none dark:text-white"
            >
              {TCP_TIMEOUT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          {/* TODO: Alert after N consecutive failures (failureThreshold) — not yet in backend */}
          <IntervalSlider
            value={data.interval}
            onChange={(v) => onChange({ interval: v })}
          />
        </>
      ) : null}

      {monitorType === "SSL" ? (
        <>
          <div>
            <FloatingLabelInput
              type="text"
              label="Domain (e.g. example.com)"
              value={data.domain}
              onChange={(e) => onChange({ domain: e.target.value })}
              error={Boolean(errors.domain)}
              required
            />
            {errors.domain ? (
              <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{errors.domain}</p>
            ) : null}
          </div>
          <DailyScheduleInfo />
        </>
      ) : null}

      {monitorType === "DOMAIN_EXPIRY" ? (
        <>
          <div>
            <FloatingLabelInput
              type="text"
              label="Domain (e.g. example.com)"
              value={data.domain}
              onChange={(e) => onChange({ domain: e.target.value })}
              error={Boolean(errors.domain)}
              required
            />
            {errors.domain ? (
              <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{errors.domain}</p>
            ) : null}
          </div>
          <label className="flex flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
            <span className="font-medium">Alert before expiry</span>
            <select
              value={data.alertBeforeDays}
              onChange={(e) =>
                onChange({
                  alertBeforeDays: Number(e.target.value) as DomainAlertBeforeDays,
                })
              }
              className="ui-input min-h-11 rounded-xl px-4 text-sm text-slate-900 outline-none dark:text-white"
            >
              {DOMAIN_ALERT_BEFORE_DAYS.map((days) => (
                <option key={days} value={days}>
                  {days} {days === 1 ? "day" : "days"} before expiry
                </option>
              ))}
            </select>
          </label>
          <DailyScheduleInfo />
        </>
      ) : null}
    </div>
  );
}
