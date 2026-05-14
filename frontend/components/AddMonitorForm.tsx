"use client";

import { FormEvent, useState } from "react";
import { FloatingLabelInput } from "@/components/ui/floating-label-input";
import {
  ALLOWED_INTERVALS,
  DOMAIN_ALERT_BEFORE_DAYS,
  MONITOR_TYPES,
  createMonitor,
  formatIntervalLabel,
  formatMonitorTypeLabel,
  type AllowedInterval,
  type DomainAlertBeforeDays,
  type MonitorType,
} from "@/lib/api";

type AddMonitorFormProps = {
  onAdded: () => Promise<void> | void;
};

export default function AddMonitorForm({ onAdded }: AddMonitorFormProps) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [domainName, setDomainName] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("22");
  const [timeout, setTimeoutValue] = useState("5000");
  const [monitorType, setMonitorType] = useState<MonitorType>("HTTP");
  const [interval, setInterval] = useState<AllowedInterval>(60);
  const [alertBeforeDays, setAlertBeforeDays] = useState<DomainAlertBeforeDays>(30);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const isDomainMonitor = monitorType === "DOMAIN_EXPIRY";
  const isTcpMonitor = monitorType === "TCP";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    const trimmedDomainName = domainName.trim().toLowerCase();
    const trimmedHost = host.trim().toLowerCase();
    const normalizedPort = Number(port);
    const normalizedTimeout = Number(timeout);

    if (!isDomainMonitor && !trimmedName) {
      setError("Please enter a monitor name.");
      return;
    }

    if (isDomainMonitor) {
      if (!trimmedDomainName) {
        setError("Please enter a domain name.");
        return;
      }

      if (
        trimmedDomainName.includes("://") ||
        trimmedDomainName.includes("/") ||
        trimmedDomainName.includes("?") ||
        trimmedDomainName.includes("#") ||
        trimmedDomainName.includes(":") ||
        !/^(?=.{1,253}$)(?!-)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
          trimmedDomainName,
        )
      ) {
        setError("Enter a valid domain only, like example.com.");
        return;
      }
    } else if (isTcpMonitor) {
      if (!trimmedHost) {
        setError("Please enter a host.");
        return;
      }

      if (
        trimmedHost.includes("://") ||
        trimmedHost.includes("/") ||
        trimmedHost.includes("?") ||
        trimmedHost.includes("#") ||
        /\s/.test(trimmedHost)
      ) {
        setError("Enter a valid host, like example.com.");
        return;
      }

      if (!Number.isInteger(normalizedPort) || normalizedPort < 1 || normalizedPort > 65535) {
        setError("Port must be between 1 and 65535.");
        return;
      }

      if (!Number.isInteger(normalizedTimeout) || normalizedTimeout <= 0) {
        setError("Timeout must be a positive number of milliseconds.");
        return;
      }
    } else if (!trimmedUrl) {
      setError("Please enter a URL.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      setMessage(null);
      await createMonitor({
        alertBeforeDays: isDomainMonitor ? alertBeforeDays : undefined,
        domainName: isDomainMonitor ? trimmedDomainName : undefined,
        host: isTcpMonitor ? trimmedHost : undefined,
        interval: isDomainMonitor || monitorType === "SSL" ? undefined : interval,
        monitorType,
        name: isDomainMonitor ? trimmedDomainName : trimmedName,
        port: isTcpMonitor ? normalizedPort : undefined,
        timeout: isTcpMonitor ? normalizedTimeout : undefined,
        url: isDomainMonitor || isTcpMonitor ? undefined : trimmedUrl,
      });
      setName("");
      setUrl("");
      setDomainName("");
      setHost("");
      setPort("22");
      setTimeoutValue("5000");
      setMonitorType("HTTP");
      setInterval(60);
      setAlertBeforeDays(30);
      setMessage("Monitor added successfully.");
      await onAdded();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Failed to add monitor.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
      {!isDomainMonitor ? (
        <FloatingLabelInput
          type="text"
          label="Monitor name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          containerClassName="md:col-span-2"
        />
      ) : null}

      {isDomainMonitor ? (
        <FloatingLabelInput
          type="text"
          label="Domain name"
          value={domainName}
          onChange={(event) => setDomainName(event.target.value)}
          containerClassName="md:col-span-2"
        />
      ) : isTcpMonitor ? (
        <>
          <FloatingLabelInput
            type="text"
            label="Host"
            value={host}
            onChange={(event) => setHost(event.target.value)}
          />
          <FloatingLabelInput
            type="number"
            label="Port"
            value={port}
            onChange={(event) => setPort(event.target.value)}
            min="1"
            max="65535"
          />
        </>
      ) : (
        <FloatingLabelInput
          type="url"
          label="Monitor URL"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          containerClassName="md:col-span-2"
        />
      )}

      <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
        <span className="font-medium">Type</span>
        <select
          value={monitorType}
          onChange={(event) => setMonitorType(event.target.value as MonitorType)}
          className="ui-input min-h-12 rounded-2xl px-4 text-sm text-slate-900 outline-none dark:text-white"
        >
          {MONITOR_TYPES.map((value) => (
            <option key={value} value={value}>
              {value === "HTTP"
                ? "HTTP Uptime"
                : value === "SSL"
                  ? "SSL Certificate"
                  : value === "TCP"
                    ? "TCP Monitor"
                    : "Domain Expiry Monitor"}
            </option>
          ))}
        </select>
      </label>

      {isDomainMonitor ? (
        <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
          <span className="font-medium">Alert Before Days</span>
          <select
            value={alertBeforeDays}
            onChange={(event) =>
              setAlertBeforeDays(Number(event.target.value) as DomainAlertBeforeDays)
            }
            className="ui-input min-h-12 rounded-2xl px-4 text-sm text-slate-900 outline-none dark:text-white"
          >
            {DOMAIN_ALERT_BEFORE_DAYS.map((value) => (
              <option key={value} value={value}>
                {value} days
              </option>
            ))}
          </select>
        </label>
      ) : monitorType === "HTTP" || isTcpMonitor ? (
        <>
          <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
            <span className="font-medium">Check Interval</span>
            <select
              value={interval}
              onChange={(event) => setInterval(Number(event.target.value) as AllowedInterval)}
              className="ui-input min-h-12 rounded-2xl px-4 text-sm text-slate-900 outline-none dark:text-white"
            >
              {ALLOWED_INTERVALS.map((value) => (
                <option key={value} value={value}>
                  {formatIntervalLabel(value)}
                </option>
              ))}
            </select>
          </label>

          {isTcpMonitor ? (
            <FloatingLabelInput
              type="number"
              label="Timeout (ms)"
              value={timeout}
              onChange={(event) => setTimeoutValue(event.target.value)}
              min="1"
            />
          ) : null}
        </>
      ) : (
        <div className="ui-soft-panel flex min-h-12 items-center rounded-2xl px-4 py-3 text-sm text-slate-600 dark:text-gray-300">
          {formatMonitorTypeLabel(monitorType)}s are checked once per day.
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="ui-button-primary min-h-12 rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 md:col-span-2"
      >
        {isSubmitting ? "Adding..." : "Add Monitor"}
      </button>

      {error ? (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 md:col-span-2">
          {error}
        </p>
      ) : null}

      {message ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 md:col-span-2">
          {message}
        </p>
      ) : null}
    </form>
  );
}
