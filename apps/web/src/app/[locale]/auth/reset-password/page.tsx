"use client";

import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Link, useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export default function ResetPasswordPage() {
  const { l } = useLocalized();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");

  const mutation = useMutation({
    mutationFn: () => api("/auth/reset-password", { method: "POST", body: { token, password } }),
    onSuccess: () => {
      toast.success(l("تم تحديث كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.", "Password updated! You can sign in now."));
      router.replace("/auth/login");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : l("الرابط غير صالح أو منتهٍ", "Invalid or expired link")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-border bg-card p-7">
        <h1 className="font-editorial text-2xl fw-bold">{l("تعيين كلمة مرور جديدة", "Set New Password")}</h1>
        {!token ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-destructive">{l("رابط الاستعادة مفقود أو غير صالح.", "Reset token is missing or invalid.")}</p>
            <Button asChild variant="outline">
              <Link href="/auth/forgot-password">{l("اطلب رابطاً جديداً", "Request a new link")}</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="rp-pass">{l("كلمة المرور الجديدة (8 أحرف على الأقل)", "New Password (8+ characters)")}</Label>
              <PasswordInput
                id="rp-pass"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-100" disabled={mutation.isPending}>
              {mutation.isPending ? l("جاري الحفظ...", "Saving...") : l("حفظ كلمة المرور", "Save Password")}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
