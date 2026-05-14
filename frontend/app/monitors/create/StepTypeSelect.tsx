"use client";

import { Calendar, Globe, Server, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { MonitorType } from "@/lib/api";
import { FloatingLabelInput } from "@/components/ui/floating-label-input";
import type { WizardData } from "./wizard-types";

type TypeCard = {
  type: MonitorType;
  title: string;
  description: string;
  icon: LucideIcon;
};

const TYPE_CARDS: TypeCard[] = [
  {
    type: "HTTP",
    title: "HTTP / HTTPS",
    description: "Check that a website or API endpoint responds correctly.",
    icon: Globe,
  },
  {
    type: "TCP",
    title: "TCP Port",
    description: "Verify that a host and port are open and accepting connections.",
    icon: Server,
  },
  {
    type: "SSL",
    title: "SSL Certificate",
    description: "Track certificate validity and get renewal alerts.",
    icon: ShieldCheck,
  },
  {
    type: "DOMAIN_EXPIRY",
    title: "Domain Expiry",
    description: "Get notified before your domain registration expires.",
    icon: Calendar,
  },
];

type Props = {
  data: WizardData;
  nameError: string | null;
  onChange: (updates: Partial<WizardData>) => void;
};

export default function StepTypeSelect({ data, nameError, onChange }: Props) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="mb-4 text-sm font-medium text-slate-700 dark:text-gray-300">
          What do you want to monitor?
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TYPE_CARDS.map((card) => {
            const Icon = card.icon;
            const isSelected = data.monitorType === card.type;
            return (
              <button
                key={card.type}
                type="button"
                onClick={() => onChange({ monitorType: card.type })}
                className={`flex items-start gap-4 rounded-xl border p-4 text-left transition ${
                  isSelected
                    ? "border-(--accent) bg-(--accent-soft) ring-2 ring-(--accent)/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-[#171717] dark:hover:border-white/20 dark:hover:bg-[#1f1f1f]"
                }`}
              >
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                    isSelected
                      ? "bg-(--accent) text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-gray-300"
                  }`}
                >
                  <Icon size={20} />
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      isSelected ? "text-(--accent)" : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {card.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-gray-400">
                    {card.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <FloatingLabelInput
          type="text"
          label="Monitor name"
          value={data.name}
          onChange={(e) => onChange({ name: e.target.value })}
          error={nameError !== null}
          required
        />
        {nameError ? (
          <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{nameError}</p>
        ) : null}
      </div>
    </div>
  );
}
