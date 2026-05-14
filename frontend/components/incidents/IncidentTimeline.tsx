import type { FullIncident } from "@/lib/api";
import IncidentCard from "./IncidentCard";
import { getDateGroup } from "./incidentUtils";

const PAGE_SIZE = 20;

type Props = {
  incidents: FullIncident[];
  page: number;
  onPageChange: (page: number) => void;
  showMonitor?: boolean;
  linkable?: boolean;
  emptyMessage?: string;
};

export default function IncidentTimeline({
  incidents,
  page,
  onPageChange,
  showMonitor = false,
  linkable = false,
  emptyMessage = "No incidents found for the selected filters.",
}: Props) {
  const totalPages = Math.max(1, Math.ceil(incidents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = incidents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (incidents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500 dark:border-gray-700 dark:text-gray-400">
        {emptyMessage}
      </div>
    );
  }

  const groups: { label: string; items: { incident: FullIncident; globalIndex: number }[] }[] = [];
  for (const incident of slice) {
    const label = getDateGroup(incident.startedAt);
    const globalIndex = incidents.indexOf(incident) + 1;
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.items.push({ incident, globalIndex });
    } else {
      groups.push({ label, items: [{ incident, globalIndex }] });
    }
  }

  return (
    <div>
      <div className="space-y-8">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-gray-500">
              {group.label}
            </p>
            <div className="space-y-4">
              {group.items.map(({ incident, globalIndex }) => (
                <IncidentCard
                  key={incident.id}
                  incident={incident}
                  index={globalIndex}
                  showMonitor={showMonitor}
                  href={linkable ? `/incidents/${incident.id}` : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-white/8">
          <p className="text-sm text-slate-500 dark:text-gray-400">
            Page {safePage} of {totalPages} &middot; {incidents.length} incidents
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(safePage - 1)}
              disabled={safePage <= 1}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/8 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(safePage + 1)}
              disabled={safePage >= totalPages}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/8 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
