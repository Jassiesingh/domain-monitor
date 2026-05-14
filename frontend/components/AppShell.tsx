"use client";

import type { ReactNode } from "react";
import AppSidebar from "@/components/AppSidebar";
import { AccountPopover } from "@/components/ui/account-popover";
import { NotificationPopover } from "@/components/ui/notification-popover";

type AppShellProps = {
  children: ReactNode;
};

export default function AppShell({ children }: AppShellProps) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 transition-colors dark:bg-[#0e0e0e] dark:text-white">
      <div className="grid min-h-screen w-full lg:grid-cols-[290px_minmax(0,1fr)]">
        <AppSidebar />
        <section className="min-w-0 px-4 py-4 lg:px-6 xl:px-8">
          <div className="mb-4 flex justify-end gap-3">
            <NotificationPopover
              buttonClassName="h-10 w-10 rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-none hover:bg-slate-50 dark:border-white/8 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
              popoverClassName="border border-slate-200 bg-white text-slate-900 backdrop-blur-sm dark:border-white/8 dark:bg-[#151515]/96 dark:text-white"
              textColor="text-slate-900 dark:text-white"
              hoverBgColor="hover:bg-slate-100 dark:hover:bg-white/8"
              dividerColor="divide-slate-200 dark:divide-white/8"
              headerBorderColor="border-slate-200 dark:border-white/8"
            />
            <AccountPopover />
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}
