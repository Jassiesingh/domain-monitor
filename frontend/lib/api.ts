const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "/api"
).replace(/\/$/, "");

const AUTH_TOKEN_KEY = "uptime-monitor-token";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const ALLOWED_INTERVALS = [60, 120, 300, 900, 1800, 3600] as const;
export const CREATE_MONITOR_INTERVALS = [60, 300, 900, 1800, 3600] as const;
export const DOMAIN_ALERT_BEFORE_DAYS = [30, 14, 7, 3, 1] as const;
export const MONITOR_TYPES = ["HTTP", "SSL", "DOMAIN_EXPIRY", "TCP"] as const;
export const MANUAL_CHECK_COOLDOWN_SECONDS = 60;

export type AllowedInterval = (typeof ALLOWED_INTERVALS)[number];
export type DomainAlertBeforeDays = (typeof DOMAIN_ALERT_BEFORE_DAYS)[number];
export type MonitorType = (typeof MONITOR_TYPES)[number];
export type MonitorStatus =
  | "HEALTHY"
  | "WARNING"
  | "PENDING"
  | "DOWN"
  | "RECOVERED";

export type RedirectHop = {
  from: string;
  statusCode: number;
  to: string;
};

export type MonitorSummary = {
  id: string;
  name?: string | null;
  url: string;
  domainName?: string | null;
  host?: string | null;
  port?: number | null;
  timeout?: number | null;
  alertBeforeDays?: DomainAlertBeforeDays | null;
  monitorType: MonitorType;
  interval: AllowedInterval;
  isPaused?: boolean;
  isPublic?: boolean;
  currentStatus: MonitorStatus;
  lastManualCheckAt?: string | null;
  lastCheckedAt: string | null;
  lastStatusCode?: number | null;
  lastResponseTime?: number | null;
  finalUrl?: string | null;
  redirectChain?: RedirectHop[] | null;
  redirectCount?: number | null;
  responseSize?: number | null;
  sslExpiry?: string | null;
  sslDaysRemaining?: number | null;
  sslError?: string | null;
  sslValid?: boolean | null;
  expirationDate?: string | null;
  daysRemaining?: number | null;
  statusMessage?: string | null;
  recentChecks?: MonitorStatusTimelineEntry[];
};

export type DashboardSummary = {
  total: number;
  healthy: number;
  warning: number;
  down: number;
  expiringSoon: number;
  avgResponseTime: number | null;
};

export type MonitorDetail = {
  id?: string;
  name?: string | null;
  url?: string;
  domainName?: string | null;
  host?: string | null;
  port?: number | null;
  timeout?: number | null;
  alertBeforeDays?: DomainAlertBeforeDays | null;
  email?: string | null;
  webhookUrl?: string | null;
  monitorType: MonitorType;
  interval: AllowedInterval;
  isPaused: boolean;
  isPublic?: boolean;
  currentStatus: MonitorStatus;
  uptimePercentage?: number;
  uptimePercentage24Hours?: number;
  uptimePercentage7Days?: number;
  uptimePercentage30Days?: number;
  lastAlertSentAt?: string | null;
  lastManualCheckAt?: string | null;
  lastCheckedAt: string | null;
  upSince?: string | null;
  lastStatusCode?: number | null;
  lastResponseTime: number | null;
  averageResponseTime?: number | null;
  finalUrl?: string | null;
  redirectChain?: RedirectHop[] | null;
  redirectCount?: number | null;
  responseSize?: number | null;
  sslExpiry?: string | null;
  sslDaysRemaining?: number | null;
  sslError?: string | null;
  sslValid?: boolean | null;
  sslIssuer?: string | null;
  sslSubject?: string | null;
  sslValidFrom?: string | null;
  sslSans?: string[] | null;
  sslSerialNumber?: string | null;
  sslKeyBits?: number | null;
  sslKeyType?: string | null;
  expirationDate?: string | null;
  daysRemaining?: number | null;
  whoisRegistrar?: string | null;
  whoisCreatedDate?: string | null;
  whoisUpdatedDate?: string | null;
  whoisNameServers?: string[] | null;
  whoisRegistrant?: string | null;
  statusMessage?: string | null;
  incidentSummary?: IncidentMetrics;
  lastDowntime?: IncidentSummary | null;
  recentIncidents?: IncidentSummary[];
};

export type IncidentMetrics = {
  longestIncidentMs: number;
  totalDowntimeMs: number;
  totalIncidents: number;
};

