import type { Metadata, ReactNode } from "react";

export const metadata: Metadata = {
  title: "System Status | PulsePanel",
  description: "Real-time status of our services.",
  openGraph: {
    title: "System Status | PulsePanel",
    description: "Real-time status of our services.",
  },
};

export default function StatusLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
