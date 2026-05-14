import type { AllowedInterval, DomainAlertBeforeDays, MonitorType } from "@/lib/api";

export type WizardData = {
  monitorType: MonitorType;
  name: string;
  url: string;
  host: string;
  port: string;
  domain: string;
  interval: AllowedInterval;
  timeout: string;
  alertBeforeDays: DomainAlertBeforeDays;
  notifyOnDown: boolean;
  notifyOnRecovery: boolean;
  notifyOnExpiry: boolean;
};

export type TargetFieldErrors = Partial<Record<"url" | "host" | "port" | "domain", string>>;

const domainPattern =
  /^(?=.{1,253}$)(?!-)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export const validateName = (value: string): string | null => {
  if (!value.trim()) return "Enter a monitor name.";
  if (value.trim().length > 80) return "Monitor name must be 80 characters or fewer.";
  return null;
};

export const validateHttpUrl = (value: string): string | null => {
  if (!value.trim()) return "Enter a URL.";
  try {
    const parsed = new URL(value.trim());
    if (!["http:", "https:"].includes(parsed.protocol))
      return "URL must start with http or https.";
  } catch {
    return "Enter a valid URL.";
  }
  return null;
};

export const validateDomain = (value: string): string | null => {
  const v = value.trim().toLowerCase();
  if (!v) return "Enter a domain.";
  if (
    v.includes("://") ||
    v.includes("/") ||
    v.includes("?") ||
    v.includes("#") ||
    v.includes(":") ||
    !domainPattern.test(v)
  )
    return "Enter a valid domain, like example.com.";
  return null;
};

export const validateTcpHost = (value: string): string | null => {
  const v = value.trim().toLowerCase();
  if (!v) return "Enter a host.";
  if (
    v.includes("://") ||
    v.includes("/") ||
    v.includes("?") ||
    v.includes("#") ||
    /\s/.test(v)
  )
    return "Enter a valid host, like example.com.";
  if (v.length > 255) return "Host must be 255 characters or fewer.";
  return null;
};

export const validatePort = (value: string): string | null => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 65535)
    return "Port must be between 1 and 65535.";
  return null;
};

export const validateStep1 = (data: WizardData): string | null => validateName(data.name);

export const validateStep2 = (data: WizardData): TargetFieldErrors | null => {
  if (data.monitorType === "HTTP") {
    const err = validateHttpUrl(data.url);
    return err ? { url: err } : null;
  }

  if (data.monitorType === "TCP") {
    const hostErr = validateTcpHost(data.host);
    const portErr = validatePort(data.port);
    if (hostErr || portErr)
      return {
        ...(hostErr ? { host: hostErr } : {}),
        ...(portErr ? { port: portErr } : {}),
      };
    return null;
  }

  const err = validateDomain(data.domain);
  return err ? { domain: err } : null;
};
