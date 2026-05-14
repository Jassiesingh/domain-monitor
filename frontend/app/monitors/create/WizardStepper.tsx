"use client";

import { Check } from "lucide-react";

const STEPS = ["Type & Name", "Target", "Alerts", "Review"] as const;

type Props = {
  currentStep: number;
};

export default function WizardStepper({ currentStep }: Props) {
  return (
    <>
      {/* Mobile: compact progress text */}
      <div className="flex items-center justify-between sm:hidden">
        <span className="text-sm text-slate-500 dark:text-gray-400">
          Step {currentStep + 1} of {STEPS.length}
        </span>
        <span className="text-sm font-semibold text-slate-950 dark:text-white">
          {STEPS[currentStep]}
        </span>
      </div>

      {/* Desktop: full horizontal stepper */}
      <div className="hidden sm:flex sm:items-start">
        {STEPS.map((label, index) => {
          const isDone = index < currentStep;
          const isCurrent = index === currentStep;
          const isLast = index === STEPS.length - 1;

          return (
            <div key={label} className={`flex items-start ${isLast ? "" : "flex-1"}`}>
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors ${
                    isDone
                      ? "border-(--accent) bg-(--accent) text-white"
                      : isCurrent
                        ? "border-(--accent) bg-white text-(--accent) dark:bg-[#0e0e0e]"
                        : "border-slate-300 bg-white text-slate-400 dark:border-white/20 dark:bg-[#0e0e0e] dark:text-gray-500"
                  }`}
                >
                  {isDone ? <Check size={14} /> : index + 1}
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    isCurrent
                      ? "text-slate-950 dark:text-white"
                      : isDone
                        ? "text-(--accent)"
                        : "text-slate-400 dark:text-gray-500"
                  }`}
                >
                  {label}
                </span>
              </div>

              {!isLast ? (
                <div
                  className={`mx-2 mt-4 h-px flex-1 transition-colors ${
                    isDone ? "bg-(--accent)" : "bg-slate-200 dark:bg-white/10"
                  }`}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </>
  );
}