export type IncidentFailureReason =
  | "HTTP_STATUS"
  | "TIMEOUT"
  | "DNS_FAILURE"
  | "SSL_ISSUE"
  | "CONNECTION_FAILED"
  | "INVALID_HOST"
  | "INVALID_REDIRECT"
  | "TOO_MANY_REDIRECTS";

export type IncidentSummary = {
  startedAt: string;
  resolvedAt: string | null;
  durationMs: number | null;
  failureReason?: IncidentFailureReason | null;
  failureStatusCode?: number | null;
  isActive: boolean;
};

export type MonitorLogEntry = {
  status: MonitorStatus;
  statusCode?: number | null;
  responseTime: number;
  finalUrl?: string | null;
  redirectChain?: RedirectHop[] | null;
  redirectCount?: number | null;
  responseSize?: number | null;
  sslError?: string | null;
  sslValid?: boolean | null;
  sslDaysRemaining?: number | null;
  createdAt: string;
};

export type MonitorStatusTimelineEntry = Pick<
  MonitorLogEntry,
  "status" | "responseTime" | "createdAt"
>;

type MonitorLogsOptions = {
  from?: string;
  to?: string;
};

export type AuthResponse = {
  token: string;
  user: {
    id: string;
    name?: string | null;
    email: string;
    isVerified: boolean;
    emailAlertsEnabled: boolean;
    productUpdatesEnabled: boolean;
    notificationPreferences: NotificationPreferences;
    timezone: string;
    createdAt: string;
  };
};

export type NotificationPreferences = {
  notifyOnDown: boolean;
  notifyOnRecovery: boolean;
  notifyOnSSLWarning: boolean;
  notifyOnDomainWarning: boolean;
};

export type UserProfile = {
  id: string;
  name: string | null;
  email: string;
  isVerified: boolean;
  emailAlertsEnabled: boolean;
  productUpdatesEnabled: boolean;
  notificationPreferences: NotificationPreferences;
  timezone: string;
  statusPageEnabled: boolean;
  publicStatusId: string | null;
  createdAt: string;
};

export type InAppNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown> | null;
  monitorId?: string | null;
  readAt?: string | null;
  createdAt: string;
};

export type NotificationListResponse = {
  notifications: InAppNotification[];
  unreadCount: number;
};

export type ManualCheckResponse = {
  currentStatus: MonitorStatus;
  lastManualCheckAt?: string | null;
  lastCheckedAt: string | null;
  lastResponseTime?: number | null;
  sslExpiry?: string | null;
  expirationDate?: string | null;
  daysRemaining?: number | null;
  warningMessage?: string | null;
  failureReason?: IncidentFailureReason | null;
  status: MonitorStatus;
  statusChanged: boolean;
  statusCode: number | null;
  finalUrl?: string | null;
  redirectChain?: RedirectHop[] | null;
  redirectCount?: number | null;
  responseSize?: number | null;
  responseTime: number;
  sslError?: string | null;
  sslValid?: boolean | null;
  createdAt: string;
};

export const formatIntervalLabel = (interval: number) => {
  if (interval % 60 === 0) {
    const minutes = interval / 60;
    return `Every ${minutes} minute${minutes === 1 ? "" : "s"}`;
  }

  if (interval % 1 === 0) {
    return `Every ${interval} second${interval === 1 ? "" : "s"}`;
  }

  return `Every ${interval} seconds`;
};

export const formatSslStatusLabel = (status: MonitorStatus) => {
  return formatMonitorStatusLabel(status);
};

export const formatMonitorTypeLabel = (monitorType: MonitorType) => {
  if (monitorType === "SSL") {
    return "SSL Monitor";
  }

  if (monitorType === "DOMAIN_EXPIRY") {
    return "Domain Expiry Monitor";
  }

  if (monitorType === "TCP") {
    return "TCP Monitor";
  }

  return "HTTP Monitor";
};

export const formatMonitorStatusLabel = (
  status: MonitorStatus,
  monitorType?: MonitorType,
) => {
  void monitorType;

  if (status === "HEALTHY") {
    return "Healthy";
  }

  if (status === "WARNING") {
    return "Warning";
  }

  if (status === "PENDING") {
    return "Verifying...";
  }

  if (status === "DOWN") {
    return "Down";
  }

  if (status === "RECOVERED") {
    return "Recovered";
  }

  return status;
};

export const getStoredToken = () => {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(AUTH_TOKEN_KEY);
};

export const setStoredToken = (token: string) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(AUTH_TOKEN_KEY, token);
};

export const clearStoredToken = () => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(AUTH_TOKEN_KEY);
};

