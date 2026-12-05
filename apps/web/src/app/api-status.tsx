"use client";

import { useEffect, useState } from "react";
import type { HealthResponse } from "@phoenix/shared";

type Status = { state: "loading" } | { state: "ok"; data: HealthResponse } | { state: "error"; message: string };

// Calls Express through the Next.js /api rewrite, proving the two apps are wired together.
export function ApiStatus() {
  const [status, setStatus] = useState<Status>({ state: "loading" });

  useEffect(() => {
    fetch("/api/health")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setStatus({ state: "ok", data: (await res.json()) as HealthResponse });
      })
      .catch((err: unknown) => setStatus({ state: "error", message: String(err) }));
  }, []);

  const color = status.state === "ok" ? "#7bc47f" : status.state === "error" ? "#e07a5f" : "#c9b79c";

  return (
    <p style={{ marginTop: 32, padding: "12px 16px", border: `1px solid ${color}`, borderRadius: 8, color }}>
      {status.state === "loading" && "جارٍ الاتصال بالخادم…"}
      {status.state === "ok" && `الخادم يعمل ✓ (منذ ${status.data.uptime} ثانية)`}
      {status.state === "error" && `تعذّر الاتصال بالخادم: ${status.message}`}
    </p>
  );
}
