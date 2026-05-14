"use client";

type Props = { sans: string[] | null | undefined };

export default function SslSansCard({ sans }: Props) {
  if (!sans || sans.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#131313]">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
        Subject alternative names
        <span className="ml-2 text-xs font-normal normal-case text-slate-400 dark:text-gray-500">
          {sans.length} domain{sans.length === 1 ? "" : "s"}
        </span>
      </h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {sans.map((san) => (
          <span
            key={san}
            className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-white/8 dark:bg-white/5 dark:text-gray-300"
          >
            {san}
          </span>
        ))}
      </div>
    </div>
  );
}
