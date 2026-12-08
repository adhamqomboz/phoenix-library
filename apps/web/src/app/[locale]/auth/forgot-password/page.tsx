"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export default function ForgotPasswordPage() {
  const { l } = useLocalized();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const mutation = useMutation({
    mutationFn: () => api("/auth/forgot-password", { method: "POST", body: { email: email.trim() } }),
    onSuccess: () => {
      setSent(true);
      toast.success(
        l(
          "إذا كان البريد مسجلاً لدينا فسيصلك رابط استعادة كلمة المرور.",
          "If that email is registered, a password reset link has been sent.",
        ),
      );
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : l("حدث خطأ", "Request failed")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-border bg-card p-7">
        <h1 className="font-editorial text-2xl fw-bold">{l("استعادة كلمة المرور", "Forgot Password")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {l("أدخل بريدك الإلكتروني لإرسال رابط إعادة تعيين كلمة المرور.", "Enter your email to receive a reset link.")}
        </p>

        {sent ? (
          <div className="mt-6 space-y-4">
            <p className="rounded-lg bg-secondary p-4 text-sm text-foreground">
              {l(
                "تحقق من بريدك الإلكتروني واتبع الرابط الصالح لمدة ساعة واحدة.",
                "Check your inbox and follow the link (valid for 1 hour).",
              )}
            </p>
            <Button asChild variant="outline" className="w-100">
              <Link href="/auth/login">{l("العودة لتسجيل الدخول", "Back to Sign In")}</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="fp-email">{l("البريد الإلكتروني", "Email")}</Label>
              <Input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <Button type="submit" className="w-100" disabled={mutation.isPending}>
              {mutation.isPending ? l("جاري الإرسال...", "Sending...") : l("إرسال رابط الاستعادة", "Send Reset Link")}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
