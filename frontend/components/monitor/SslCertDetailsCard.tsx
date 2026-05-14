"use client";

import type { MonitorDetail } from "@/lib/api";

type Props = { monitor: MonitorDetail };

export default function SslCertDetailsCard({ monitor }: Props) {
  const keyAlgo =
    monitor.sslKeyType && monitor.sslKeyBits
      ? `${monitor.sslKeyType} ${monitor.sslKeyBits}`
      : (monitor.sslKeyType ?? "—");

  const validFrom = monitor.sslValidFrom
    ? new Date(monitor.sslValidFrom).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

  const validTo = monitor.sslExpiry
    ? new Date(monitor.sslExpiry).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

  const rows: [string, string][] = [
    ["Issued to", monitor.sslSubject ?? "—"],
    ["Issued by", monitor.sslIssuer ?? "—"],
    ["Valid from", validFrom],
    ["Valid to", validTo],
    ["Key algorithm", keyAlgo],
    ["Serial number", monitor.sslSerialNumber?.toUpperCase() ?? "—"],
  ];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        Certificate details
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
              {label}
            </dt>
            <dd className="mt-1 break-all text-sm font-medium text-slate-700 dark:text-gray-200">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
