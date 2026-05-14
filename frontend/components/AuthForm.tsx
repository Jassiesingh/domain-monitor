"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { FloatingLabelInput } from "@/components/ui/floating-label-input";

type AuthFormProps = {
  title: string;
  description: string;
  submitLabel: string;
  footerText: string;
  footerLinkLabel: string;
  footerHref: string;
  onSubmit: (values: { email: string; password: string }) => Promise<void>;
};

export default function AuthForm({
  title,
  description,
  submitLabel,
  footerText,
  footerLinkLabel,
  footerHref,
  onSubmit,
}: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({ email: email.trim(), password });
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Something went wrong.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 shadow-sm transition-colors dark:border-gray-800 dark:bg-[#131313]">
      <div className="mb-8">
        <p className="text-sm font-medium uppercase tracking-[0.28em] text-slate-500 dark:text-gray-400">
          Uptime Monitoring
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
          {title}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-gray-300">{description}</p>
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <FloatingLabelInput
          type="email"
          label="Email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        <FloatingLabelInput
          type="password"
          label="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
        />

        {error ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 min-h-12 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200 dark:disabled:bg-gray-600 dark:disabled:text-gray-300"
        >
          {isSubmitting ? "Please wait..." : submitLabel}
        </button>
      </form>

      <p className="mt-6 text-sm text-slate-600 dark:text-gray-300">
        {footerText}{" "}
        <Link href={footerHref} className="font-medium text-slate-950 underline-offset-4 hover:underline dark:text-white">
          {footerLinkLabel}
        </Link>
      </p>
    </div>
  );
}
