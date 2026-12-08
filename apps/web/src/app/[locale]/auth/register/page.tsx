"use client";

import type { RegisterResponse } from "@phoenix/shared";
import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Photo } from "@/components/ui/Photo";
import { Link } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { phoenixMedia } from "@/lib/phoenix-media";
import { useLocalized } from "@/lib/use-localized";

export default function RegisterPage() {
  const { locale, l } = useLocalized();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const registerMutation = useMutation({
    mutationFn: () =>
      api<RegisterResponse>("/auth/register", {
        method: "POST",
        body: {
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          preferredLanguage: locale === "en" ? "en" : "ar",
        },
      }),
    onSuccess: (res) => {
      setFormError(null);
      setRegisteredEmail(res.email);
      toast.success(
        l(
          "تم إنشاء حسابك! أرسلنا رابط تأكيد إلى بريدك الإلكتروني.",
          "Account created! We sent a verification link to your email.",
        ),
      );
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : l("تعذّر إنشاء الحساب", "Registration failed");
      setFormError(msg);
      toast.error(msg);
    },
  });

  const resendMutation = useMutation({
    mutationFn: (targetEmail: string) =>
      api("/auth/resend-verification", { method: "POST", body: { email: targetEmail } }),
    onSuccess: () =>
      toast.success(l("تم إعادة إرسال رابط التأكيد إلى بريدك.", "Verification link sent to your email.")),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : l("تعذّر إعادة الإرسال", "Failed to resend")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    registerMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="d-grid overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:grid-cols-12">
        <div className="relative hidden min-h-[420px] lg:col-span-5 lg:block">
          <Photo
            src={phoenixMedia.shelvesDesk.url}
            alt={l(phoenixMedia.shelvesDesk.altAr, phoenixMedia.shelvesDesk.altEn)}
            className="h-100 w-100 object-cover"
            sizes="400px"
            loading="eager"
          />
          <div className="event-card-scrim absolute inset-0" />
          <div className="absolute inset-x-6 bottom-6 text-espresso-foreground">
            <p className="text-xs fw-semibold text-gold">{l("عضوية مجانية للجميع", "Free Community Membership")}</p>
            <h2 className="font-editorial mt-1 text-2xl fw-bold">{l("انضم إلى قرّاء العنقاء", "Join Phoenix Readers")}</h2>
          </div>
        </div>

        <div className="p-7 sm:p-10 lg:col-span-7">
          <h1 className="font-editorial text-3xl fw-bold">{l("إنشاء حساب قارئ", "Create Reader Account")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {l("احجز الكتب واستعر مجاناً وتابع الفعاليات.", "Reserve books for free lending and register for events.")}
          </p>

          {registeredEmail ? (
            <div className="mt-6 space-y-4 rounded-xl border border-border bg-secondary/40 p-5 text-sm">
              <p className="fw-medium text-foreground">
                {l(
                  "أرسلنا رابط تأكيد إلى بريدك الإلكتروني:",
                  "We sent a verification link to your email:",
                )}
              </p>
              <p dir="ltr" className="fw-semibold text-primary">
                {registeredEmail}
              </p>
              <p className="text-muted-foreground">
                {l(
                  "يرجى فتح الرابط في رسالتك لتفعيل الحساب، وبعدها يمكنك تسجيل الدخول.",
                  "Please open the link in your email to activate your account before signing in.",
                )}
              </p>
              <div className="d-flex flex-wrap gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => resendMutation.mutate(registeredEmail)}
                  disabled={resendMutation.isPending}
                >
                  {resendMutation.isPending
                    ? l("جاري الإرسال...", "Sending...")
                    : l("إعادة إرسال رابط التأكيد", "Resend verification link")}
                </Button>
                <Button asChild>
                  <Link href="/auth/login">{l("الذهاب لتسجيل الدخول", "Go to Sign In")}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {formError && (
                  <div role="alert" className="phx-badge-danger rounded-lg border border-destructive/40 p-3 text-sm">
                    {formError}
                  </div>
                )}
                <div>
                  <Label htmlFor="reg-name">{l("الاسم الكامل *", "Full Name *")}</Label>
                  <Input id="reg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
                </div>
                <div>
                  <Label htmlFor="reg-email">{l("البريد الإلكتروني *", "Email *")}</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
                <div>
                  <Label htmlFor="reg-pass">{l("كلمة المرور (8 أحرف على الأقل) *", "Password (8+ characters) *")}</Label>
                  <PasswordInput
                    id="reg-pass"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                  />
                </div>
                <Button type="submit" className="w-100" disabled={registerMutation.isPending}>
                  {registerMutation.isPending ? l("جاري الإنشاء...", "Creating...") : l("إنشاء الحساب", "Create Account")}
                </Button>
              </form>

              <div className="mt-4">
                <GoogleSignInButton label={l("التسجيل باستخدام Google", "Continue with Google")} />
              </div>
            </>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {l("لديك حساب بالفعل؟ ", "Already have an account? ")}
            <Link href="/auth/login" className="fw-medium text-primary hover:underline">
              {l("سجّل الدخول", "Sign In")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
