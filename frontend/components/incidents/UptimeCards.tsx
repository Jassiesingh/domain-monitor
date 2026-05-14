import type { FullIncident } from "@/lib/api";
import { calcUptime } from "./incidentUtils";

type Props = {
  incidents: FullIncident[];
};

export default function UptimeCards({ incidents }: Props) {
  const uptime24h = calcUptime(incidents, 24 * 60);
  const uptime7d = calcUptime(incidents, 7 * 24 * 60);
  const uptime30d = calcUptime(incidents, 30 * 24 * 60);

  const cards = [
    { label: "24h uptime", value: uptime24h },
    { label: "7d uptime", value: uptime7d },
    { label: "30d uptime", value: uptime30d },
  ];

  const colorClass = (pct: number) => {
    if (pct >= 99) return "text-emerald-600 dark:text-emerald-400";
    if (pct >= 95) return "text-amber-600 dark:text-amber-400";
    return "text-rose-600 dark:text-rose-400";
  };

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map(({ label, value }) => (
        <div key={label} className="rounded-xl bg-slate-50 p-4 dark:bg-[#131313]">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
            {label}
          </p>
          <p className={`mt-3 text-2xl font-semibold ${colorClass(value)}`}>
            {value.toFixed(2)}%
          </p>
        </div>
      ))}
    </div>
  );
}
