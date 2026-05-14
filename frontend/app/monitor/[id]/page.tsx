"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import AppShell from "@/components/AppShell";
import LogsTable from "@/components/LogsTable";
import HttpMonitorIntro from "@/components/monitor/HttpMonitorIntro";
import SslMonitorIntro from "@/components/monitor/SslMonitorIntro";
import DomainMonitorIntro from "@/components/monitor/DomainMonitorIntro";
import TcpMonitorIntro from "@/components/monitor/TcpMonitorIntro";
import MonitorSettingsModal, {
  type MonitorSettingsFormState,
  type MonitorSettingsSection,
} from "@/components/monitor/MonitorSettingsModal";
import MonitorResponseTimeSection from "@/components/MonitorResponseTimeSection";
import {
  ApiError,
  DOMAIN_ALERT_BEFORE_DAYS,
  MANUAL_CHECK_COOLDOWN_SECONDS,
  clearStoredToken,
  deleteMonitor,
  fetchMonitorDetails,
  fetchMonitorLogs,
  formatIntervalLabel,
  formatMonitorStatusLabel,
  formatMonitorTypeLabel,
  getStoredToken,
  triggerManualCheck,
  updateMonitorSettings,
  type DomainAlertBeforeDays,
  type IncidentFailureReason,
  type MonitorDetail,
  type MonitorLogEntry,
  type MonitorSettingsUpdatePayload,
} from "@/lib/api";

const formatTimestamp = (value: string | null | undefined, fallback = "Not available") => {
  if (!value) {
    return fallback;
  }

  return new Date(value).toLocaleString();
};

const formatResponseTime = (value: number | null | undefined) => {
  if (value === null || value === undefined) {
    return "Not available";
  }

  return `${value} ms`;
};

const formatBytes = (value: number | null | undefined) => {
  if (value === null || value === undefined) {
    return "Not available";
  }

  if (value < 1024) {
    return `${value} B`;
  }

  const units = ["KB", "MB", "GB"] as const;
  let normalizedValue = value / 1024;
  let unitIndex = 0;

  while (normalizedValue >= 1024 && unitIndex < units.length - 1) {
    normalizedValue /= 1024;
    unitIndex += 1;
  }

  return `${normalizedValue >= 10 ? normalizedValue.toFixed(1) : normalizedValue.toFixed(2)} ${units[unitIndex]}`;
};

const formatStatusCode = (value: number | null | undefined) =>
  value === null || value === undefined ? "Not available" : String(value);

const formatRedirectCount = (value: number | null | undefined) => {
  if (value === null || value === undefined) {
    return "Not available";
  }

  return `${value} hop${value === 1 ? "" : "s"}`;
};

const formatDaysRemaining = (value: number | null | undefined) => {
  if (value === null || value === undefined) {
    return "Expiry unavailable";
  }

  return `${value} day${value === 1 ? "" : "s"} remaining`;
};

const getHttpStatusTextClass = (statusCode: number | null | undefined) => {
  if (statusCode === null || statusCode === undefined) {
    return "text-slate-700 dark:text-gray-200";
  }

  if (statusCode < 400) {
    return "text-emerald-700 dark:text-emerald-300";
  }

  if (statusCode < 500) {
    return "text-amber-700 dark:text-amber-300";
  }

  return "text-rose-700 dark:text-rose-300";
};

const getHttpCertificateStatus = (monitor: MonitorDetail) => {
  const certificateUrl = monitor.finalUrl ?? monitor.url ?? "";
  const isHttps = certificateUrl.toLowerCase().startsWith("https://");

  if (!isHttps) {
    return {
      className: "text-slate-700 dark:text-gray-200",
      label: "Not HTTPS",
    };
  }

  if (monitor.sslValid === false) {
    return {
      className: "text-rose-700 dark:text-rose-300",
      label: "Issue detected",
    };
  }

  if (typeof monitor.sslDaysRemaining === "number") {
    if (monitor.sslDaysRemaining < 1) {
      return {
        className: "text-rose-700 dark:text-rose-300",
        label: "Expired",
      };
    }

    if (monitor.sslDaysRemaining <= 30) {
      return {
        className: "text-amber-700 dark:text-amber-300",
        label: "Expiring soon",
      };
    }

    return {
      className: "text-emerald-700 dark:text-emerald-300",
      label: "Valid",
    };
  }

  if (monitor.sslValid === true) {
    return {
      className: "text-emerald-700 dark:text-emerald-300",
      label: "Valid",
    };
  }

  return {
    className: "text-slate-700 dark:text-gray-200",
    label: "Unavailable",
  };
};

const formatDuration = (durationMs: number | null | undefined) => {
  if (durationMs === null || durationMs === undefined) {
    return "Not available";
  }

  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];

  if (hours > 0) {
    parts.push(`${hours}h`);
  }

  if (minutes > 0) {
    parts.push(`${minutes}m`);
  }

  if (seconds > 0 || parts.length === 0) {
    parts.push(`${seconds}s`);
  }

  return parts.join(" ");
};

