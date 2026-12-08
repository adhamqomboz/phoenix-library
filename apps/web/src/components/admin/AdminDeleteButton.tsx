"use client";

import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLocalized } from "@/lib/use-localized";

/** Icon-only delete with a named target for screen readers and a confirm step: deletes can't be undone. */
export function AdminDeleteButton({ onConfirm, disabled }: { onConfirm: () => void; disabled?: boolean }) {
  const { l } = useLocalized();
  const label = l("حذف", "Delete");
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => {
        if (window.confirm(l("هل تريد الحذف نهائياً؟ لا يمكن التراجع عن هذا الإجراء.", "Delete this permanently? This can't be undone."))) {
          onConfirm();
        }
      }}
    >
      <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
    </Button>
  );
}
