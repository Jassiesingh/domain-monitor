"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchMonitorLogs, type MonitorLogEntry } from "@/lib/api";
import ResponseTimeChart, {
  type ResponseTimeChartPoint,
} from "@/components/ResponseTimeChart";

const RANGE_OPTIONS = [
  { key: "24h", label: "24h" },
  { key: "7d", label: "7d" },
  { key: "30d", label: "30d" },
  { key: "1y", label: "1y" },
  { key: "custom", label: "Custom" },
] as const;

type ChartRangeKey = (typeof RANGE_OPTIONS)[number]["key"];

type MonitorResponseTimeSectionProps = {
  monitorId: string;
  refreshToken?: number;
};

type ChartGranularity = "hour" | "day" | "month";

const toDateInputValue = (date: Date) => date.toISOString().slice(0, 10);

const getPresetRange = (range: Exclude<ChartRangeKey, "custom">) => {
  const now = new Date();
  const from = new Date(now);

  if (range === "24h") {
    from.setHours(now.getHours() - 24);
  }

  if (range === "7d") {
    from.setDate(now.getDate() - 7);
  }

  if (range === "30d") {
    from.setDate(now.getDate() - 30);
  }

  if (range === "1y") {
    from.setFullYear(now.getFullYear() - 1);
  }

  return {
    from,
    to: now,
  };
};

const getCustomRange = (fromValue: string, toValue: string) => {
  if (!fromValue || !toValue) {
    return null;
  }

  const from = new Date(`${fromValue}T00:00:00`);
  const to = new Date(`${toValue}T23:59:59.999`);

  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    return null;
  }

  return { from, to };
};

const formatRangeTimestamp = (value: string | null | undefined) => {
  if (!value) {
    return null;
  }

  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getChartGranularity = (
  range: ChartRangeKey,
  resolvedRange: { from: Date; to: Date } | null,
): ChartGranularity => {
  if (range === "24h") {
    return "hour";
  }

  if (range === "7d" || range === "30d") {
    return "day";
  }

  if (range === "1y") {
    return "month";
  }

  if (!resolvedRange) {
    return "day";
  }

  const durationMs = resolvedRange.to.getTime() - resolvedRange.from.getTime();
  const durationDays = durationMs / (24 * 60 * 60 * 1000);

  if (durationDays <= 2) {
    return "hour";
  }

  if (durationDays <= 90) {
    return "day";
  }

  return "month";
};

const getBucketKey = (date: Date, granularity: ChartGranularity) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");

  if (granularity === "hour") {
    return `${year}-${month}-${day}-${hour}`;
  }

  if (granularity === "day") {
    return `${year}-${month}-${day}`;
  }

  return `${year}-${month}`;
};

const getBucketStart = (date: Date, granularity: ChartGranularity) => {
  const bucketDate = new Date(date);

  if (granularity === "hour") {
    bucketDate.setMinutes(0, 0, 0);
    return bucketDate;
  }

  if (granularity === "day") {
    bucketDate.setHours(0, 0, 0, 0);
    return bucketDate;
  }

  bucketDate.setDate(1);
  bucketDate.setHours(0, 0, 0, 0);
  return bucketDate;
};

const formatBucketLabel = (date: Date, granularity: ChartGranularity) => {
  if (granularity === "hour") {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (granularity === "day") {
    return date.toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });
  }

  return date.toLocaleDateString([], {
    month: "short",
  });
};

