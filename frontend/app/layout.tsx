import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PulsePanel",
  description: "Minimal uptime monitoring dashboard",
};

const themeScript = `
(() => {
  const storageKey = "theme";
  const legacyStorageKey = "pulsepanel-theme";
  try {
    const savedTheme = window.localStorage.getItem(storageKey);
    const legacyTheme = window.localStorage.getItem(legacyStorageKey);
    const theme =
      savedTheme === "light" || savedTheme === "dark" || savedTheme === "system"
        ? savedTheme
        : legacyTheme === "light" || legacyTheme === "dark"
          ? legacyTheme
          : "system";
    const resolvedTheme =
      theme === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : theme;

    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = resolvedTheme;
  } catch (_error) {
    document.documentElement.classList.remove("dark");
    document.documentElement.dataset.theme = "system";
    document.documentElement.style.colorScheme = "light";
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full bg-slate-100 font-sans text-slate-900 transition-colors dark:bg-[#0e0e0e] dark:text-white">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
      </body>
    </html>
  );
}