const formatTimeAgo = (value: string | null | undefined, fallback = "No incidents yet") => {
  if (!value) {
    return fallback;
  }

  const diffMs = Date.now() - new Date(value).getTime();

  if (diffMs < 60 * 1000) {
    return "Just now";
  }

  const diffMinutes = Math.floor(diffMs / (60 * 1000));

  if (diffMinutes < 60) {
    return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);

  if (diffHours < 24) {
    return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
  }

  const diffDays = Math.floor(diffHours / 24);

  if (diffDays < 30) {
    return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
  }

  const diffMonths = Math.floor(diffDays / 30);

  if (diffMonths < 12) {
    return `${diffMonths} month${diffMonths === 1 ? "" : "s"} ago`;
  }

  const diffYears = Math.floor(diffMonths / 12);
  return `${diffYears} year${diffYears === 1 ? "" : "s"} ago`;
};

const getRemainingManualCooldown = (lastManualCheckAt?: string | null) => {
  if (!lastManualCheckAt) {
    return 0;
  }

  const elapsedSeconds = Math.floor(
    (Date.now() - new Date(lastManualCheckAt).getTime()) / 1000,
  );

  return Math.max(0, MANUAL_CHECK_COOLDOWN_SECONDS - elapsedSeconds);
};

const DEFAULT_SETTINGS_FORM_STATE: MonitorSettingsFormState = {
  alertBeforeDays: DOMAIN_ALERT_BEFORE_DAYS[0],
  domainName: "",
  email: "",
  host: "",
  interval: 60,
  isPublic: false,
  name: "",
  port: "",
  timeout: "",
  url: "",
  webhookUrl: "",
};

const getSafeDomainAlertBeforeDays = (
  value: number | null | undefined,
): DomainAlertBeforeDays => {
  if (
    typeof value === "number" &&
    (DOMAIN_ALERT_BEFORE_DAYS as readonly number[]).includes(value)
  ) {
    return value as DomainAlertBeforeDays;
  }

  return DOMAIN_ALERT_BEFORE_DAYS[0];
};

const buildMonitorSettingsFormState = (
  monitor: MonitorDetail,
): MonitorSettingsFormState => ({
  alertBeforeDays: getSafeDomainAlertBeforeDays(monitor.alertBeforeDays),
  domainName: monitor.domainName ?? "",
  email: monitor.email ?? "",
  host: monitor.host ?? "",
  interval: monitor.interval,
  isPublic: monitor.isPublic ?? false,
  name: monitor.name ?? "",
  port: monitor.port === null || monitor.port === undefined ? "" : String(monitor.port),
  timeout:
    monitor.timeout === null || monitor.timeout === undefined
      ? ""
      : String(monitor.timeout),
  url: monitor.url ?? "",
  webhookUrl: monitor.webhookUrl ?? "",
});

const validateHttpUrlValue = (value: string, label: string) => {
  try {
    const parsedUrl = new URL(value);

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return `${label} must use http or https.`;
    }
  } catch {
    return `Enter a valid ${label.toLowerCase()}.`;
  }

  return null;
};

const validateOptionalEmail = (value: string) => {
  if (!value) {
    return null;
  }

  if (!value.includes("@")) {
    return "Enter a valid alert email.";
  }

  return null;
};

const getStatusClasses = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED") {
    return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  }

  if (status === "WARNING" || status === "PENDING") {
    return "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  }

  return "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
};

const getStatusTextClass = (status: string) => {
  if (status === "HEALTHY" || status === "RECOVERED") {
    return "text-emerald-700 dark:text-emerald-300";
  }

  if (status === "WARNING" || status === "PENDING") {
    return "text-amber-700 dark:text-amber-300";
  }

  return "text-rose-700 dark:text-rose-300";
};

const getIncidentStateBadgeClasses = (isActive: boolean) =>
  isActive
    ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
    : "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300";

const formatFailureReason = (
  failureReason: IncidentFailureReason | null | undefined,
  failureStatusCode?: number | null,
) => {
  if (failureReason === "HTTP_STATUS") {
    return failureStatusCode ? `HTTP ${failureStatusCode}` : "HTTP status code";
  }

  if (failureReason === "TIMEOUT") {
    return "Timeout";
  }

  if (failureReason === "DNS_FAILURE") {
    return "DNS failure";
  }

  if (failureReason === "SSL_ISSUE") {
    return "SSL issue";
  }

  if (failureReason === "CONNECTION_FAILED") {
    return "Connection failed";
  }

  if (failureReason === "INVALID_HOST") {
    return "Invalid host";
  }

  if (failureReason === "INVALID_REDIRECT") {
    return "Invalid redirect";
  }

  if (failureReason === "TOO_MANY_REDIRECTS") {
    return "Too many redirects";
  }

  return "Not available";
};

