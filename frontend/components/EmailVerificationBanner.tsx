"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Mail, X } from "lucide-react";
import {
  ApiError,
  resendVerificationEmail,
} from "@/lib/api";

const BANNER_DISMISS_KEY = "pulsepanel-verification-banner-dismissed-token";

type EmailVerificationBannerProps = {
  authToken: string;
  isVerified: boolean;
};

export default function EmailVerificationBanner({
  authToken,
  isVerified,
}: EmailVerificationBannerProps) {
  const [isDismissed, setIsDismissed] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const dismissedToken = window.sessionStorage.getItem(BANNER_DISMISS_KEY);
    setIsDismissed(dismissedToken === authToken);
  }, [authToken]);

  const isVisible = useMemo(
    () => Boolean(authToken) && !isVerified && !isDismissed,
    [authToken, isDismissed, isVerified],
  );

  const handleDismiss = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(BANNER_DISMISS_KEY, authToken);
    }

    setIsDismissed(true);
  };

  const handleResend = async () => {
    try {
      setIsResending(true);
      setError(null);
      const result = await resendVerificationEmail();
      setMessage(result.message);
    } catch (resendError) {
      setError(
        resendError instanceof ApiError || resendError instanceof Error
          ? resendError.message
          : "Failed to resend the verification email.",
      );
    } finally {
      setIsResending(false);
    }
  };

  if (!isVisible) {
    return null;
  }

  return (
    <section className="overflow-hidden rounded-[1.6rem] border border-amber-200/80 bg-[linear-gradient(135deg,rgba(251,191,36,0.18),rgba(255,255,255,0.92))] shadow-[0_18px_40px_rgba(15,23,42,0.08)] dark:border-amber-400/20 dark:bg-[linear-gradient(135deg,rgba(251,191,36,0.12),rgba(19,19,19,0.96))]">
      <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 gap-3">
          <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:bg-amber-300/10 dark:text-amber-200">
            <Mail size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Verify your email to enable downtime alerts and secure your account.
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-gray-300">
              We&apos;ll keep reminding you each time you sign in until verification is complete.
            </p>

            {message ? (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 size={14} />
                {message}
              </p>
            ) : null}

            {error ? (
              <p className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row md:pl-4">
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending}
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-amber-300/80 bg-white/85 px-4 text-sm font-semibold text-amber-900 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 dark:border-amber-200/15 dark:bg-white/8 dark:text-amber-100 dark:hover:bg-white/12"
          >
            {isResending ? "Sending..." : "Resend verification email"}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-transparent px-4 text-sm font-medium text-slate-700 transition hover:bg-white/60 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/6"
          >
            <X size={16} />
            Dismiss
          </button>
        </div>
      </div>
    </section>
  );
}
