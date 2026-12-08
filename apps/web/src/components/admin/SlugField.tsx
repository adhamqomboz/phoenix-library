"use client";

import { Wand2 } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalized } from "@/lib/use-localized";

/** Same rule the API enforces (packages/shared/src/schemas/admin.ts → slugField). */
const SLUG_PATTERN = "[a-z0-9]+(-[a-z0-9]+)*";

/** "Men in the Sun!" → "men-in-the-sun" */
export function toSlug(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

/**
 * The URL-name field ("slug") in plain words: what it is, a live preview of the address it makes,
 * and a one-click suggestion from the English title. The suggestion is offered only while the field
 * is empty: changing the address of a published item would break links to it.
 */
export function SlugField({
  id,
  value,
  onChange,
  basePath,
  suggestFrom,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Public path the item lives under, e.g. "/catalog". Omit when the item has no page of its own. */
  basePath?: string;
  /** Usually the English title; enables the "generate" button. */
  suggestFrom?: string;
}) {
  const { l } = useLocalized();
  const hintId = useId();
  const suggestion = suggestFrom ? toSlug(suggestFrom) : "";
  const preview = value || "…";

  return (
    <div>
      <Label htmlFor={id}>{l("رابط الصفحة *", "Page address *")}</Label>
      <div className="d-flex gap-2">
        <Input
          id={id}
          dir="ltr"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          pattern={SLUG_PATTERN}
          title={l(
            "أحرف إنجليزية صغيرة وأرقام، والكلمات مفصولة بشرطة (-)",
            "Lowercase English letters and numbers, words separated by hyphens (-)",
          )}
          placeholder="men-in-the-sun"
          aria-describedby={hintId}
          autoComplete="off"
          spellCheck={false}
        />
        {suggestion && !value && (
          <Button type="button" variant="outline" size="sm" className="h-9 flex-shrink-0" onClick={() => onChange(suggestion)}>
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            {l("من العنوان الإنجليزي", "From English title")}
          </Button>
        )}
      </div>
      <p id={hintId} className="mt-1 text-xs text-muted-foreground">
        {basePath ? (
          <>
            {l("يظهر في رابط الصفحة: ", "Appears in the page link: ")}
            <span dir="ltr" className="fw-medium text-foreground">
              {basePath}/{preview}
            </span>
            {l(" — أحرف إنجليزية صغيرة وأرقام وشرطات فقط.", " — lowercase English letters, numbers and hyphens only.")}
          </>
        ) : (
          l(
            "اسم مختصر بالإنجليزية يميّز هذا العنصر — أحرف صغيرة وأرقام وشرطات فقط.",
            "A short English name that identifies this item — lowercase letters, numbers and hyphens only.",
          )
        )}
      </p>
    </div>
  );
}
