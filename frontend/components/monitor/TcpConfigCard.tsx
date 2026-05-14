"use client";

import type { MonitorDetail } from "@/lib/api";

const KNOWN_SERVICES: Record<number, string> = {
  21: "FTP",
  22: "SSH",
  25: "SMTP",
  80: "HTTP",
  110: "POP3",
  143: "IMAP",
  443: "HTTPS",
  3306: "MySQL",
  5432: "PostgreSQL",
  6379: "Redis",
  27017: "MongoDB",
};

type Props = { monitor: MonitorDetail };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-slate-700 dark:text-gray-200">
        {children}
      </dd>
    </div>
  );
}

export default function TcpConfigCard({ monitor }: Props) {
  const serviceName = monitor.port ? KNOWN_SERVICES[monitor.port] : undefined;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        TCP configuration
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <Row label="Host">
          <span className="break-all">{monitor.host ?? "—"}</span>
        </Row>

        <Row label="Port">
          <span className="inline-flex items-center gap-2">
            {monitor.port ?? "—"}
            {serviceName ? (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/8 dark:bg-white/5 dark:text-gray-400">
                {serviceName}
              </span>
            ) : null}
          </span>
        </Row>

        <Row label="Timeout">
          {/* TODO: timeout not always returned by API for older monitors */}
          {monitor.timeout !== null && monitor.timeout !== undefined
            ? `${monitor.timeout} ms`
            : "—"}
        </Row>

        <Row label="Last response">
          {monitor.lastResponseTime !== null && monitor.lastResponseTime !== undefined
            ? `${monitor.lastResponseTime} ms`
            : "—"}
        </Row>
      </dl>
    </div>
  );
}
