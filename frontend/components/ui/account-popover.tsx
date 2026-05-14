"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Shield, UserCircle2, LogOut } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  ApiError,
  clearStoredToken,
  fetchUserProfile,
  logoutUser,
  type UserProfile,
} from "@/lib/api";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { cn } from "@/lib/utils";

type AccountPopoverProps = {
  buttonClassName?: string;
  popoverClassName?: string;
};

const getInitials = (profile: UserProfile | null) => {
  const source = profile?.name?.trim() || profile?.email?.trim() || "User";
  const segments = source.split(/\s+/).filter(Boolean);

  if (segments.length === 1) {
    return segments[0].slice(0, 2).toUpperCase();
  }

  return `${segments[0][0] ?? ""}${segments[1][0] ?? ""}`.toUpperCase();
};

export function AccountPopover({
  buttonClassName = "h-10 w-10 rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/8 dark:bg-white/5 dark:text-white dark:hover:bg-white/10",
  popoverClassName = "border border-slate-200 bg-white text-slate-900 dark:border-white/8 dark:bg-[#151515]/96 dark:text-white",
}: AccountPopoverProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    let isActive = true;

    fetchUserProfile()
      .then((user) => {
        if (isActive) {
          setProfile(user);
        }
      })
      .catch((error) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          clearStoredToken();
          router.replace("/login");
        }
      });

    return () => {
      isActive = false;
    };
  }, [router]);

  const initials = useMemo(() => getInitials(profile), [profile]);
  const displayName = profile?.name?.trim() || "Your account";

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Best effort: local logout should still proceed if the server call fails.
    } finally {
      clearStoredToken();
      router.push("/login");
    }
  };

  return (
    <div
      className="relative"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        className={cn(
          "inline-flex items-center justify-center text-sm font-semibold transition",
          buttonClassName,
        )}
        aria-label="Open account menu"
      >
        {initials}
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={cn(
              "absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-[1.6rem] shadow-xl backdrop-blur-sm",
              popoverClassName,
            )}
          >
            <div className="border-b border-slate-200/80 px-5 py-4 dark:border-white/8">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-semibold text-[var(--accent)]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{displayName}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-gray-400">
                    {profile?.email ?? "Loading..."}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-2">
              <Link
                href="/settings"
                className="flex items-center gap-3 rounded-2xl px-3 py-3 text-sm transition hover:bg-slate-100 dark:hover:bg-white/8"
              >
                <UserCircle2 size={16} />
                <span>Account settings</span>
              </Link>

              <Link
                href="/settings#password"
                className="flex items-center gap-3 rounded-2xl px-3 py-3 text-sm transition hover:bg-slate-100 dark:hover:bg-white/8"
              >
                <Shield size={16} />
                <span>Password & security</span>
              </Link>

              <div className="flex items-center justify-between gap-3 rounded-2xl px-3 py-3 text-sm">
                <span className="text-slate-600 dark:text-gray-300">Theme</span>
                <ThemeSwitcher />
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"
              >
                <LogOut size={16} />
                <span>Sign out</span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
