"use client";

import { AlertCircle, Inbox, Loader2, RotateCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useLocalized } from "@/lib/use-localized";

type QueryLike = { isPending: boolean; isError: boolean; refetch: () => unknown };

/**
 * Loading / error / empty feedback for an admin list. Renders nothing once rows exist.
 * Pass `colSpan` when it sits inside a <tbody>, so it renders as a full-width row.
 */
export function AdminListState({
  query,
  count,
  empty,
  colSpan,
}: {
  query: QueryLike;
  count: number;
  empty: string;
  colSpan?: number;
}) {
  const { l } = useLocalized();
  if (count > 0 && !query.isError) return null;

  let body: ReactNode;
  if (query.isPending) {
    body = (
      <p role="status" className="d-flex items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        {l("جارٍ التحميل…", "Loading…")}
      </p>
    );
  } else if (query.isError) {
    body = (
      <div role="alert" className="d-flex flex-wrap items-center justify-center gap-3">
        <span className="d-inline-flex items-center gap-2 text-destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {l("تعذّر تحميل البيانات.", "Couldn't load this list.")}
        </span>
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          {l("إعادة المحاولة", "Try again")}
        </Button>
      </div>
    );
  } else {
    body = (
      <p className="d-flex items-center justify-center gap-2 text-muted-foreground">
        <Inbox className="h-4 w-4" aria-hidden="true" />
        {empty}
      </p>
    );
  }

  if (colSpan) {
    return (
      <tr>
        <td colSpan={colSpan} className="p-6 text-center text-sm">
          {body}
        </td>
      </tr>
    );
  }
  return <div className="p-6 text-center text-sm">{body}</div>;
}