const buildHeaders = (headers?: HeadersInit) => {
  const token = getStoredToken();
  const builtHeaders = new Headers(headers);

  if (token) {
    builtHeaders.set("Authorization", `Bearer ${token}`);
  }

  return builtHeaders;
};

const handleResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    let message = "Something went wrong.";

    try {
      const data = (await response.json()) as { error?: string };
      message = data.error ?? message;
    } catch {
      message = `${response.status} ${response.statusText}`;
    }

    if (response.status === 401) {
      clearStoredToken();
    }

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
};

const apiFetch = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: buildHeaders(init?.headers),
    cache: init?.cache ?? "no-store",
  });

  return handleResponse<T>(response);
};

export const loginUser = async (email: string, password: string) => {
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
};

export const registerUser = async (payload: {
  email: string;
  name?: string | null;
  password: string;
}) => {
  return apiFetch<{
    message: string;
    user: { id: string; name: string | null; email: string; createdAt: string };
  }>(
    "/auth/register",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
};

export const logoutUser = async () => {
  return apiFetch<void>("/auth/logout", {
    method: "POST",
  });
};

export const resendVerificationEmail = async () => {
  return apiFetch<{ message: string }>("/auth/resend-verification", {
    method: "POST",
  });
};

export const verifyEmailToken = async (token: string) => {
  return apiFetch<{ message: string; user: UserProfile }>("/auth/verify-email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token }),
  });
};

export const fetchUserProfile = async (): Promise<UserProfile> => {
  return apiFetch<UserProfile>("/auth/profile");
};

