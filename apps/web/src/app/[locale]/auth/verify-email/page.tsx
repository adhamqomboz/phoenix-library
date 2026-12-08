"use client";

import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { useLocalized } from "@/lib/use-localized";

export default function VerifyEmailPage() {
  const { l } = useLocalized();
  const { me, reload } = useAuth();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<"idle" | "verifying" | "success" | "error">(token ? "verifying" : "idle");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    api("/auth/verify-email", { method: "POST", body: { token } })
      .then(() => {
        if (!active) return;
        setStatus("success");
        void reload();
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(err instanceof ApiError ? err.message : "");
      });
    return () => {
      active = false;
    };
  }, [token, reload]);

  const resendMutation = useMutation({
    mutationFn: (targetEmail: string) =>
      api("/auth/resend-verification", { method: "POST", body: { email: targetEmail } }),
    onSuccess: () => toast.success(l("تم إرسال رابط تأكيد جديد إلى بريدك.", "A new verification link was sent.")),
    onError: (err) => toast.error(err instanceof ApiError ? err.message : l("تعذّر الإرسال", "Failed to resend")),
  });

  const handleResend = (e: FormEvent) => {
    e.preventDefault();
    const targetEmail = (me?.user.email ?? email).trim();
    if (!targetEmail) return;
    resendMutation.mutate(targetEmail);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-border bg-card p-7 text-center">
        <h1 className="font-editorial text-2xl fw-bold">{l("تأكيد البريد الإلكتروني", "Email Verification")}</h1>
        <div className="mt-4 text-sm text-muted-foreground">
          {status === "verifying" && <p>{l("جاري التحقق من الرابط...", "Verifying your link...")}</p>}
          {status === "success" && (
            <p className="text-status-available fw-medium">
              {l("تم تأكيد بريدك الإلكتروني بنجاح!", "Your email address has been verified!")}
            </p>
          )}
          {status === "error" && (
            <p className="text-destructive">{message || l("الرابط غير صالح أو منتهي الصلاحية.", "Link is invalid or expired.")}</p>
          )}
          {status === "idle" && (
            <p>{l("استخدم الرابط المرسل إلى بريدك الإلكتروني لتأكيد الحساب.", "Use the link sent to your email to verify.")}</p>
          )}
        </div>

        <div className="mt-6 d-flex flex-col gap-3">
          {status !== "success" && (!me || !me.user.emailVerified) && (
            <form onSubmit={handleResend} className="d-flex flex-col gap-2">
              {!me && (
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={l("أدخل بريدك الإلكتروني لإعادة الإرسال", "Enter your email to resend")}
                  required
                  autoComplete="email"
                />
              )}
              <Button type="submit" variant="outline" disabled={resendMutation.isPending}>
                {l("إعادة إرسال رابط التأكيد", "Resend verification link")}
              </Button>
            </form>
          )}
          <Button asChild>
            <Link href={me ? "/reader" : "/auth/login"}>
              {me ? l("الذهاب إلى لوحة القارئ", "Go to Reader Dashboard") : l("تسجيل الدخول", "Sign In")}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
