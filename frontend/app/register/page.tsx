"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FloatingLabelInput } from "@/components/ui/floating-label-input";
import {
  ALLOWED_INTERVALS,
  clearStoredToken,
  createMonitor,
  fetchUserProfile,
  formatIntervalLabel,
  getStoredToken,
  loginUser,
  registerUser,
  setStoredToken,
  type AllowedInterval,
} from "@/lib/api";

const HEARD_ABOUT_OPTIONS = [
  "Friend",
  "Social media",
  "Search engine",
  "Developer community",
  "Other",
] as const;

const ONBOARDING_SOURCE_KEY = "pulsepanel-onboarding-source";

type OnboardingStep = 1 | 2 | 3;

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [heardAboutUs, setHeardAboutUs] = useState<(typeof HEARD_ABOUT_OPTIONS)[number] | "">("");
  const [monitorName, setMonitorName] = useState("");
  const [monitorUrl, setMonitorUrl] = useState("");
  const [interval, setInterval] = useState<AllowedInterval>(60);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const token = getStoredToken();

    if (!token) {
      return;
    }

    fetchUserProfile()
      .then(() => {
        router.replace("/");
      })
      .catch(() => {
        clearStoredToken();
      });
  }, [router]);

  const progressWidth = useMemo(() => `${(step / 3) * 100}%`, [step]);

  const handleAccountSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (password !== confirmPassword) {
      setError("Passwords must match.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      setMessage(null);

      await registerUser({
        name: fullName.trim(),
        email: email.trim(),
        password,
      });

      const loginResult = await loginUser(email.trim(), password);
      setStoredToken(loginResult.token);
      setStep(2);
      setMessage("Your account is ready. Let's make the setup feel personal.");
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Something went wrong.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePersonalization = (nextStep: OnboardingStep, source?: string) => {
    const value = source ?? heardAboutUs;

    if (typeof window !== "undefined" && value) {
      window.localStorage.setItem(ONBOARDING_SOURCE_KEY, value);
    }

    setError(null);
    setMessage("Nice. One last step and your workspace is live.");
    setStep(nextStep);
  };

  const handleMonitorSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = monitorName.trim();
    const trimmedUrl = monitorUrl.trim();

    if (!trimmedName) {
      setError("Please enter a monitor name.");
      return;
    }

    if (!trimmedUrl) {
      setError("Please enter a URL.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      setMessage(null);
      await createMonitor({
        interval,
        monitorType: "HTTP",
        name: trimmedName,
        url: trimmedUrl,
      });
      router.push("/");
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Failed to create monitor.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8 text-slate-900 dark:bg-[#0e0e0e] dark:text-white">
      <div className="ui-panel w-full max-w-5xl overflow-hidden rounded-[2rem]">
        <div className="grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.1fr)]">
          <section className="bg-[linear-gradient(180deg,rgba(15,118,110,0.09),rgba(255,255,255,0))] px-6 py-8 sm:px-8 sm:py-10">
            <p className="ui-kicker">PulsePanel Onboarding</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Professional monitoring, without the heavy setup.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-slate-600 dark:text-gray-300">
              We&apos;ll keep this lightweight: create your account, tell us a little about how you found us, then add the first monitor.
            </p>

            <div className="mt-8 space-y-4">
              {[
                { id: 1, label: "Account", helper: "Create your workspace access." },
                { id: 2, label: "Personalization", helper: "Optional, quick, and skippable." },
                { id: 3, label: "First monitor", helper: "Start tracking your first endpoint." },
              ].map((item) => {
                const isActive = step === item.id;
                const isComplete = step > item.id;

                return (
                  <div
                    key={item.id}
                    className={`rounded-[1.4rem] border px-4 py-4 transition ${
                      isActive
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : isComplete
                          ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                          : "border-slate-200/80 bg-white/70 dark:border-white/10 dark:bg-white/5"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                          isComplete
                            ? "bg-emerald-600 text-white"
                            : isActive
                              ? "bg-[var(--accent)] text-white"
                              : "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-gray-300"
                        }`}
                      >
                        {item.id}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{item.helper}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="px-6 py-8 sm:px-8 sm:py-10">
            <div className="mb-8">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-medium text-slate-600 dark:text-gray-300">
                  Step {step} of 3
                </p>
                <p className="text-sm text-slate-500 dark:text-gray-400">
                  {step === 1 ? "Create account" : step === 2 ? "Optional personalization" : "Create first monitor"}
                </p>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--accent-strong))] transition-all duration-300"
                  style={{ width: progressWidth }}
                />
              </div>
            </div>

            {message ? (
              <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                {message}
              </p>
            ) : null}

            {error ? (
              <p className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            ) : null}

            {step === 1 ? (
              <form className="space-y-5" onSubmit={handleAccountSubmit}>
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                    Create your account
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
                    A few basics and you&apos;ll be ready to set up monitoring.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FloatingLabelInput
                    type="text"
                    label="Full name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    autoComplete="name"
                    containerClassName="sm:col-span-2"
                    required
                  />

                  <FloatingLabelInput
                    type="email"
                    label="Email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    containerClassName="sm:col-span-2"
                    required
                  />

                  <FloatingLabelInput
                    type="password"
                    label="Password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />

                  <FloatingLabelInput
                    type="password"
                    label="Confirm password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="ui-button-primary min-h-12 w-full rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? "Creating account..." : "Create account"}
                </button>
              </form>
            ) : null}

            {step === 2 ? (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                    How did you hear about us?
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
                    Optional, but helpful. We use this to understand what&apos;s working.
                  </p>
                </div>

                <div className="grid gap-3">
                  {HEARD_ABOUT_OPTIONS.map((option) => {
                    const isSelected = heardAboutUs === option;

                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setHeardAboutUs(option);
                          handlePersonalization(3, option);
                        }}
                        className={`rounded-[1.35rem] border px-4 py-4 text-left text-sm font-medium transition ${
                          isSelected
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/8"
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handlePersonalization(3)}
                  className="ui-button-secondary min-h-11 rounded-2xl px-5 text-sm font-semibold"
                >
                  Skip
                </button>
              </div>
            ) : null}

            {step === 3 ? (
              <form className="space-y-5" onSubmit={handleMonitorSubmit}>
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                    Create your first monitor
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
                    Start simple. You can add more monitors and fine-tune alerts once you&apos;re inside.
                  </p>
                </div>

                <div className="grid gap-4">
                  <FloatingLabelInput
                    type="text"
                    label="Monitor name"
                    value={monitorName}
                    onChange={(event) => setMonitorName(event.target.value)}
                    required
                  />

                  <FloatingLabelInput
                    type="url"
                    label="URL"
                    value={monitorUrl}
                    onChange={(event) => setMonitorUrl(event.target.value)}
                    required
                  />

                  <label className="flex flex-col gap-2 text-sm text-slate-700 dark:text-gray-300">
                    <span className="font-medium">Interval</span>
                    <select
                      value={interval}
                      onChange={(event) => setInterval(Number(event.target.value) as AllowedInterval)}
                      className="ui-input min-h-12 rounded-2xl px-4 text-sm text-slate-900 outline-none dark:text-white"
                    >
                      {ALLOWED_INTERVALS.map((value) => (
                        <option key={value} value={value}>
                          {formatIntervalLabel(value)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="ui-button-primary min-h-12 w-full rounded-2xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? "Creating monitor..." : "Create monitor"}
                </button>
              </form>
            ) : null}

            <p className="mt-8 text-sm text-slate-600 dark:text-gray-300">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-slate-950 underline-offset-4 hover:underline dark:text-white">
                Log in
              </Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
