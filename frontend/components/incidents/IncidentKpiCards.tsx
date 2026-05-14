import type { FullIncident } from "@/lib/api";
import { formatDurationSec } from "./incidentUtils";

type Props = {
  incidents: FullIncident[];
};

export default function IncidentKpiCards({ incidents }: Props) {
  const activeNow = incidents.filter((i) => i.isActive).length;
  const totalDowntimeSec = incidents.reduce((sum, i) => {
    if (i.isActive) {
      return sum + Math.floor((Date.now() - new Date(i.startedAt).getTime()) / 1000);
    }
    return sum + (i.durationSec ?? 0);
  }, 0);
  const longestSec = incidents.reduce(
    (max, i) => Math.max(max, i.durationSec ?? 0),
    0,
  );

  const cards = [
    {
      label: "Total incidents",
      value: String(incidents.length),
      large: true,
    },
    {
      label: "Active right now",
      value: String(activeNow),
      accent: activeNow > 0,
      large: true,
    },
    {
      label: "Total downtime",
      value: incidents.length === 0 ? "—" : formatDurationSec(totalDowntimeSec),
      large: false,
    },
    {
      label: "Longest incident",
      value: incidents.length === 0 ? "—" : formatDurationSec(longestSec),
      large: false,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(({ label, value, large, accent }) => (
        <div
          key={label}
          className="rounded-xl bg-slate-50 p-4 dark:bg-[#131313]"
        >
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
            {label}
          </p>
          <p
            className={`mt-3 font-semibold text-slate-950 dark:text-white ${
              large ? "text-3xl" : "text-xl"
            } ${accent ? "text-rose-600 dark:text-rose-400" : ""}`}
          >
            {value}
          </p>
        </div>
      ))}
    </div>
  );
}
