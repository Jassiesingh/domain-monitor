import type { UptimeBar } from "@/lib/api";

const BAR_COLOR: Record<string, string> = {
  up: "bg-emerald-500",
  degraded: "bg-amber-400",
  down: "bg-rose-500",
  "no-data": "bg-slate-200 dark:bg-white/10",
};

const BAR_LABEL: Record<string, string> = {
  up: "Operational",
  degraded: "Degraded",
  down: "Outage",
  "no-data": "No data",
};

type Props = { bars: UptimeBar[] };

export default function StatusUptimeBar({ bars }: Props) {
  return (
    <div className="flex h-7 items-end gap-px" aria-label="30-day uptime history">
      {bars.map((bar, i) => (
        <div
          key={i}
          title={`${bar.date} — ${BAR_LABEL[bar.status] ?? bar.status}`}
          className={`flex-1 rounded-[2px] ${BAR_COLOR[bar.status] ?? BAR_COLOR["no-data"]}`}
          style={{ height: "100%" }}
        />
      ))}
    </div>
  );
}
