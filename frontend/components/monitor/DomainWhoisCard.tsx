"use client";

import type { MonitorDetail } from "@/lib/api";

type Props = { monitor: MonitorDetail };

const getExpiryClass = (days: number | null | undefined) => {
  if (days === null || days === undefined) return "text-slate-700 dark:text-gray-200";
  if (days > 60) return "text-emerald-600 dark:text-emerald-300";
  if (days > 14) return "text-amber-600 dark:text-amber-300";
  return "text-rose-600 dark:text-rose-300";
};

const formatDate = (value: string | null | undefined) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

export default function DomainWhoisCard({ monitor }: Props) {
  const nameServers = monitor.whoisNameServers?.length
    ? monitor.whoisNameServers.join(", ")
    : "—";

  const rows: { label: string; value: string; valueClass?: string }[] = [
    { label: "Domain", value: monitor.domainName ?? "—" },
    { label: "Registrar", value: monitor.whoisRegistrar ?? "—" },
    { label: "Registered on", value: formatDate(monitor.whoisCreatedDate) },
    {
      label: "Expires on",
      value: formatDate(monitor.expirationDate),
      valueClass: getExpiryClass(monitor.daysRemaining),
    },
    { label: "Updated on", value: formatDate(monitor.whoisUpdatedDate) },
    { label: "Name servers", value: nameServers },
    { label: "Registrant", value: monitor.whoisRegistrant ?? "—" },
    // TODO: auto-renew flag is not available in WHOIS data
    { label: "Auto-renew", value: "—" },
  ];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        WHOIS details
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
        {rows.map(({ label, value, valueClass }) => (
          <div key={label}>
            <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
              {label}
            </dt>
            <dd
              className={`mt-1 break-all text-sm font-medium ${valueClass ?? "text-slate-700 dark:text-gray-200"}`}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