export const updateUserProfile = async (payload: {
  email: string;
  name?: string | null;
}) => {
  return apiFetch<{ message: string; user: UserProfile }>("/auth/profile", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export const updateUserPassword = async (payload: {
  confirmPassword: string;
  currentPassword: string;
  newPassword: string;
}) => {
  return apiFetch<{ message: string }>("/auth/password", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export const updateUserNotifications = async (payload: {
  emailAlertsEnabled: boolean;
  productUpdatesEnabled: boolean;
}) => {
  return apiFetch<{ message: string; user: UserProfile }>("/auth/notifications", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export const fetchNotificationPreferences = async () => {
  return apiFetch<{ notificationPreferences: NotificationPreferences }>(
    "/user/notification-preferences",
  );
};

export const updateNotificationPreferences = async (
  payload: Partial<NotificationPreferences>,
) => {
  return apiFetch<{
    message: string;
    notificationPreferences: NotificationPreferences;
  }>("/user/notification-preferences", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export const fetchNotifications = async (limit = 30) => {
  const searchParams = new URLSearchParams();
  searchParams.set("limit", String(limit));

  return apiFetch<NotificationListResponse>(
    `/user/notifications?${searchParams.toString()}`,
  );
};

export const markNotificationRead = async (notificationId: string) => {
  return apiFetch<{ notification: InAppNotification }>(
    `/user/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
    },
  );
};

export const markAllNotificationsRead = async () => {
  return apiFetch<{ updatedCount: number }>("/user/notifications/read-all", {
    method: "PATCH",
  });
};

export const updateUserTimezone = async (payload: { timezone: string }) => {
  return apiFetch<{ message: string; user: UserProfile }>("/auth/timezone", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export const fetchMonitors = async (): Promise<MonitorSummary[]> => {
  return apiFetch<MonitorSummary[]>("/monitors");
};

export const fetchDashboardSummary = async (): Promise<DashboardSummary> => {
  return apiFetch<DashboardSummary>("/dashboard/summary");
};

export const createMonitor = async (payload: {
  name: string;
  url?: string;
  domainName?: string;
  host?: string;
  port?: number;
  timeout?: number;
  email?: string;
  alertBeforeDays?: DomainAlertBeforeDays;
  interval?: AllowedInterval;
  monitorType: MonitorType;
}) => {
  return apiFetch<MonitorSummary>("/monitor", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export type MonitorSettingsUpdatePayload = {
  alertBeforeDays?: DomainAlertBeforeDays;
  domainName?: string;
  email?: string | null;
  host?: string;
  interval?: AllowedInterval;
  isPaused?: boolean;
  isPublic?: boolean;
  name?: string;
  port?: number;
  timeout?: number | null;
  url?: string;
  webhookUrl?: string | null;
};

export type UptimeBarStatus = "up" | "degraded" | "down" | "no-data";

export type UptimeBar = {
  date: string;
  status: UptimeBarStatus;
};

export type PublicActiveIncident = {
  id: string;
  startedAt: string;
  cause: string | null;
  lastError: string | null;
};

export type PublicRecentIncident = {
  id: string;
  monitorId: string;
  monitorName: string | null;
  monitorTarget: string;
  startedAt: string;
  resolvedAt: string;
  durationSec: number | null;
  cause: string | null;
};

export type PublicStatusMonitor = {
  id: string;
  name: string | null;
  target: string;
  monitorType: MonitorType;
  currentStatus: MonitorStatus;
  lastCheckedAt: string | null;
  isPaused: boolean;
  uptime30d: number | null;
  sslDaysRemaining: number | null;
  daysRemaining: number | null;
  uptimeBars: UptimeBar[];
  activeIncidents: PublicActiveIncident[];
};

export type PublicStatusResponse = {
  ownerName: string | null;
  allOperational: boolean;
  activeIncidentCount: number;
  monitors: PublicStatusMonitor[];
  recentIncidents: PublicRecentIncident[];
};

export const regenerateStatusPageId = async (): Promise<{ message: string; user: UserProfile }> => {
  return apiFetch<{ message: string; user: UserProfile }>("/auth/status-page/regenerate", {
    method: "POST",
  });
};

export const updateStatusPage = async (
  enabled: boolean,
): Promise<{ message: string; user: UserProfile }> => {
  return apiFetch<{ message: string; user: UserProfile }>("/auth/status-page", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
};

export const fetchPublicStatus = async (publicId: string): Promise<PublicStatusResponse> => {
  return apiFetch<PublicStatusResponse>(`/status/${encodeURIComponent(publicId)}`);
};

export const updateMonitorSettings = async (
  monitorId: string,
  payload: MonitorSettingsUpdatePayload,
) => {
  return apiFetch(`/monitor/${monitorId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
};

export const triggerManualCheck = async (
  monitorId: string,
): Promise<ManualCheckResponse> => {
  return apiFetch<ManualCheckResponse>(`/monitor/${monitorId}/check-now`, {
    method: "POST",
  });
};

export const deleteMonitor = async (monitorId: string) => {
  return apiFetch(`/monitor/${monitorId}`, {
    method: "DELETE",
  });
};

export const fetchMonitorDetails = async (
  monitorId: string,
): Promise<MonitorDetail> => {
  return apiFetch<MonitorDetail>(`/monitor/${monitorId}`);
};

export type FullIncident = {
  id: string;
  monitorId: string;
  monitorName: string | null;
  monitorUrl: string | null;
  monitorTarget: string;
  monitorType: MonitorType;
  startedAt: string;
  resolvedAt: string | null;
  durationSec: number | null;
  cause: string | null;
  lastError: string | null;
  isActive: boolean;
  createdAt: string;
};

export type IncidentsResponse = {
  incidents: FullIncident[];
};

export type IncidentComment = {
  id: string;
  incidentId: string;
  content: string;
  authorInitials: string;
  createdAt: string;
};

export type IncidentDetailResponse = {
  incident: FullIncident;
  incidentNumber: number;
};

export type IncidentCommentsResponse = {
  comments: IncidentComment[];
};

export const fetchIncidents = async (): Promise<IncidentsResponse> => {
  return apiFetch<IncidentsResponse>("/incidents");
};

export const fetchIncident = async (id: string): Promise<IncidentDetailResponse> => {
  return apiFetch<IncidentDetailResponse>(`/incidents/${encodeURIComponent(id)}`);
};

export const fetchIncidentComments = async (
  id: string,
): Promise<IncidentCommentsResponse> => {
  return apiFetch<IncidentCommentsResponse>(
    `/incidents/${encodeURIComponent(id)}/comments`,
  );
};

export const createIncidentComment = async (
  id: string,
  content: string,
): Promise<{ comment: IncidentComment }> => {
  return apiFetch<{ comment: IncidentComment }>(
    `/incidents/${encodeURIComponent(id)}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    },
  );
};

export const fetchMonitorIncidents = async (
  monitorId: string,
): Promise<IncidentsResponse> => {
  return apiFetch<IncidentsResponse>(`/monitor/${monitorId}/incidents`);
};

export const fetchMonitorLogs = async (
  monitorId: string,
  options: MonitorLogsOptions = {},
): Promise<MonitorLogEntry[]> => {
  const searchParams = new URLSearchParams();

  if (options.from) {
    searchParams.set("from", options.from);
  }

  if (options.to) {
    searchParams.set("to", options.to);
  }

  const queryString = searchParams.toString();

  return apiFetch<MonitorLogEntry[]>(
    `/monitor/${monitorId}/logs${queryString ? `?${queryString}` : ""}`,
  );
};
