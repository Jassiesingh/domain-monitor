import { formatMonitorStatusLabel, type MonitorLogEntry } from "@/lib/api";

type LogsTableProps = {
  logs: MonitorLogEntry[];
};

const getStatusClasses = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED") {
    return "text-emerald-600 dark:text-emerald-300";
  }

  if (status === "WARNING" || status === "PENDING") {
    return "text-amber-600 dark:text-amber-300";
  }

  return "text-rose-600 dark:text-rose-300";
};

export default function LogsTable({ logs }: LogsTableProps) {
  if (logs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-gray-700 dark:text-gray-400">
        No logs found yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-gray-800">
      <div className="grid grid-cols-[120px_140px_1fr] gap-4 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:bg-[#131313] dark:text-gray-400">
        <span>Status</span>
        <span>Response time</span>
        <span>Timestamp</span>
      </div>

      <div className="divide-y divide-slate-200 bg-white dark:divide-gray-800 dark:bg-[#131313]">
        {logs.map((log, index) => (
          <div
            key={`${log.createdAt}-${index}`}
            className="grid grid-cols-[120px_140px_1fr] gap-4 px-4 py-3 text-sm text-slate-700 dark:text-gray-200"
          >
            <span className={`font-semibold ${getStatusClasses(log.status)}`}>
              {formatMonitorStatusLabel(log.status)}
            </span>
            <span>{log.responseTime} ms</span>
            <span>{new Date(log.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
