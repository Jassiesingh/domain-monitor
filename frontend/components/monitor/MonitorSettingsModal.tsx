"use client";

import {
  AlertTriangle,
  Bell,
  Clock3,
  FileText,
  Mail,
  Settings,
  Trash2,
  Webhook,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useState,
  type ChangeEventHandler,
  type FormEvent,
  type ReactNode,
} from "react";
import { FloatingLabelInput } from "@/components/ui/floating-label-input";
import {
  ALLOWED_INTERVALS,
  DOMAIN_ALERT_BEFORE_DAYS,
  formatIntervalLabel,
  formatMonitorTypeLabel,
  type AllowedInterval,
  type DomainAlertBeforeDays,
  type MonitorDetail,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export type MonitorSettingsSection = "details" | "notifications" | "danger";

export type MonitorSettingsFormState = {
  alertBeforeDays: DomainAlertBeforeDays;
  domainName: string;
  email: string;
  host: string;
  interval: AllowedInterval;
  isPublic: boolean;
  name: string;
  port: string;
  timeout: string;
  url: string;
  webhookUrl: string;
};

type MonitorSettingsModalProps = {
  activeSection: MonitorSettingsSection;
  feedbackMessage?: string | null;
  formState: MonitorSettingsFormState;
  isDeleting: boolean;
  isSavingDetails: boolean;
  isSavingNotifications: boolean;
  monitor: MonitorDetail;
  onActiveSectionChange: (section: MonitorSettingsSection) => void;
  onClose: () => void;
  onDelete: () => void;
  onDetailsSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFormStateChange: (patch: Partial<MonitorSettingsFormState>) => void;
  onNotificationsSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const SECTION_CONFIG: Array<{
  description: string;
  icon: LucideIcon;
  label: string;
  section: MonitorSettingsSection;
  title: string;
}> = [
  {
    description: "Name, target, and check cadence",
    icon: Settings,
    label: "Details",
    section: "details",
    title: "Monitor details",
  },
  {
    description: "Email and webhook routes",
    icon: Bell,
    label: "Notifications",
    section: "notifications",
    title: "Notifications",
  },
  {
    description: "Permanent monitor removal",
    icon: Trash2,
    label: "Danger zone",
    section: "danger",
    title: "Danger zone",
  },
];

function SelectField({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

function NativeSelect({
  children,
  onChange,
  value,
}: {
  children: ReactNode;
  onChange: ChangeEventHandler<HTMLSelectElement>;
  value: number;
}) {
  return (
    <select
      value={value}
      onChange={onChange}
      className="ui-input min-h-12 w-full rounded-lg px-3 text-sm text-slate-900 outline-none dark:text-white"
    >
      {children}
    </select>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-gray-400">
          {label}
        </p>
        <Icon className="h-4 w-4 text-slate-400 dark:text-gray-500" />
      </div>
      <p className="mt-3 break-all text-sm font-semibold text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}

function FormActions({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        className="ui-button-secondary inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold"
      >
        Cancel
      </button>
      {children}
    </div>
  );
}

function DetailsForm({
  formState,
  isSavingDetails,
  monitor,
  onClose,
  onFormStateChange,
  onSubmit,
}: {
  formState: MonitorSettingsFormState;
  isSavingDetails: boolean;
  monitor: MonitorDetail;
  onClose: () => void;
  onFormStateChange: (patch: Partial<MonitorSettingsFormState>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const usesFixedDailySchedule =
    monitor.monitorType === "SSL" || monitor.monitorType === "DOMAIN_EXPIRY";

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <div className="grid gap-4 md:grid-cols-2">
        <FloatingLabelInput
          label="Monitor name"
          value={formState.name}
          onChange={(event) => onFormStateChange({ name: event.target.value })}
          maxLength={80}
          required
        />
        <InfoRow
          icon={FileText}
          label="Monitor type"
          value={formatMonitorTypeLabel(monitor.monitorType)}
        />
      </div>

      {monitor.monitorType === "HTTP" || monitor.monitorType === "SSL" ? (
        <FloatingLabelInput
          label="Target URL"
          type="url"
          value={formState.url}
          onChange={(event) => onFormStateChange({ url: event.target.value })}
          required
        />
      ) : null}

      {monitor.monitorType === "DOMAIN_EXPIRY" ? (
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_14rem]">
          <FloatingLabelInput
            label="Domain name"
            value={formState.domainName}
            onChange={(event) => onFormStateChange({ domainName: event.target.value })}
            required
          />
          <SelectField label="Alert threshold">
            <NativeSelect
              value={formState.alertBeforeDays}
              onChange={(event) =>
                onFormStateChange({
                  alertBeforeDays: Number(event.target.value) as DomainAlertBeforeDays,
                })
              }
            >
              {DOMAIN_ALERT_BEFORE_DAYS.map((value) => (
                <option key={value} value={value}>
                  {value} day{value === 1 ? "" : "s"} before
                </option>
              ))}
            </NativeSelect>
          </SelectField>
        </div>
      ) : null}

      {monitor.monitorType === "TCP" ? (
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_8rem_10rem]">
          <FloatingLabelInput
            label="Host"
            value={formState.host}
            onChange={(event) => onFormStateChange({ host: event.target.value })}
            required
          />
          <FloatingLabelInput
            label="Port"
            type="number"
            value={formState.port}
            onChange={(event) => onFormStateChange({ port: event.target.value })}
            min={1}
            max={65535}
            required
          />
          <FloatingLabelInput
            label="Timeout (ms)"
            type="number"
            value={formState.timeout}
            onChange={(event) => onFormStateChange({ timeout: event.target.value })}
            min={1}
          />
        </div>
      ) : null}

      {usesFixedDailySchedule ? (
        <InfoRow icon={Clock3} label="Check cadence" value="Daily" />
      ) : (
        <SelectField label="Check interval">
          <NativeSelect
            value={formState.interval}
            onChange={(event) =>
              onFormStateChange({ interval: Number(event.target.value) as AllowedInterval })
            }
          >
            {ALLOWED_INTERVALS.map((value) => (
              <option key={value} value={value}>
                {formatIntervalLabel(value)}
              </option>
            ))}
          </NativeSelect>
        </SelectField>
      )}

      <label className="flex items-center justify-between gap-4 rounded-[1.35rem] border border-slate-200/80 bg-white/80 px-4 py-4 dark:border-white/8 dark:bg-white/[0.03]">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Show on public status page
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">
            Include this monitor on your public status page when it is enabled.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={formState.isPublic}
          onClick={() => onFormStateChange({ isPublic: !formState.isPublic })}
          className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border transition ${
            formState.isPublic
              ? "border-emerald-500/60 bg-emerald-500/90"
              : "border-slate-300 bg-slate-300 dark:border-white/10 dark:bg-white/10"
          }`}
        >
          <span
            className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-sm transition ${
              formState.isPublic ? "left-[1.45rem]" : "left-0.5"
            }`}
          />
        </button>
      </label>

      <FormActions onClose={onClose}>
        <button
          type="submit"
          disabled={isSavingDetails}
          className="ui-button-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Settings className="h-4 w-4" />
          {isSavingDetails ? "Saving..." : "Save details"}
        </button>
      </FormActions>
    </form>
  );
}

function NotificationsForm({
  formState,
  isSavingNotifications,
  onClose,
  onFormStateChange,
  onSubmit,
}: {
  formState: MonitorSettingsFormState;
  isSavingNotifications: boolean;
  onClose: () => void;
  onFormStateChange: (patch: Partial<MonitorSettingsFormState>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <div className="grid gap-4 md:grid-cols-2">
        <FloatingLabelInput
          label="Alert email"
          type="email"
          value={formState.email}
          onChange={(event) => onFormStateChange({ email: event.target.value })}
          autoComplete="email"
        />
        <FloatingLabelInput
          label="Webhook URL"
          type="url"
          value={formState.webhookUrl}
          onChange={(event) => onFormStateChange({ webhookUrl: event.target.value })}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <InfoRow
          icon={Mail}
          label="Email route"
          value={formState.email.trim() || "No email configured"}
        />
        <InfoRow
          icon={Webhook}
          label="Webhook route"
          value={formState.webhookUrl.trim() || "No webhook configured"}
        />
      </div>

      <FormActions onClose={onClose}>
        <button
          type="submit"
          disabled={isSavingNotifications}
          className="ui-button-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Bell className="h-4 w-4" />
          {isSavingNotifications ? "Saving..." : "Save notifications"}
        </button>
      </FormActions>
    </form>
  );
}

function DangerZone({
  isDeleting,
  monitorName,
  onDelete,
}: {
  isDeleting: boolean;
  monitorName: string;
  onDelete: () => void;
}) {
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const canDelete = deleteConfirmation.trim().toUpperCase() === "DELETE";

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();

        if (canDelete) {
          onDelete();
        }
      }}
    >
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-rose-900 dark:text-rose-100">
              Delete monitor
            </h3>
            <p className="mt-1 break-words text-sm text-rose-700 dark:text-rose-200">
              This permanently removes {monitorName} and its recorded check history.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <FloatingLabelInput
            label="Type DELETE to confirm"
            value={deleteConfirmation}
            onChange={(event) => setDeleteConfirmation(event.target.value)}
            inputClassName="border-rose-300 focus:border-rose-500 dark:border-rose-900/70 dark:focus:border-rose-400"
            labelClassName="peer-focus:text-rose-600 dark:peer-focus:text-rose-300"
          />
          <button
            type="submit"
            disabled={!canDelete || isDeleting}
            className="ui-button-danger inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {isDeleting ? "Deleting..." : "Delete monitor"}
          </button>
        </div>
      </div>
    </form>
  );
}

export default function MonitorSettingsModal({
  activeSection,
  feedbackMessage,
  formState,
  isDeleting,
  isSavingDetails,
  isSavingNotifications,
  monitor,
  onActiveSectionChange,
  onClose,
  onDelete,
  onDetailsSubmit,
  onFormStateChange,
  onNotificationsSubmit,
}: MonitorSettingsModalProps) {
  const activeConfig =
    SECTION_CONFIG.find((item) => item.section === activeSection) ?? SECTION_CONFIG[0];
  const ActiveIcon = activeConfig.icon;
  const monitorName =
    monitor.name?.trim() ||
    monitor.domainName ||
    (monitor.host && monitor.port ? `${monitor.host}:${monitor.port}` : undefined) ||
    monitor.url ||
    "this monitor";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-3 py-4 backdrop-blur-sm dark:bg-black/70"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#1f1f1f] sm:flex-row"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="monitor-settings-title"
      >
        <aside className="shrink-0 border-b border-slate-200 p-3 dark:border-white/10 sm:w-64 sm:border-b-0 sm:border-r">
          <div className="mb-3 flex items-center justify-between gap-3 sm:justify-end">
            <span className="text-sm font-semibold text-slate-900 dark:text-white sm:hidden">
              Settings
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-950 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Close settings"
              title="Close settings"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex gap-2 overflow-x-auto sm:flex-col sm:overflow-visible">
            {SECTION_CONFIG.map((item) => {
              const Icon = item.icon;
              const isActive = item.section === activeSection;

              return (
                <button
                  key={item.section}
                  type="button"
                  onClick={() => onActiveSectionChange(item.section)}
                  className={cn(
                    "flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition sm:w-full",
                    isActive
                      ? "bg-slate-100 text-slate-950 dark:bg-white/10 dark:text-white"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-950 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white",
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="flex min-h-0 flex-1 flex-col">
          <header className="border-b border-slate-200 px-5 py-4 dark:border-white/10 sm:px-6">
            <p className="ui-kicker">{activeConfig.description}</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                <ActiveIcon className="h-5 w-5" />
              </span>
              <h2
                id="monitor-settings-title"
                className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white"
              >
                {activeConfig.title}
              </h2>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            {feedbackMessage ? (
              <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {feedbackMessage}
              </p>
            ) : null}

            {activeSection === "details" ? (
              <DetailsForm
                formState={formState}
                isSavingDetails={isSavingDetails}
                monitor={monitor}
                onClose={onClose}
                onFormStateChange={onFormStateChange}
                onSubmit={onDetailsSubmit}
              />
            ) : null}

            {activeSection === "notifications" ? (
              <NotificationsForm
                formState={formState}
                isSavingNotifications={isSavingNotifications}
                onClose={onClose}
                onFormStateChange={onFormStateChange}
                onSubmit={onNotificationsSubmit}
              />
            ) : null}

            {activeSection === "danger" ? (
              <DangerZone
                isDeleting={isDeleting}
                monitorName={monitorName}
                onDelete={onDelete}
              />
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
