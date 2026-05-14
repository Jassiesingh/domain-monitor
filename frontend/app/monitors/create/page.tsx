"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  ApiError,
  clearStoredToken,
  createMonitor,
  fetchUserProfile,
  getStoredToken,
} from "@/lib/api";
import WizardStepper from "./WizardStepper";
import StepTypeSelect from "./StepTypeSelect";
import StepTarget from "./StepTarget";
import StepAlerts from "./StepAlerts";
import StepReview from "./StepReview";
import {
  validateStep1,
  validateStep2,
  type TargetFieldErrors,
  type WizardData,
} from "./wizard-types";

const STEP_TITLES = [
  "What are you monitoring?",
  "Where should we check?",
  "How should we alert you?",
  "Ready to go live?",
];

const STEP_SUBTITLES = [
  "Pick the monitor type and give it a name.",
  "Enter the target endpoint and check cadence.",
  "Choose how and when to receive alerts.",
  "Review your setup before creating the monitor.",
];

export default function CreateMonitorPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [data, setData] = useState<WizardData>({
    monitorType: "HTTP",
    name: "",
    url: "",
    host: "",
    port: "443",
    domain: "",
    interval: 300,
    timeout: "5000",
    alertBeforeDays: 30,
    notifyOnDown: true,
    notifyOnRecovery: true,
    notifyOnExpiry: false,
  });
  const [profileEmail, setProfileEmail] = useState("");
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [targetErrors, setTargetErrors] = useState<TargetFieldErrors>({});

  useEffect(() => {
    const token = getStoredToken();

    if (!token) {
      router.replace("/login");
      return;
    }

    setIsAuthenticated(true);

    fetchUserProfile()
      .then((profile) => {
        setProfileEmail(profile.email ?? "");
      })
      .catch((err) => {
        if (
          err instanceof ApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          clearStoredToken();
          router.replace("/login");
        }
      })
      .finally(() => {
        setIsProfileLoading(false);
      });
  }, [router]);

  const update = (updates: Partial<WizardData>) => {
    setData((prev) => ({ ...prev, ...updates }));

    if (updates.name !== undefined) {
      setNameError(null);
    }

    if (
      updates.url !== undefined ||
      updates.host !== undefined ||
      updates.port !== undefined ||
      updates.domain !== undefined
    ) {
      setTargetErrors({});
    }
  };

  const goNext = () => {
    if (step === 0) {
      const err = validateStep1(data);
      if (err) {
        setNameError(err);
        return;
      }
      setNameError(null);
    }

    if (step === 1) {
      const errs = validateStep2(data);
      if (errs) {
        setTargetErrors(errs);
        return;
      }
      setTargetErrors({});
    }

    setStep((s) => s + 1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (step < 3) {
      goNext();
      return;
    }

    const normalizedDomain = data.domain.trim().toLowerCase();
    const normalizedHost = data.host.trim().toLowerCase();
    const isDomainBased =
      data.monitorType === "SSL" || data.monitorType === "DOMAIN_EXPIRY";

    try {
      setIsSubmitting(true);
      setSubmitError(null);

      const created = await createMonitor({
        alertBeforeDays:
          data.monitorType === "DOMAIN_EXPIRY" || data.monitorType === "SSL"
            ? data.alertBeforeDays
            : undefined,
        domainName:
          data.monitorType === "DOMAIN_EXPIRY" ? normalizedDomain : undefined,
        email: profileEmail || undefined,
        host: data.monitorType === "TCP" ? normalizedHost : undefined,
        interval: isDomainBased ? undefined : data.interval,
        monitorType: data.monitorType,
        name: data.name.trim(),
        port: data.monitorType === "TCP" ? Number(data.port) : undefined,
        timeout: data.monitorType === "TCP" ? Number(data.timeout) : undefined,
        url:
          data.monitorType === "HTTP"
            ? new URL(data.url.trim()).toString()
            : data.monitorType === "SSL"
              ? `https://${normalizedDomain}`
              : undefined,
      });

      router.push(
        created.id ? `/monitor/${encodeURIComponent(created.id)}` : "/",
      );
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        clearStoredToken();
        router.replace("/login");
        return;
      }

      setSubmitError(
        err instanceof Error ? err.message : "Failed to create monitor.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isAuthenticated || isProfileLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-[#0e0e0e]">
        <span className="text-slate-500 dark:text-gray-400">Loading...</span>
      </main>
    );
  }

  const isLastStep = step === 3;
  const showExpiryToggle =
    data.monitorType === "SSL" || data.monitorType === "DOMAIN_EXPIRY";

  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="ui-button-secondary inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 text-sm font-semibold"
          >
            <ArrowLeft size={16} />
            Monitoring
          </Link>
          <p className="rounded-full bg-(--accent-soft) px-4 py-2 text-sm font-semibold text-(--accent)">
            Step {step + 1} of 4
          </p>
        </div>

        <section>
          <p className="ui-kicker">New Monitor</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {STEP_TITLES[step]}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
            {STEP_SUBTITLES[step]}
          </p>
        </section>

        <WizardStepper currentStep={step} />

        <form
          className="ui-panel overflow-hidden rounded-3xl"
          noValidate
          onSubmit={handleSubmit}
        >
          <div className="px-5 py-6 sm:px-8 sm:py-8">
            {step === 0 ? (
              <StepTypeSelect data={data} nameError={nameError} onChange={update} />
            ) : null}

            {step === 1 ? (
              <StepTarget data={data} errors={targetErrors} onChange={update} />
            ) : null}

            {step === 2 ? (
              <StepAlerts
                monitorType={data.monitorType}
                profileEmail={profileEmail}
                alertBeforeDays={data.alertBeforeDays}
                notifyOnDown={data.notifyOnDown}
                notifyOnRecovery={data.notifyOnRecovery}
                notifyOnExpiry={data.notifyOnExpiry}
                showExpiryToggle={showExpiryToggle}
                onChange={update}
              />
            ) : null}

            {step === 3 ? (
              <StepReview
                data={data}
                profileEmail={profileEmail}
                isSubmitting={isSubmitting}
                error={submitError}
              />
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 px-5 py-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={isSubmitting}
                className="ui-button-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold disabled:opacity-60"
              >
                <ArrowLeft size={16} />
                Back
              </button>
            ) : (
              <Link
                href="/"
                className="ui-button-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold"
              >
                <ArrowLeft size={16} />
                Cancel
              </Link>
            )}

            {!isLastStep ? (
              <button
                type="submit"
                className="ui-button-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold"
              >
                Next
                <ArrowRight size={16} />
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </AppShell>
  );
}
