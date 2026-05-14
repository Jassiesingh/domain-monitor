"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ApiError, verifyEmailToken } from "@/lib/api";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const hasToken = token.length > 0;
  const [isLoading, setIsLoading] = useState(hasToken);
  const [message, setMessage] = useState(
    hasToken ? "Verifying your email..." : "This verification link is incomplete.",
  );
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!hasToken) {
      return;
    }

    verifyEmailToken(token)
      .then((result) => {
        setIsSuccess(true);
        setMessage(result.message);
      })
      .catch((error) => {
        setIsSuccess(false);
        setMessage(
          error instanceof ApiError || error instanceof Error
            ? error.message
            : "Unable to verify this email right now.",
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [hasToken, token]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10 text-slate-900 dark:bg-[#0e0e0e] dark:text-white">
      <section className="ui-panel w-full max-w-xl rounded-[2rem] p-8 sm:p-10">
        <p className="ui-kicker">Email verification</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
          {isSuccess ? "You're verified" : "Verification status"}
        </h1>
        <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-gray-300">
          {message}
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href={isSuccess ? "/" : "/login"}
            className="ui-button-primary inline-flex min-h-12 items-center justify-center rounded-2xl px-5 text-sm font-semibold"
          >
            {isSuccess ? "Open dashboard" : "Go to login"}
          </Link>
          {!isLoading && !isSuccess ? (
            <Link
              href="/"
              className="ui-button-secondary inline-flex min-h-12 items-center justify-center rounded-2xl px-5 text-sm font-semibold"
            >
              Back to dashboard
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10 text-slate-600 dark:bg-[#0e0e0e] dark:text-gray-300">
          Loading...
        </main>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
