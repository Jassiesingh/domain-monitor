"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type FloatingLabelInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "placeholder"
> & {
  label: string;
  error?: boolean;
  containerClassName?: string;
  inputClassName?: string;
  labelClassName?: string;
  trailingAdornment?: React.ReactNode;
};

const FloatingLabelInput = React.forwardRef<HTMLInputElement, FloatingLabelInputProps>(
  (
    {
      className,
      containerClassName,
      error = false,
      id,
      inputClassName,
      label,
      labelClassName,
      trailingAdornment,
      type = "text",
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className={cn("group relative min-w-0", containerClassName)}>
        <input
          id={inputId}
          ref={ref}
          type={type}
          placeholder=" "
          aria-invalid={error || undefined}
          className={cn(
            "peer ui-input min-h-14 w-full rounded-xl px-4 pb-3 pt-5 text-sm text-slate-900 outline-none dark:text-white",
            "border-slate-300 bg-white shadow-none",
            "focus:border-slate-950 focus:shadow-none dark:border-gray-700 dark:bg-[#131313] dark:focus:border-white",
            trailingAdornment ? "pr-14" : "",
            error
              ? "border-rose-300 focus:border-rose-500 dark:border-rose-900/70 dark:focus:border-rose-400"
              : "",
            inputClassName,
            className,
          )}
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cn(
            "pointer-events-none absolute left-3 top-0 z-10 -translate-y-1/2 rounded-md bg-white px-1 text-xs font-medium text-slate-500 transition-all duration-200 ease-out dark:bg-[#131313] dark:text-gray-400",
            "peer-placeholder-shown:left-4 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:bg-transparent peer-placeholder-shown:px-0 peer-placeholder-shown:text-[15px] peer-placeholder-shown:font-normal",
            "peer-focus:left-3 peer-focus:top-0 peer-focus:-translate-y-1/2 peer-focus:bg-white peer-focus:px-1 peer-focus:text-xs peer-focus:font-medium peer-focus:text-blue-600 dark:peer-focus:bg-[#131313] dark:peer-focus:text-blue-400",
            "peer-not-placeholder-shown:left-3 peer-not-placeholder-shown:top-0 peer-not-placeholder-shown:-translate-y-1/2 peer-not-placeholder-shown:bg-white peer-not-placeholder-shown:px-1 peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:font-medium dark:peer-not-placeholder-shown:bg-[#131313]",
            error
              ? "peer-focus:text-rose-600 dark:peer-focus:text-rose-300"
              : "",
            labelClassName,
          )}
        >
          {label}
        </label>
        {trailingAdornment ? (
          <div className="absolute inset-y-0 right-3 flex items-center">
            {trailingAdornment}
          </div>
        ) : null}
      </div>
    );
  },
);

FloatingLabelInput.displayName = "FloatingLabelInput";

export { FloatingLabelInput };
