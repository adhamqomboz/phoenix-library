"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Password field with a show/hide toggle placed at the inline end (left in RTL, right in LTR). */
const PasswordInput = React.forwardRef<HTMLInputElement, Omit<React.ComponentProps<"input">, "type">>(
  ({ className, ...props }, ref) => {
    const tCommon = useTranslations("common");
    const [visible, setVisible] = React.useState(false);
    const label = visible ? tCommon("hidePassword") : tCommon("showPassword");

    return (
      <div className="phx-password">
        <Input ref={ref} type={visible ? "text" : "password"} className={cn("phx-password-input", className)} {...props} />
        <button
          type="button"
          className="phx-password-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={label}
          aria-pressed={visible}
          aria-controls={props.id}
          title={label}
          disabled={props.disabled}
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";

export { PasswordInput };