const formatBucketFullLabel = (date: Date, granularity: ChartGranularity) => {
  if (granularity === "hour") {
    const bucketEnd = new Date(date);
    bucketEnd.setHours(bucketEnd.getHours() + 1);

    return `${date.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}, ${date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })} - ${bucketEnd.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  }

  if (granularity === "day") {
    return date.toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  return date.toLocaleDateString([], {
    month: "long",
    year: "numeric",
  });
};

function MonitorResponseTimeSection({
  monitorId,
  refreshToken = 0,
}: MonitorResponseTimeSectionProps) {
  const [chartLogs, setChartLogs] = useState<MonitorLogEntry[]>([]);
  const [selectedRange, setSelectedRange] = useState<ChartRangeKey>("7d");
  const [customFrom, setCustomFrom] = useState(() =>
    toDateInputValue(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
  );
  const [customTo, setCustomTo] = useState(() => toDateInputValue(new Date()));
  const [isChartLoading, setIsChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);
  const latestChartRequestId = useRef(0);
  const lastRefreshToken = useRef(refreshToken);
  const resolvedRange = useMemo(
    () =>
      selectedRange === "custom"
        ? getCustomRange(customFrom, customTo)
        : getPresetRange(selectedRange),
    [customFrom, customTo, selectedRange],
  );

  const loadChartLogs = useCallback(
    async (options?: { silent?: boolean }) => {
      const isSilent = options?.silent ?? false;

      if (selectedRange === "custom" && (!customFrom || !customTo)) {
        setChartError(null);
        return;
      }

      if (!resolvedRange) {
        setChartError("Choose a valid custom date range.");
        return;
      }

      const requestId = latestChartRequestId.current + 1;
      latestChartRequestId.current = requestId;

      try {
        if (!isSilent) {
          setIsChartLoading(true);
        }

        setChartError(null);

        const rangedLogs = await fetchMonitorLogs(monitorId, {
          from: resolvedRange.from.toISOString(),
          to: resolvedRange.to.toISOString(),
        });

        if (latestChartRequestId.current !== requestId) {
          return;
        }

        setChartLogs(rangedLogs);
      } catch (loadError) {
        if (latestChartRequestId.current !== requestId) {
          return;
        }

        setChartError(
          loadError instanceof Error ? loadError.message : "Failed to load chart data.",
        );
      } finally {
        if (!isSilent && latestChartRequestId.current === requestId) {
          setIsChartLoading(false);
        }
      }
    },
    [customFrom, customTo, monitorId, resolvedRange, selectedRange],
  );

  const visibleChartLogs = useMemo(() => {
    if (!resolvedRange) {
      return chartLogs;
    }

    const fromTime = resolvedRange.from.getTime();
    const toTime = resolvedRange.to.getTime();

    return chartLogs.filter((log) => {
      const logTime = new Date(log.createdAt).getTime();
      return logTime >= fromTime && logTime <= toTime;
    });
  }, [chartLogs, resolvedRange]);

  const successfulLogCount = useMemo(
    () =>
      visibleChartLogs.filter(
        (log) => log.status === "HEALTHY" || log.status === "RECOVERED",
      ).length,
    [visibleChartLogs],
  );
  const chartGranularity = useMemo(
    () => getChartGranularity(selectedRange, resolvedRange),
    [resolvedRange, selectedRange],
  );
  const chartData = useMemo<ResponseTimeChartPoint[]>(() => {
    const successfulLogs = visibleChartLogs
      .filter((log) => log.status === "HEALTHY" || log.status === "RECOVERED")
      .slice()
      .sort(
        (left, right) =>
          new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
      );

    const buckets = new Map<
      string,
      { count: number; start: Date; total: number }
    >();

    for (const log of successfulLogs) {
      const date = new Date(log.createdAt);
      const bucketKey = getBucketKey(date, chartGranularity);
      const existingBucket = buckets.get(bucketKey);

      if (existingBucket) {
        existingBucket.count += 1;
        existingBucket.total += log.responseTime;
        continue;
      }

      buckets.set(bucketKey, {
        count: 1,
        start: getBucketStart(date, chartGranularity),
        total: log.responseTime,
      });
    }

    return Array.from(buckets.values())
      .sort((left, right) => left.start.getTime() - right.start.getTime())
      .map((bucket) => ({
        label: formatBucketLabel(bucket.start, chartGranularity),
        fullLabel: formatBucketFullLabel(bucket.start, chartGranularity),
        value: Math.round(bucket.total / bucket.count),
      }));
  }, [chartGranularity, visibleChartLogs]);
  const oldestVisibleLog = visibleChartLogs[visibleChartLogs.length - 1]?.createdAt;
  const newestVisibleLog = visibleChartLogs[0]?.createdAt;

  // Find the bucket whose average is the highest AND at least 1.4× the series mean.
  // That bucket label is used to draw the spike annotation on the chart.
  const spikeBucketLabel = useMemo<string | null>(() => {
    if (chartData.length < 3) return null;
    const mean = chartData.reduce((s, p) => s + p.value, 0) / chartData.length;
    const peak = chartData.reduce(
      (max, p) => (p.value > max.value ? p : max),
      chartData[0],
    );
    return peak.value >= mean * 1.4 ? peak.label : null;
  }, [chartData]);

  useEffect(() => {
    void loadChartLogs();
  }, [loadChartLogs]);

  useEffect(() => {
    if (lastRefreshToken.current === refreshToken) {
      return;
    }

    lastRefreshToken.current = refreshToken;
    void loadChartLogs({ silent: true });
  }, [loadChartLogs, refreshToken]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
      <div className="mb-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Response Time (ms)</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
              Successful checks only, filtered by the selected time range.
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:items-end">
            <div className="inline-flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1 dark:bg-[#131313]">
              {RANGE_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setSelectedRange(option.key)}
                  className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                    selectedRange === option.key
                      ? "bg-white text-slate-950 shadow-sm dark:bg-[#1b1b1b] dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-gray-300 dark:hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {selectedRange === "custom" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
                  <span className="font-medium">From</span>
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(event) => setCustomFrom(event.target.value)}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-slate-500 dark:border-gray-700 dark:bg-[#131313] dark:text-white dark:focus:border-gray-500"
                  />
                </label>

                <label className="flex flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
                  <span className="font-medium">To</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(event) => setCustomTo(event.target.value)}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-slate-500 dark:border-gray-700 dark:bg-[#131313] dark:text-white dark:focus:border-gray-500"
                  />
                </label>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {chartError ? (
        <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {chartError}
        </p>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-gray-400">
        <span>
          Showing {successfulLogCount} successful check{successfulLogCount === 1 ? "" : "s"} for{" "}
          {selectedRange === "custom" ? "the selected custom range" : `the last ${selectedRange}`}.
        </span>
        {oldestVisibleLog && newestVisibleLog ? (
          <span>
            {formatRangeTimestamp(oldestVisibleLog)} to {formatRangeTimestamp(newestVisibleLog)}
          </span>
        ) : null}
      </div>

      <ResponseTimeChart
        data={chartData}
        isLoading={isChartLoading}
        peakLabel={spikeBucketLabel}
      />
    </section>
  );
}

export default memo(MonitorResponseTimeSection);
