import type { Metadata } from "next";
import type { ReactNode } from "react";

// Temporary root layout for phase 0. Phase 3.1 replaces it with app/[locale]/layout.tsx
// (next-intl, RTL/LTR, Bootstrap and the legacy design CSS).

export const metadata: Metadata = {
  title: "مكتبة العنقاء — Phoenix Library",
  description: "من بين الركام، تنهض المعرفة",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#1c1410", color: "#f3e9dc" }}>
        {children}
      </body>
    </html>
  );
}
