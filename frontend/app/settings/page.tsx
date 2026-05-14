"use client";

import type { ComponentType, FormEvent, ReactNode } from "react";
import {
  Bell,
  CheckCircle2,
  Clock3,
  Copy,
  Eye,
  EyeOff,
  Globe,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { FloatingLabelInput } from "@/components/ui/floating-label-input";
import {
  ApiError,
  clearStoredToken,
  fetchNotificationPreferences,
  fetchUserProfile,
  getStoredToken,
  updateNotificationPreferences,
  updateStatusPage,
  updateUserNotifications,
  updateUserPassword,
  updateUserProfile,
  updateUserTimezone,
  type UserProfile,
} from "@/lib/api";

const MIN_PASSWORD_LENGTH = 8;
const FALLBACK_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Calcutta",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

type FeedbackState = {
  error: string | null;
  success: string | null;
};

const defaultFeedbackState = (): FeedbackState => ({
  error: null,
  success: null,
});

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const getSupportedTimezones = () => {
  const intlWithSupportedValues = Intl as typeof Intl & {
    supportedValuesOf?: (key: "timeZone") => string[];
  };

  if (typeof intlWithSupportedValues.supportedValuesOf === "function") {
    const supported = intlWithSupportedValues.supportedValuesOf("timeZone");

    return Array.from(new Set(["UTC", ...supported]));
  }

  return [...FALLBACK_TIMEZONES];
};

function SectionStatus({ error, success }: FeedbackState) {
  if (!error && !success) {
    return null;
  }

  return (
    <p
      className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
        error
          ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
      }`}
    >
      {error ?? success}
    </p>
  );
}

function ToggleRow({
  checked,
  description,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-[1.35rem] border border-slate-200/80 bg-white/80 px-4 py-4 dark:border-white/8 dark:bg-white/[0.03]">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{label}</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border transition ${
          checked
            ? "border-emerald-500/60 bg-emerald-500/90"
            : "border-slate-300 bg-slate-300 dark:border-white/10 dark:bg-white/10"
        }`}
      >
        <span
          className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-sm transition ${
            checked ? "left-[1.45rem]" : "left-0.5"
          }`}
        />
      </button>
    </label>
  );
}

function SettingsCard({
  children,
  description,
  icon: Icon,
  id,
  title,
}: {
  children: ReactNode;
  description: string;
  icon: ComponentType<{ className?: string }>;
  id?: string;
  title: string;
}) {
  return (
    <section
      id={id}
      className="ui-panel rounded-[1.9rem] border border-white/60 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-white/8 dark:shadow-[0_28px_80px_rgba(2,6,23,0.45)]"
    >
      <div className="mb-6 flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);
  const [productUpdatesEnabled, setProductUpdatesEnabled] = useState(true);
  const [notifyOnDown, setNotifyOnDown] = useState(true);
  const [notifyOnRecovery, setNotifyOnRecovery] = useState(true);
  const [notifyOnSSLWarning, setNotifyOnSSLWarning] = useState(true);
  const [notifyOnDomainWarning, setNotifyOnDomainWarning] = useState(true);
  const [timezone, setTimezone] = useState("UTC");
  const [statusPageEnabled, setStatusPageEnabled] = useState(false);
  const [publicStatusId, setPublicStatusId] = useState<string | null>(null);
  const [statusPageFeedback, setStatusPageFeedback] = useState<FeedbackState>(defaultFeedbackState());

  const [profileFeedback, setProfileFeedback] = useState<FeedbackState>(defaultFeedbackState);
  const [passwordFeedback, setPasswordFeedback] = useState<FeedbackState>(defaultFeedbackState);
  const [notificationFeedback, setNotificationFeedback] = useState<FeedbackState>(defaultFeedbackState);
  const [alertPreferenceFeedback, setAlertPreferenceFeedback] =
    useState<FeedbackState>(defaultFeedbackState);
  const [timezoneFeedback, setTimezoneFeedback] = useState<FeedbackState>(defaultFeedbackState);

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [isSavingNotifications, setIsSavingNotifications] = useState(false);
  const [isSavingAlertPreferences, setIsSavingAlertPreferences] = useState(false);
  const [isSavingTimezone, setIsSavingTimezone] = useState(false);

  const timezoneOptions = useMemo(() => getSupportedTimezones(), []);

  useEffect(() => {
    const token = getStoredToken();

    if (!token) {
      router.replace("/login");
      return;
    }

    setIsAuthenticated(true);

    Promise.all([fetchUserProfile(), fetchNotificationPreferences()])
      .then(([user, preferenceResult]: [UserProfile, { notificationPreferences: UserProfile["notificationPreferences"] }]) => {
        setName(user.name ?? "");
        setEmail(user.email);
        setEmailAlertsEnabled(user.emailAlertsEnabled);
        setProductUpdatesEnabled(user.productUpdatesEnabled);
        setNotifyOnDown(preferenceResult.notificationPreferences.notifyOnDown);
        setNotifyOnRecovery(preferenceResult.notificationPreferences.notifyOnRecovery);
        setNotifyOnSSLWarning(preferenceResult.notificationPreferences.notifyOnSSLWarning);
        setNotifyOnDomainWarning(preferenceResult.notificationPreferences.notifyOnDomainWarning);
        setTimezone(user.timezone);
        setStatusPageEnabled(user.statusPageEnabled ?? false);
        setPublicStatusId(user.publicStatusId ?? null);
      })
      .catch((error) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          clearStoredToken();
          router.replace("/login");
          return;
        }

        setPageError(getErrorMessage(error, "Failed to load account settings."));
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [router]);

  const handleProfileSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileFeedback(defaultFeedbackState());

    try {
      const result = await updateUserProfile({
        email: email.trim(),
        name: name.trim() || null,
      });

      setName(result.user.name ?? "");
      setEmail(result.user.email);
      setProfileFeedback({
        error: null,
        success: result.message,
      });
    } catch (error) {
      setProfileFeedback({
        error: getErrorMessage(error, "Failed to update profile."),
        success: null,
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordFeedback(defaultFeedbackState());

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordFeedback({
        error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        success: null,
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        error: "New password and confirmation must match.",
        success: null,
      });
      return;
    }

    setIsSavingPassword(true);

    try {
      const result = await updateUserPassword({
        confirmPassword,
        currentPassword,
        newPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        error: null,
        success: result.message,
      });
    } catch (error) {
      setPasswordFeedback({
        error: getErrorMessage(error, "Failed to update password."),
        success: null,
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleNotificationsSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSavingNotifications(true);
    setNotificationFeedback(defaultFeedbackState());

    try {
      const result = await updateUserNotifications({
        emailAlertsEnabled,
        productUpdatesEnabled,
      });

      setEmailAlertsEnabled(result.user.emailAlertsEnabled);
      setProductUpdatesEnabled(result.user.productUpdatesEnabled);
      setNotificationFeedback({
        error: null,
        success: result.message,
      });
    } catch (error) {
      setNotificationFeedback({
        error: getErrorMessage(error, "Failed to update notification preferences."),
        success: null,
      });
    } finally {
      setIsSavingNotifications(false);
    }
  };

  const handleTimezoneSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSavingTimezone(true);
    setTimezoneFeedback(defaultFeedbackState());

    try {
      const result = await updateUserTimezone({ timezone });
      setTimezone(result.user.timezone);
      setTimezoneFeedback({
        error: null,
        success: result.message,
      });
    } catch (error) {
      setTimezoneFeedback({
        error: getErrorMessage(error, "Failed to update timezone."),
        success: null,
      });
    } finally {
      setIsSavingTimezone(false);
    }
  };

  const handleStatusPageToggle = async (enabled: boolean) => {
    setStatusPageEnabled(enabled);
    setStatusPageFeedback(defaultFeedbackState());
    try {
      const result = await updateStatusPage(enabled);
      setStatusPageEnabled(result.user.statusPageEnabled);
      setPublicStatusId(result.user.publicStatusId ?? null);
    } catch (error) {
      setStatusPageEnabled(!enabled);
      setStatusPageFeedback({
        error: getErrorMessage(error, "Failed to update status page settings."),
        success: null,
      });
    }
  };

  const handleCopyStatusUrl = () => {
    if (!publicStatusId) return;
    const url = `${window.location.origin}/status/${publicStatusId}`;
    void navigator.clipboard.writeText(url);
  };

  const handleAlertPreferencesSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSavingAlertPreferences(true);
    setAlertPreferenceFeedback(defaultFeedbackState());

    try {
      const result = await updateNotificationPreferences({
        notifyOnDown,
        notifyOnRecovery,
        notifyOnSSLWarning,
        notifyOnDomainWarning,
      });

      setNotifyOnDown(result.notificationPreferences.notifyOnDown);
      setNotifyOnRecovery(result.notificationPreferences.notifyOnRecovery);
      setNotifyOnSSLWarning(result.notificationPreferences.notifyOnSSLWarning);
      setNotifyOnDomainWarning(result.notificationPreferences.notifyOnDomainWarning);
      setAlertPreferenceFeedback({
        error: null,
        success: result.message,
      });
    } catch (error) {
      setAlertPreferenceFeedback({
        error: getErrorMessage(error, "Failed to update alert notification preferences."),
        success: null,
      });
    } finally {
      setIsSavingAlertPreferences(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-10 text-slate-600 dark:text-gray-300">
        Loading...
      </main>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-6 py-4">
        <section className="ui-hero overflow-hidden rounded-[2rem] px-6 py-7 md:px-8">
          <div className="max-w-3xl">
            <p className="ui-kicker">Settings</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Account management
            </h1>
            <p className="mt-3 text-sm text-slate-600 dark:text-gray-300 md:text-base">
              Update the details that shape your login, communications, and daily operating
              rhythm. Everything is organized the way you would expect from a mature SaaS
              workspace.
            </p>
          </div>
        </section>

        {isLoading ? (
          <div className="ui-panel rounded-[1.75rem] px-6 py-8 text-sm text-slate-500 dark:text-gray-400">
            Loading account settings...
          </div>
        ) : pageError ? (
          <div className="rounded-[1.75rem] border border-rose-200 bg-rose-50 px-6 py-5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {pageError}
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
            <div className="space-y-6">
              <SettingsCard
                title="Profile"
                description="Keep your name and primary email current for account access, billing communication, and alert routing."
                icon={UserRound}
              >
                <form className="space-y-5" onSubmit={handleProfileSave}>
                  <div className="grid gap-4 md:grid-cols-2">
                    <FloatingLabelInput
                      label="Full name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="name"
                    />
                    <FloatingLabelInput
                      label="Email address"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-gray-400">
                      <Mail className="h-4 w-4" />
                      <span>Email changes trigger a new verification flow.</span>
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="ui-button-primary min-h-11 rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingProfile ? "Saving..." : "Save profile"}
                    </button>
                  </div>

                  <SectionStatus {...profileFeedback} />
                </form>
              </SettingsCard>

              <SettingsCard
                id="password"
                title="Password"
                description="Protect your workspace with a fresh password. Your current password is required before we accept the change."
                icon={LockKeyhole}
              >
                <form className="space-y-5" onSubmit={handlePasswordSave}>
                  <div className="grid gap-4">
                      <FloatingLabelInput
                        label="Current password"
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                        autoComplete="current-password"
                        trailingAdornment={
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword((value) => !value)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-white/8 dark:hover:text-white"
                            aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                          >
                            {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        }
                        required
                      />
                      <div className="grid gap-4 md:grid-cols-2">
                        <FloatingLabelInput
                          label="New password"
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          autoComplete="new-password"
                          trailingAdornment={
                            <button
                              type="button"
                              onClick={() => setShowNewPassword((value) => !value)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-white/8 dark:hover:text-white"
                              aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                            >
                              {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          }
                          required
                        />
                        <FloatingLabelInput
                          label="Confirm password"
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          autoComplete="new-password"
                          trailingAdornment={
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword((value) => !value)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-white/8 dark:hover:text-white"
                              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                            >
                              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          }
                          required
                        />
                      </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-gray-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Use at least {MIN_PASSWORD_LENGTH} characters for a stronger password.</span>
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingPassword}
                      className="ui-button-primary min-h-11 rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingPassword ? "Updating..." : "Update password"}
                    </button>
                  </div>

                  <SectionStatus {...passwordFeedback} />
                </form>
              </SettingsCard>
            </div>

            <div className="space-y-6">
              <SettingsCard
                title="Notification Preferences"
                description="Control which monitor alert emails you receive without changing monitor checks or recovery logic."
                icon={Bell}
              >
                <form className="space-y-5" onSubmit={handleAlertPreferencesSave}>
                  <div className="space-y-3">
                    <ToggleRow
                      label="Monitor down alerts"
                      description="Send an email when a monitor is confirmed down."
                      checked={notifyOnDown}
                      onChange={setNotifyOnDown}
                    />
                    <ToggleRow
                      label="Recovery alerts"
                      description="Send an email when a monitor recovers after downtime."
                      checked={notifyOnRecovery}
                      onChange={setNotifyOnRecovery}
                    />
                    <ToggleRow
                      label="SSL expiry alerts"
                      description="Send an email when an SSL monitor enters a warning window."
                      checked={notifyOnSSLWarning}
                      onChange={setNotifyOnSSLWarning}
                    />
                    <ToggleRow
                      label="Domain expiry alerts"
                      description="Send an email when a domain expiry monitor reaches its warning threshold."
                      checked={notifyOnDomainWarning}
                      onChange={setNotifyOnDomainWarning}
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingAlertPreferences}
                      className="ui-button-secondary min-h-11 rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingAlertPreferences ? "Saving..." : "Save preferences"}
                    </button>
                  </div>

                  <SectionStatus {...alertPreferenceFeedback} />
                </form>
              </SettingsCard>

              <SettingsCard
                title="Notifications"
                description="Decide which account messages arrive in your inbox without affecting core monitor behavior."
                icon={Bell}
              >
                <form className="space-y-5" onSubmit={handleNotificationsSave}>
                  <div className="space-y-3">
                    <ToggleRow
                      label="Email alerts"
                      description="Receive important account and platform notifications by email."
                      checked={emailAlertsEnabled}
                      onChange={setEmailAlertsEnabled}
                    />
                    <ToggleRow
                      label="Product update emails"
                      description="Stay informed about product improvements, launches, and roadmap highlights."
                      checked={productUpdatesEnabled}
                      onChange={setProductUpdatesEnabled}
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingNotifications}
                      className="ui-button-secondary min-h-11 rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingNotifications ? "Saving..." : "Save preferences"}
                    </button>
                  </div>

                  <SectionStatus {...notificationFeedback} />
                </form>
              </SettingsCard>

              <SettingsCard
                title="Public Status Page"
                description="Share a public URL where anyone can view your monitors' current status without logging in."
                icon={Globe}
              >
                <div className="space-y-4">
                  <ToggleRow
                    label="Enable public status page"
                    description="When enabled, a unique URL is generated for your status page."
                    checked={statusPageEnabled}
                    onChange={handleStatusPageToggle}
                  />
                  {statusPageEnabled && publicStatusId && (
                    <div className="rounded-[1.35rem] border border-slate-200/80 bg-white/80 px-4 py-4 dark:border-white/8 dark:bg-white/[0.03]">
                      <p className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
                        Your status page URL
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="min-w-0 flex-1 break-all text-sm text-[var(--accent)]">
                          {typeof window !== "undefined"
                            ? `${window.location.origin}/status/${publicStatusId}`
                            : `/status/${publicStatusId}`}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyStatusUrl}
                          title="Copy URL"
                          className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-white/8 dark:hover:text-white"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                  <SectionStatus {...statusPageFeedback} />
                </div>
              </SettingsCard>

              <SettingsCard
                title="Timezone"
                description="Set the timezone used throughout your account experience so schedules and timestamps feel local to you."
                icon={Clock3}
              >
                <form className="space-y-5" onSubmit={handleTimezoneSave}>
                  <div className="group relative min-w-0">
                    <select
                      value={timezone}
                      onChange={(event) => setTimezone(event.target.value)}
                      className="peer ui-input min-h-14 w-full rounded-xl px-4 pb-3 pt-5 text-sm text-slate-900 outline-none dark:text-white"
                    >
                      {timezoneOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <label className="pointer-events-none absolute left-3 top-0 z-10 -translate-y-1/2 rounded-md bg-white px-1 text-xs font-medium text-slate-500 dark:bg-[#131313] dark:text-gray-400">
                      Timezone
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingTimezone}
                      className="ui-button-secondary min-h-11 rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingTimezone ? "Saving..." : "Update timezone"}
                    </button>
                  </div>

                  <SectionStatus {...timezoneFeedback} />
                </form>
              </SettingsCard>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