export default function MonitorDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const monitorId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [monitor, setMonitor] = useState<MonitorDetail | null>(null);
  const [logs, setLogs] = useState<MonitorLogEntry[]>([]);
  const [settingsForm, setSettingsForm] =
    useState<MonitorSettingsFormState>(DEFAULT_SETTINGS_FORM_STATE);
  const [settingsSection, setSettingsSection] =
    useState<MonitorSettingsSection>("details");
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [isSavingNotifications, setIsSavingNotifications] = useState(false);
  const [isCheckingNow, setIsCheckingNow] = useState(false);
  const [manualCooldownSeconds, setManualCooldownSeconds] = useState(0);
  const [isTogglingPause, setIsTogglingPause] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [chartRefreshToken, setChartRefreshToken] = useState(0);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number | null>(null);
  const [secondsSinceRefresh, setSecondsSinceRefresh] = useState(0);

  const isSslMonitor = monitor?.monitorType === "SSL";
  const isDomainMonitor = monitor?.monitorType === "DOMAIN_EXPIRY";
  const isTcpMonitor = monitor?.monitorType === "TCP";
  const isHttpMonitor = monitor?.monitorType === "HTTP";
  const httpCertificateStatus = monitor ? getHttpCertificateStatus(monitor) : null;
  const statusLabel = monitor
    ? formatMonitorStatusLabel(monitor.currentStatus, monitor.monitorType)
    : "";
  const monitorResource = isDomainMonitor
    ? monitor?.domainName
    : isTcpMonitor && monitor?.host && monitor?.port
      ? `${monitor.host}:${monitor.port}`
      : monitor?.url;
  const timelineLogs = useMemo(() => [...logs].reverse().slice(-20), [logs]);
  const redirectChain = monitor?.redirectChain ?? [];
  const recentIncidents = monitor?.recentIncidents ?? [];
  const incidentSummary = monitor?.incidentSummary ?? {
    longestIncidentMs: 0,
    totalDowntimeMs: 0,
    totalIncidents: 0,
  };
  const lastDowntime = monitor?.lastDowntime ?? null;

  // SSL and Domain Expiry checks run once daily — poll slowly.
  // HTTP and TCP checks run on a user-defined interval — poll every 60s.
  const pollIntervalMs = useMemo(
    () =>
      monitor?.monitorType === "SSL" || monitor?.monitorType === "DOMAIN_EXPIRY"
        ? 30 * 60 * 1000
        : 60 * 1000,
    [monitor?.monitorType],
  );

  const loadMonitor = useCallback(
    async (options?: { silent?: boolean }) => {
      const isSilent = options?.silent ?? false;

      try {
        if (!isSilent) {
          setIsLoading(true);
        }

        setError(null);

        const [detailData, logsData] = await Promise.all([
          fetchMonitorDetails(monitorId),
          fetchMonitorLogs(monitorId),
        ]);

        setMonitor(detailData);
        setManualCooldownSeconds(getRemainingManualCooldown(detailData.lastManualCheckAt));
        setLogs(logsData.slice(0, 50));
        setLastRefreshedAt(Date.now());
        setSecondsSinceRefresh(0);
      } catch (loadError) {
        const nextError =
          loadError instanceof Error
            ? loadError.message
            : "Failed to load monitor details.";

        if (loadError instanceof ApiError && (loadError.status === 401 || loadError.status === 403)) {
          clearStoredToken();
          router.replace("/login");
          return;
        }

        if (nextError.toLowerCase().includes("not found")) {
          router.replace("/");
          return;
        }

        setError(nextError);
      } finally {
        if (!isSilent) {
          setIsLoading(false);
        }
      }
    },
    [monitorId, router],
  );

  useEffect(() => {
    const token = getStoredToken();

    if (!token) {
      setIsAuthenticated(false);
      router.replace("/login");
      return;
    }

    setIsAuthenticated(true);

    if (!monitorId) {
      setError("Invalid monitor link.");
      setIsLoading(false);
      return;
    }

    void loadMonitor();
  }, [loadMonitor, monitorId, router]);

  useEffect(() => {
    if (!isAuthenticated || !monitorId) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      void loadMonitor({ silent: true });
      setChartRefreshToken((current) => current + 1);
    }, pollIntervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, loadMonitor, monitorId, pollIntervalMs]);

  // Tick the "last updated" counter every second, anchored to when data last arrived.
  useEffect(() => {
    if (lastRefreshedAt === null) {
      return undefined;
    }

    const tickId = window.setInterval(() => {
      setSecondsSinceRefresh(Math.floor((Date.now() - lastRefreshedAt) / 1000));
    }, 1000);

    return () => {
      window.clearInterval(tickId);
    };
  }, [lastRefreshedAt]);

  const closeSettingsModal = useCallback(() => {
    setShowSettingsModal(false);
    setSettingsFeedback(null);
  }, []);

  const openSettingsModal = useCallback(
    (section: MonitorSettingsSection = "details") => {
      if (monitor) {
        setSettingsForm(buildMonitorSettingsFormState(monitor));
      }

      setSettingsSection(section);
      setSettingsFeedback(null);
      setShowSettingsModal(true);
    },
    [monitor],
  );

  useEffect(() => {
    if (!showSettingsModal) {
      return undefined;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeSettingsModal();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [closeSettingsModal, showSettingsModal]);

  useEffect(() => {
    if (manualCooldownSeconds <= 0) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setManualCooldownSeconds((current) => (current > 0 ? current - 1 : 0));
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [manualCooldownSeconds]);

  const handleSettingsFormChange = (patch: Partial<MonitorSettingsFormState>) => {
    setSettingsForm((current) => ({
      ...current,
      ...patch,
    }));
    setSettingsFeedback(null);
  };

  const handleDetailsUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!monitor) {
      return;
    }

    const trimmedName = settingsForm.name.trim();

    if (!trimmedName) {
      setSettingsFeedback("Enter a monitor name.");
      return;
    }

    if (trimmedName.length > 80) {
      setSettingsFeedback("Monitor name must be 80 characters or fewer.");
      return;
    }

    const payload: MonitorSettingsUpdatePayload = {
      name: trimmedName,
    };

    if (monitor.monitorType === "HTTP" || monitor.monitorType === "SSL") {
      const trimmedUrl = settingsForm.url.trim();

      if (!trimmedUrl) {
        setSettingsFeedback("Enter the target URL.");
        return;
      }

      const urlValidationMessage = validateHttpUrlValue(trimmedUrl, "Target URL");

      if (urlValidationMessage) {
        setSettingsFeedback(urlValidationMessage);
        return;
      }

      payload.url = trimmedUrl;
    }

    if (monitor.monitorType === "DOMAIN_EXPIRY") {
      const trimmedDomainName = settingsForm.domainName.trim().toLowerCase();

      if (!trimmedDomainName) {
        setSettingsFeedback("Enter the domain name.");
        return;
      }

      payload.domainName = trimmedDomainName;
      payload.alertBeforeDays = settingsForm.alertBeforeDays;
    }

    if (monitor.monitorType === "TCP") {
      const trimmedHost = settingsForm.host.trim().toLowerCase();
      const normalizedPort = Number(settingsForm.port);
      const normalizedTimeout =
        settingsForm.timeout.trim().length > 0 ? Number(settingsForm.timeout) : null;

      if (!trimmedHost) {
        setSettingsFeedback("Enter the TCP host.");
        return;
      }

      if (!Number.isInteger(normalizedPort) || normalizedPort < 1 || normalizedPort > 65535) {
        setSettingsFeedback("Port must be between 1 and 65535.");
        return;
      }

      if (
        normalizedTimeout !== null &&
        (!Number.isInteger(normalizedTimeout) || normalizedTimeout <= 0)
      ) {
        setSettingsFeedback("Timeout must be a positive whole number.");
        return;
      }

      payload.host = trimmedHost;
      payload.port = normalizedPort;
      payload.timeout = normalizedTimeout;
    }

    if (monitor.monitorType !== "SSL" && monitor.monitorType !== "DOMAIN_EXPIRY") {
      payload.interval = settingsForm.interval;
    }

    payload.isPublic = settingsForm.isPublic;

    try {
      setIsSavingDetails(true);
      setError(null);
      setMessage(null);
      setSettingsFeedback(null);
      await updateMonitorSettings(monitorId, payload);
      await loadMonitor();
      closeSettingsModal();
      setMessage("Monitor details updated successfully.");
    } catch (updateError) {
      setSettingsFeedback(
        updateError instanceof Error
          ? updateError.message
          : "Failed to update monitor details.",
      );
    } finally {
      setIsSavingDetails(false);
    }
  };

  const handleNotificationsUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedEmail = settingsForm.email.trim();
    const trimmedWebhookUrl = settingsForm.webhookUrl.trim();
    const emailValidationMessage = validateOptionalEmail(trimmedEmail);

    if (emailValidationMessage) {
      setSettingsFeedback(emailValidationMessage);
      return;
    }

    if (trimmedWebhookUrl) {
      const webhookValidationMessage = validateHttpUrlValue(trimmedWebhookUrl, "Webhook URL");

      if (webhookValidationMessage) {
        setSettingsFeedback(webhookValidationMessage);
        return;
      }
    }

    try {
      setIsSavingNotifications(true);
      setError(null);
      setMessage(null);
      setSettingsFeedback(null);
      await updateMonitorSettings(monitorId, {
        email: trimmedEmail || null,
        webhookUrl: trimmedWebhookUrl || null,
      });
      await loadMonitor();
      closeSettingsModal();
      setMessage("Monitor notifications updated successfully.");
    } catch (updateError) {
      setSettingsFeedback(
        updateError instanceof Error
          ? updateError.message
          : "Failed to update monitor notifications.",
      );
    } finally {
      setIsSavingNotifications(false);
    }
  };

  const handleCheckNow = async () => {
    try {
      setIsCheckingNow(true);
      setError(null);
      setMessage(null);
      const result = await triggerManualCheck(monitorId);
      setManualCooldownSeconds(MANUAL_CHECK_COOLDOWN_SECONDS);
      await loadMonitor({ silent: true });
      setChartRefreshToken((current) => current + 1);
      setMessage(
        isSslMonitor
          ? "SSL certificate checked just now."
          : isDomainMonitor
            ? result.warningMessage ?? "Domain expiry details checked just now."
          : isTcpMonitor
            ? result.status === "HEALTHY" || result.status === "RECOVERED"
              ? "TCP connection established successfully."
              : formatFailureReason(result.failureReason)
          : `Checked just now. Monitor is ${formatMonitorStatusLabel(result.status)}.`,
      );
    } catch (checkError) {
      setError(
        checkError instanceof Error
          ? checkError.message
          : "Failed to run a manual check.",
      );
      await loadMonitor({ silent: true });
      setChartRefreshToken((current) => current + 1);
    } finally {
      setIsCheckingNow(false);
    }
  };

  const handlePauseToggle = async () => {
    if (!monitor) {
      return;
    }

    try {
      setIsTogglingPause(true);
      setError(null);
      setMessage(null);
      await updateMonitorSettings(monitorId, { isPaused: !monitor.isPaused });
      await loadMonitor();
      setMessage(
        monitor.isPaused ? "Monitor resumed successfully." : "Monitor paused successfully.",
      );
    } catch (toggleError) {
      setError(
        toggleError instanceof Error
          ? toggleError.message
          : "Failed to update monitor state.",
      );
    } finally {
      setIsTogglingPause(false);
    }
  };

  const handleDelete = async () => {
    try {
      setIsDeleting(true);
      setError(null);
      setMessage(null);
      setSettingsFeedback(null);
      await deleteMonitor(monitorId);
      router.push("/");
    } catch (deleteError) {
      setSettingsFeedback(
        deleteError instanceof Error
          ? deleteError.message
          : "Failed to delete monitor.",
      );
      setIsDeleting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10 text-slate-600 dark:bg-[#0e0e0e] dark:text-gray-300">
        Loading...
      </main>
    );
  }

  return (
    <>
	      <AppShell>
	        <div className="flex flex-col gap-6 py-4">
		          {!monitor || !isHttpMonitor ? (
		            <div className="flex items-center gap-3">
		              <Link
		                href="/"
		                className="ui-button-secondary inline-flex rounded-full px-4 py-2 text-sm font-medium"
		              >
		                Back
		              </Link>
		              <p className="text-sm text-slate-500 dark:text-gray-400">Monitor details</p>
		            </div>
		          ) : null}

          {isLoading ? <p className="text-sm text-slate-600 dark:text-gray-300">Loading...</p> : null}

          {error ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </p>
          ) : null}

          {message ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              {message}
            </p>
          ) : null}

	          {!isLoading && !error && monitor ? (
	            <>
	              {isHttpMonitor ? (
	                <HttpMonitorIntro
	                  chartRefreshToken={chartRefreshToken}
	                  incidentSummary={incidentSummary}
	                  isCheckingNow={isCheckingNow}
	                  isTogglingPause={isTogglingPause}
	                  logs={logs}
	                  manualCooldownSeconds={manualCooldownSeconds}
		                  monitor={monitor}
		                  monitorId={monitorId}
		                  monitorResource={monitorResource}
		                  timelineLogs={timelineLogs}
		                  onCheckNow={handleCheckNow}
		                  onEdit={() => openSettingsModal("details")}
		                  onPauseToggle={handlePauseToggle}
		                  secondsSinceRefresh={secondsSinceRefresh}
		                />
	              ) : isSslMonitor ? (
                <SslMonitorIntro
                  isCheckingNow={isCheckingNow}
                  isTogglingPause={isTogglingPause}
                  logs={logs}
                  manualCooldownSeconds={manualCooldownSeconds}
                  monitor={monitor}
                  monitorId={monitorId}
                  monitorResource={monitorResource}
                  onCheckNow={handleCheckNow}
                  onEdit={() => openSettingsModal("details")}
                  onPauseToggle={handlePauseToggle}
                  secondsSinceRefresh={secondsSinceRefresh}
                />
              ) : isDomainMonitor ? (
                <DomainMonitorIntro
                  isCheckingNow={isCheckingNow}
                  isTogglingPause={isTogglingPause}
                  logs={logs}
                  manualCooldownSeconds={manualCooldownSeconds}
                  monitor={monitor}
                  monitorId={monitorId}
                  monitorResource={monitorResource}
                  onCheckNow={handleCheckNow}
                  onEdit={() => openSettingsModal("details")}
                  onPauseToggle={handlePauseToggle}
                  secondsSinceRefresh={secondsSinceRefresh}
                />
              ) : isTcpMonitor ? (
                <TcpMonitorIntro
                  chartRefreshToken={chartRefreshToken}
                  incidentSummary={incidentSummary}
                  isCheckingNow={isCheckingNow}
                  isTogglingPause={isTogglingPause}
                  logs={logs}
                  manualCooldownSeconds={manualCooldownSeconds}
                  monitor={monitor}
                  monitorId={monitorId}
                  monitorResource={monitorResource}
                  recentIncidents={recentIncidents}
                  onCheckNow={handleCheckNow}
                  onEdit={() => openSettingsModal("details")}
                  onPauseToggle={handlePauseToggle}
                  secondsSinceRefresh={secondsSinceRefresh}
                />
	              ) : (
		              <section className="ui-panel rounded-[1.75rem] p-6">
	                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
	                  <div>
	                    <p className="ui-kicker">
                      {formatMonitorTypeLabel(monitor.monitorType)}
                    </p>
                    <h1 className="mt-2 break-all text-4xl font-semibold tracking-tight text-slate-950 dark:text-white">
                      {monitor.name?.trim() || monitorResource || monitor.url || `Monitor ${monitorId}`}
                    </h1>
                    {monitor.name ? (
                      <p className="mt-3 break-all text-sm text-slate-500 dark:text-gray-400">
                        {monitorResource || monitor.url}
                      </p>
                    ) : null}
	                    <p className="mt-3 max-w-2xl text-sm text-slate-500 dark:text-gray-400">
	                      "Live monitor status, uptime, incidents, and response trends in one place."
	                    </p>
	                  </div>

                  <div className="flex flex-wrap gap-3">
	                    <button
	                      type="button"
	                      onClick={handleCheckNow}
	                      disabled={isCheckingNow || monitor.isPaused || manualCooldownSeconds > 0}
	                      className="ui-button-primary min-h-11 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
	                    >
                      {isCheckingNow
                        ? "Checking..."
                        : manualCooldownSeconds > 0
                          ? `Check Now (${manualCooldownSeconds}s)`
                          : "Check Now"}
                    </button>

	                    <button
	                      type="button"
	                      onClick={handlePauseToggle}
	                      disabled={isTogglingPause}
	                      className="ui-button-secondary min-h-11 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
	                    >
                      {isTogglingPause
                        ? monitor.isPaused
                          ? "Resuming..."
                          : "Pausing..."
                        : monitor.isPaused
                          ? "Resume"
                          : "Pause"}
                    </button>

		                    <button
		                      type="button"
		                      onClick={() => openSettingsModal("details")}
		                      className="ui-button-secondary min-h-11 rounded-xl px-4 text-sm font-semibold"
		                    >
		                      Configure
		                    </button>
	                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-500 dark:text-gray-400">
                  {monitor.isPaused
                    ? "Manual checks are unavailable while this monitor is paused."
                    : manualCooldownSeconds > 0
                      ? `Checked just now. You can run another manual check in ${manualCooldownSeconds} seconds.`
                      : "Use Check Now to verify the current status instantly."}
                </p>
	              </section>
	              )}

	              {!isHttpMonitor && !isSslMonitor && !isDomainMonitor && !isTcpMonitor ? (
		              <section className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
	                <div className="ui-panel rounded-[1.5rem] p-4">
	                  <div className="flex items-center gap-3">
	                    <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${getStatusClasses(monitor.currentStatus)}`}>
	                      {statusLabel}
	                    </span>
                    {monitor.isPaused ? (
                      <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                        Paused
                      </span>
                    ) : null}
	                </div>

                  {monitor.statusMessage ? (
                    <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                      {monitor.statusMessage}
                    </p>
                  ) : null}

			                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
		                    <div className="ui-soft-panel rounded-2xl p-4">
	                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                        Current status
                      </p>
	                      <p className={`mt-3 text-3xl font-semibold ${getStatusTextClass(monitor.currentStatus)}`}>
	                        {statusLabel}
		                      </p>
		                    </div>

	                    {isHttpMonitor ? (
	                      <>
	                        <div className="ui-soft-panel rounded-2xl p-4">
	                          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                            HTTP status
	                          </p>
	                          <p className={`mt-3 text-3xl font-semibold ${getHttpStatusTextClass(monitor.lastStatusCode)}`}>
	                            {formatStatusCode(monitor.lastStatusCode)}
	                          </p>
	                        </div>

	                        <div className="ui-soft-panel rounded-2xl p-4">
	                          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                            Redirects
	                          </p>
	                          <p className="mt-3 text-xl font-semibold text-slate-950 dark:text-white">
	                            {formatRedirectCount(monitor.redirectCount)}
	                          </p>
	                          <p className="mt-2 break-all text-xs text-slate-500 dark:text-gray-400">
	                            {monitor.finalUrl ?? "Final URL unavailable"}
	                          </p>
	                        </div>

	                        <div className="ui-soft-panel rounded-2xl p-4">
	                          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                            SSL certificate
	                          </p>
	                          <p className={`mt-3 text-xl font-semibold ${httpCertificateStatus?.className ?? "text-slate-700 dark:text-gray-200"}`}>
	                            {httpCertificateStatus?.label ?? "Unavailable"}
	                          </p>
	                          <p className="mt-2 text-xs text-slate-500 dark:text-gray-400">
	                            {httpCertificateStatus?.label === "Not HTTPS"
	                              ? "No certificate"
	                              : formatDaysRemaining(monitor.sslDaysRemaining)}
	                          </p>
	                        </div>

	                        <div className="ui-soft-panel rounded-2xl p-4">
	                          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                            Response size
	                          </p>
	                          <p className="mt-3 text-xl font-semibold text-slate-950 dark:text-white">
	                            {formatBytes(monitor.responseSize)}
	                          </p>
	                        </div>
	                      </>
	                    ) : null}
	
		                    <div className="ui-soft-panel rounded-2xl p-4">
		                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
		                        {isSslMonitor
	                          ? "Certificate expiry"
	                          : isDomainMonitor
	                            ? "Expiration date"
	                            : "Up since"}
	                      </p>
	                      <p className="mt-3 text-sm font-medium text-slate-700 dark:text-gray-200">
	                        {isSslMonitor
	                          ? formatTimestamp(monitor.sslExpiry, "Unavailable")
	                          : isDomainMonitor
	                            ? formatTimestamp(monitor.expirationDate, "Unavailable")
                          : monitor.currentStatus === "HEALTHY" || monitor.currentStatus === "RECOVERED"
                            ? formatTimestamp(monitor.upSince, "Waiting for first successful check")
                            : "Not currently healthy"}
	                      </p>
	                    </div>

	                    <div className="ui-soft-panel rounded-2xl p-4">
	                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                        {isSslMonitor || isDomainMonitor ? "Days remaining" : "Last checked"}
	                      </p>
	                      <p className="mt-3 text-sm font-medium text-slate-700 dark:text-gray-200">
	                        {isSslMonitor
	                          ? monitor.sslDaysRemaining === null || monitor.sslDaysRemaining === undefined
	                            ? "Unavailable"
	                            : `${monitor.sslDaysRemaining} day${monitor.sslDaysRemaining === 1 ? "" : "s"}`
	                          : isDomainMonitor
	                            ? monitor.daysRemaining === null || monitor.daysRemaining === undefined
	                              ? "Unavailable"
	                              : `${monitor.daysRemaining} day${monitor.daysRemaining === 1 ? "" : "s"}`
	                          : formatTimestamp(monitor.lastCheckedAt, "Never checked")}
	                      </p>
	                    </div>

	                    <div className="ui-soft-panel rounded-2xl p-4">
	                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                        {isSslMonitor || isDomainMonitor ? "Check cadence" : "Interval"}
	                      </p>
	                      <p className="mt-3 text-sm font-medium text-slate-700 dark:text-gray-200">
	                        {isSslMonitor || isDomainMonitor ? "Daily" : formatIntervalLabel(monitor.interval)}
	                      </p>
	                    </div>
	                  </div>
	                </div>

	                <div className="ui-panel rounded-[1.5rem] p-4">
                  <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Notifications</h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
                    {monitor.email ? "1 email configured" : "No notifications configured"}
                  </p>
	                  {monitor.email ? (
	                    <p className="ui-soft-panel mt-4 rounded-2xl px-4 py-3 text-sm text-slate-700 dark:text-gray-200">
                      {monitor.email}
                    </p>
                  ) : null}
                </div>
	              </section>
	              ) : null}

		              {!isHttpMonitor && !isSslMonitor && !isDomainMonitor && !isTcpMonitor ? (
	                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
	                  <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
	                    <div>
	                      <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Status timeline</h2>
	                      <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
	                        Last 20 checks, ordered oldest to newest. Refreshes every 10 seconds.
	                      </p>
	                    </div>
	                  </div>
	
	                  {timelineLogs.length === 0 ? (
	                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-gray-700 dark:text-gray-400">
	                      No status checks yet.
	                    </div>
	                  ) : (
	                    <div className="mt-4 overflow-x-auto">
	                      <div className="flex min-w-max gap-2">
	                        {timelineLogs.map((log, index) => (
	                          <div
	                            key={`${log.createdAt}-${index}`}
	                            title={`${formatMonitorStatusLabel(log.status, monitor.monitorType)} | ${new Date(log.createdAt).toLocaleString()} | ${log.responseTime} ms`}
	                            className={`h-12 w-6 rounded-md ${
	                              log.status === "HEALTHY" || log.status === "RECOVERED"
	                                ? "bg-emerald-500"
	                                : log.status === "WARNING" || log.status === "PENDING"
	                                  ? "bg-amber-500"
	                                  : "bg-rose-500"
	                            }`}
	                          />
	                        ))}
	                      </div>
	                    </div>
	                  )}
	                </section>
		              ) : null}

		              {!isSslMonitor && !isDomainMonitor ? (
	                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
	                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
	                    <div>
		                      <div className="flex items-center gap-4">
				                        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Incidents</h2>
				                        {monitorId ? (
				                          <Link href={`/monitor/${monitorId}/incidents`} className="text-sm font-medium text-[var(--accent)] hover:underline">
				                            View all →
				                          </Link>
				                        ) : null}
				                      </div>
		                      <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
		                        Summary, latest downtime, and recent incident history in one place.
		                      </p>
	                    </div>

	                    <div className="rounded-xl bg-slate-50 px-4 py-4 dark:bg-[#131313] lg:min-w-72">
	                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                        Last downtime
	                      </p>
	                      {lastDowntime ? (
	                        <>
	                          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-gray-200">
	                            Started {formatTimestamp(lastDowntime.startedAt)}
	                          </p>
	                          <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
	                            {lastDowntime.isActive
	                              ? `Active - ${formatDuration(lastDowntime.durationMs)}`
	                              : formatDuration(lastDowntime.durationMs)}
	                          </p>
	                          <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
	                            {formatFailureReason(lastDowntime.failureReason, lastDowntime.failureStatusCode)}
	                          </p>
	                        </>
	                      ) : (
                        <p className="mt-3 text-sm text-slate-500 dark:text-gray-400">
                          No downtime incidents recorded yet.
                        </p>
                      )}
	                    </div>
	                  </div>

	                  <div className="mt-4 grid gap-4 md:grid-cols-3">
	                    <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#131313]">
	                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                        Total incidents
	                      </p>
	                      <p className="mt-3 text-3xl font-semibold text-slate-950 dark:text-white">
	                        {incidentSummary.totalIncidents}
	                      </p>
	                    </div>
	                    <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#131313]">
	                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                        Total downtime
	                      </p>
	                      <p className="mt-3 text-xl font-semibold text-slate-950 dark:text-white">
	                        {formatDuration(incidentSummary.totalDowntimeMs)}
	                      </p>
	                    </div>
	                    <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#131313]">
	                      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-gray-400">
	                        Longest incident
	                      </p>
	                      <p className="mt-3 text-xl font-semibold text-slate-950 dark:text-white">
	                        {formatDuration(incidentSummary.longestIncidentMs)}
	                      </p>
	                    </div>
	                  </div>
	
	                  {recentIncidents.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-gray-700 dark:text-gray-400">
                      No incidents to show yet.
                    </div>
                  ) : (
		                    <div className="mt-6 space-y-4">
	                      {recentIncidents.map((incident, index) => (
	                        <article
	                          key={`${incident.startedAt}-${index}`}
	                          className="group relative pl-8 sm:pl-10"
	                        >
	                          <div className="absolute left-3 top-0 bottom-0 w-px bg-slate-200 dark:bg-gray-800 sm:left-4" aria-hidden="true" />
	                          <div
	                            className={`absolute left-0 top-6 h-6 w-6 rounded-full border-4 border-white shadow-sm dark:border-[#131313] sm:left-1 ${
	                              incident.isActive
	                                ? "bg-rose-500 shadow-rose-500/20"
	                                : "bg-emerald-500 shadow-emerald-500/20"
	                            }`}
	                            aria-hidden="true"
	                          />
	                          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-4 shadow-sm transition-colors group-hover:bg-white dark:border-gray-800 dark:bg-[#131313] dark:group-hover:bg-[#171717] sm:px-5">
	                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
	                              <div>
	                                <p className="text-xs font-medium uppercase tracking-[0.24em] text-slate-500 dark:text-gray-400">
	                                  Incident {recentIncidents.length - index}
	                                </p>
	                                <p className="mt-2 text-lg font-semibold text-slate-950 dark:text-white">
	                                  {formatTimeAgo(incident.startedAt, "Not available")}
	                                </p>
	                                <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
	                                  Started {formatTimestamp(incident.startedAt)}
	                                </p>
	                              </div>
	                              <span
	                                className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${getIncidentStateBadgeClasses(incident.isActive)}`}
	                              >
	                                {incident.isActive ? "Active" : "Resolved"}
	                              </span>
	                            </div>
	
	                            <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
	                              <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-3 dark:border-gray-800 dark:bg-[#101010]">
	                                <dt className="text-[11px] font-medium uppercase tracking-[0.22em] text-slate-500 dark:text-gray-400">
	                                  Started at
	                                </dt>
	                                <dd className="mt-2 text-sm font-medium text-slate-700 dark:text-gray-200">
	                                  {formatTimestamp(incident.startedAt)}
	                                </dd>
	                              </div>
	                              <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-3 dark:border-gray-800 dark:bg-[#101010]">
	                                <dt className="text-[11px] font-medium uppercase tracking-[0.22em] text-slate-500 dark:text-gray-400">
	                                  Resolved at
	                                </dt>
	                                <dd className="mt-2 text-sm font-medium text-slate-700 dark:text-gray-200">
	                                  {incident.isActive ? "Still active" : formatTimestamp(incident.resolvedAt)}
	                                </dd>
	                              </div>
	                              <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-3 dark:border-gray-800 dark:bg-[#101010]">
	                                <dt className="text-[11px] font-medium uppercase tracking-[0.22em] text-slate-500 dark:text-gray-400">
	                                  Duration
	                                </dt>
	                                <dd className="mt-2 text-sm font-medium text-slate-700 dark:text-gray-200">
	                                  {incident.isActive
	                                    ? `Active for ${formatDuration(incident.durationMs)}`
	                                    : formatDuration(incident.durationMs)}
	                                </dd>
	                              </div>
	                              <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-3 dark:border-gray-800 dark:bg-[#101010]">
	                                <dt className="text-[11px] font-medium uppercase tracking-[0.22em] text-slate-500 dark:text-gray-400">
	                                  Failure reason
	                                </dt>
	                                <dd className="mt-2 text-sm font-medium text-slate-700 dark:text-gray-200">
	                                  {formatFailureReason(incident.failureReason, incident.failureStatusCode)}
	                                </dd>
	                              </div>
	                            </dl>
	                          </div>
	                        </article>
	                      ))}
	                    </div>
		                  )}
	                </section>
	              ) : null}

              {!isHttpMonitor && !isSslMonitor && !isDomainMonitor && !isTcpMonitor ? (
	                <>
                                                        {monitorId && !isHttpMonitor && !isSslMonitor && !isDomainMonitor && !isTcpMonitor ? (
                    <MonitorResponseTimeSection
                      monitorId={monitorId}
                      refreshToken={chartRefreshToken}
                    />
                  ) : null}
                </>
              ) : null}

	              {!isHttpMonitor && !isSslMonitor && !isDomainMonitor && !isTcpMonitor ? <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
	                <div className="mb-4">
	                  <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Recent checks</h2>
	                  <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
	                      "Showing the latest 20 entries with response times."
	                    </p>
	                </div>

                <LogsTable logs={logs.slice(0, 20)} />
              </section> : null}
            </>
          ) : null}
	        </div>
	      </AppShell>

		      {showSettingsModal && monitor ? (
		        <MonitorSettingsModal
		          activeSection={settingsSection}
		          feedbackMessage={settingsFeedback}
		          formState={settingsForm}
		          isDeleting={isDeleting}
		          isSavingDetails={isSavingDetails}
		          isSavingNotifications={isSavingNotifications}
		          monitor={monitor}
		          onActiveSectionChange={(section) => {
		            setSettingsSection(section);
		            setSettingsFeedback(null);
		          }}
		          onClose={closeSettingsModal}
		          onDelete={handleDelete}
		          onDetailsSubmit={handleDetailsUpdate}
		          onFormStateChange={handleSettingsFormChange}
		          onNotificationsSubmit={handleNotificationsUpdate}
		        />
	      ) : null}
	    </>
	  );
}
