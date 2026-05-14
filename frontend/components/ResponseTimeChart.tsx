"use client";

import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type ResponseTimeChartPoint = {
  fullLabel: string;
  label: string;
  value: number;
};

type ResponseTimeChartProps = {
  data: ResponseTimeChartPoint[];
  isLoading?: boolean;
  peakLabel?: string | null;
};

type TooltipPayloadItem = {
  payload?: ResponseTimeChartPoint;
};

function SpikeLabel({
  viewBox,
}: {
  viewBox?: { x?: number; y?: number; height?: number };
}) {
  const x = viewBox?.x ?? 0;
  const y = viewBox?.y ?? 0;
  return (
    <g>
      <rect
        x={x + 4}
        y={y + 2}
        width={38}
        height={16}
        rx={4}
        fill="rgba(245,158,11,0.15)"
        stroke="rgba(245,158,11,0.45)"
        strokeWidth={1}
      />
      <text
        x={x + 23}
        y={y + 13}
        textAnchor="middle"
        fill="#f59e0b"
        fontSize={9}
        fontWeight={700}
        fontFamily="inherit"
        letterSpacing="0.08em"
      >
        SPIKE
      </text>
    </g>
  );
}

export default function ResponseTimeChart({
  data,
  isLoading = false,
  peakLabel = null,
}: ResponseTimeChartProps) {
  if (data.length === 0) {
    return (
      <div className="relative rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 transition-opacity duration-200 dark:border-gray-700 dark:text-gray-400">
        {isLoading ? "Updating chart..." : "No successful response-time data yet."}
      </div>
    );
  }

  return (
    <div className="relative h-72 w-full overflow-hidden rounded-xl">
      {isLoading ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-start justify-between bg-white/10 px-4 py-4 backdrop-blur-[1px] transition-opacity duration-200 dark:bg-black/10">
          <div className="rounded-full border border-white/60 bg-white/88 px-3 py-1 text-xs font-medium text-slate-500 shadow-sm dark:border-white/10 dark:bg-[#131313]/88 dark:text-gray-300">
            Updating chart...
          </div>
          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200/80 dark:bg-gray-700/70">
            <div className="chart-loading-bar h-full w-1/2 rounded-full bg-teal-600 dark:bg-emerald-400" />
          </div>
        </div>
      ) : null}
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
            minTickGap={24}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
            width={48}
            tickFormatter={(value: number) => `${value}ms`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--surface)",
              borderRadius: 12,
              borderColor: "var(--tooltip-border)",
              color: "var(--foreground)",
              boxShadow: "var(--tooltip-shadow)",
            }}
            formatter={(value: number) => [`${value} ms`, "Response time"]}
            labelFormatter={(
              _label: string,
              payload: TooltipPayloadItem[] | undefined,
            ) => payload?.[0]?.payload?.fullLabel ?? ""}
          />
          {peakLabel ? (
            <ReferenceLine
              x={peakLabel}
              stroke="rgba(245,158,11,0.5)"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              label={<SpikeLabel />}
            />
          ) : null}
          <Line
            type="monotone"
            dataKey="value"
            stroke="var(--chart-line)"
            strokeWidth={2}
            dot={false}
            isAnimationActive
            animationDuration={260}
            animationEasing="ease-out"
            activeDot={{ r: 4, fill: "var(--chart-line)" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
