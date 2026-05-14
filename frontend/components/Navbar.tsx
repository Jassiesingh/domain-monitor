"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearStoredToken, logoutUser } from "@/lib/api";

type NavbarProps = {
  title?: string;
};

type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "pulsepanel-theme";
const LIGHT_LABEL = "Light";
const DARK_LABEL = "Dark";

const getInitialTheme = (): ThemeMode => {
  if (typeof window === "undefined") {
    return "light";
  }

  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  return savedTheme === "dark" ? "dark" : "light";
};

export default function Navbar({ title = "PulsePanel" }: NavbarProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = theme === "dark";

    root.classList.toggle("dark", isDark);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const handleThemeToggle = () => {
    setTheme((currentTheme) => (currentTheme === "light" ? "dark" : "light"));
  };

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
    <header className="ui-panel rounded-[1.75rem] px-6 py-4 backdrop-blur">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/"
          className="flex items-center gap-3 text-lg font-semibold tracking-tight text-slate-950 dark:text-white"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
            PM
          </span>
          {title}
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleThemeToggle}
            className="ui-button-secondary inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-medium"
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
          >
            Theme: {theme === "light" ? DARK_LABEL : LIGHT_LABEL}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="ui-button-primary inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-semibold"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
