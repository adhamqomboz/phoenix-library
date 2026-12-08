"use client";

import type { MeResponse } from "@phoenix/shared";
import { DirectionProvider } from "@radix-ui/react-direction";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { AuthProvider } from "@/lib/auth";

export function Providers({
  initialMe,
  dir,
  children,
}: {
  initialMe: MeResponse | null;
  /** Radix primitives (Tabs, Accordion…) default to LTR and stamp dir="ltr" on their root unless told otherwise. */
  dir: "rtl" | "ltr";
  children: ReactNode;
}) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } }),
  );
  return (
    <DirectionProvider dir={dir}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider initialMe={initialMe}>{children}</AuthProvider>
      </QueryClientProvider>
    </DirectionProvider>
  );
}
