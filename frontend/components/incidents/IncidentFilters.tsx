import type { MonitorSummary } from "@/lib/api";

export type StatusFilter = "all" | "active" | "resolved";
export type DaysFilter = "7" | "30" | "90" | "all";

type Props = {
  monitors: MonitorSummary[];
  selectedMonitorId: string;
  status: StatusFilter;
  days: DaysFilter;
  onMonitorChange: (id: string) => void;
  onStatusChange: (s: StatusFilter) => void;
  onDaysChange: (d: DaysFilter) => void;
};

const selectClass =
  "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-none transition hover:border-slate-300 focus:outline-none dark:border-white/8 dark:bg-[#131313] dark:text-gray-200";

export default function IncidentFilters({
  monitors,
  selectedMonitorId,
  status,
  days,
  onMonitorChange,
  onStatusChange,
  onDaysChange,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={selectedMonitorId}
        onChange={(e) => onMonitorChange(e.target.value)}
        className={selectClass}
      >
        <option value="">All monitors</option>
        {monitors.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name?.trim() || m.url}
          </option>
        ))}
      </select>

      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value as StatusFilter)}
        className={selectClass}
      >
        <option value="all">All statuses</option>
        <option value="active">Active</option>
        <option value="resolved">Resolved</option>
      </select>

      <select
        value={days}
        onChange={(e) => onDaysChange(e.target.value as DaysFilter)}
        className={selectClass}
      >
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="all">All time</option>
      </select>
    </div>
  );
}
