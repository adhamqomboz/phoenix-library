"use client";

import type { MeResponse } from "@phoenix/shared";
import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Photo } from "@/components/ui/Photo";
import { Link, useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { phoenixMedia } from "@/lib/phoenix-media";
import { useLocalized } from "@/lib/use-localized";

export default function LoginPage() {
  const { l } = useLocalized();
  const { setMe } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const oauthError = searchParams.get("error");
  // Sent by the API outside production only, to make a failed Google callback diagnosable.
  const oauthDetail = process.env.NODE_ENV === "production" ? null : searchParams.get("detail");
  const [formError, setFormError] = useState<string | null>(() => {
    switch (oauthError) {
      case "google_unavailable":
        return l("تسجيل الدخول عبر Google غير متاح حالياً. استخدم البريد وكلمة المرور.", "Google sign-in isn't available right now. Use your email and password.");
      case "google_state":
        return l("انتهت صلاحية محاولة الدخول عبر Google. حاول مرة أخرى.", "The Google sign-in attempt expired. Please try again.");
      case "account_disabled":
        return l("هذا الحساب معطّل. تواصل مع إدارة المكتبة.", "This account has been disabled. Please contact the library.");
      case "google_cancelled":
        return l("أُلغي تسجيل الدخول عبر Google.", "Google sign-in was cancelled.");
      case "google_failed":
        return l("تعذّر تسجيل الدخول عبر Google. حاول مرة أخرى.", "Google sign-in failed. Please try again.");
      default:
        return null;
    }
  });

  const loginMutation = useMutation({
    mutationFn: () => api<MeResponse>("/auth/login", { method: "POST", body: { email, password } }),
    onSuccess: (me) => {
      setFormError(null);
      setNeedsVerification(false);
      setMe(me);
      toast.success(l("تم تسجيل الدخول بنجاح!", "Signed in successfully!"));
      const isStaff = me.roles.includes("admin") || me.roles.includes("librarian");
      const fallback = isStaff ? "/admin" : "/reader";
      const target = nextPath && nextPath.startsWith("/") ? nextPath.replace(/^\/(ar|en)(?=\/|$)/, "") || "/" : fallback;
      router.replace(target);
      router.refresh();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        const msg = l(
          "يرجى تأكيد بريدك الإلكتروني أولاً قبل تسجيل الدخول.",
          "Please verify your email address before signing in.",
        );
        setNeedsVerification(true);
        setFormError(msg);
        toast.error(msg);
        return;
      }
      setNeedsVerification(false);
      const msg = err instanceof ApiError ? err.message : l("تعذّر تسجيل الدخول", "Sign in failed");
      setFormError(msg);
      toast.error(msg);
    },
  });

  const resendMutation = useMutation({
    mutationFn: () => api("/auth/resend-verification", { method: "POST", body: { email: email.trim() } }),
    onSuccess: () =>
      toast.success(l("تم إرسال رابط تأكيد جديد إلى بريدك.", "A new verification link was sent to your email.")),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : l("تعذّر إعادة الإرسال", "Failed to resend")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNeedsVerification(false);
    loginMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="d-grid overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:grid-cols-12">
        <div className="relative hidden min-h-[420px] lg:col-span-5 lg:block">
          <Photo
            src={phoenixMedia.emblemWall.url}
            alt={l(phoenixMedia.emblemWall.altAr, phoenixMedia.emblemWall.altEn)}
            className="h-100 w-100 object-cover"
            sizes="400px"
            loading="eager"
          />
          <div className="event-card-scrim absolute inset-0" />
          <div className="absolute inset-x-6 bottom-6 text-espresso-foreground">
            <p className="text-xs fw-semibold text-gold">{l("من بين الركام، تنهض المعرفة", "From the Rubble, Knowledge Rises")}</p>
            <h2 className="font-editorial mt-1 text-2xl fw-bold">{l("بوابة القراء", "Readers Sanctuary")}</h2>
          </div>
        </div>

        <div className="p-7 sm:p-10 lg:col-span-7">
          <h1 className="font-editorial text-3xl fw-bold">{l("تسجيل الدخول", "Sign In")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {l("ادخل لحجز الكتب ومتابعة إعاراتك وفعالياتك.", "Sign in to reserve books, track loans, and manage events.")}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {formError && (
              <div role="alert" className="phx-badge-danger rounded-lg border border-destructive/40 p-3 text-sm">
                <p>{formError}</p>
                {needsVerification && email.trim() && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => resendMutation.mutate()}
                    disabled={resendMutation.isPending}
                  >
                    {resendMutation.isPending
                      ? l("جاري الإرسال...", "Sending...")
                      : l("إعادة إرسال رابط التأكيد", "Resend verification email")}
                  </Button>
                )}
                {oauthDetail && formError && oauthError && (
                  <p dir="ltr" className="mt-1 text-xs opacity-75">
                    {oauthDetail}
                  </p>
                )}
              </div>
            )}
            <div>
              <Label htmlFor="login-email">{l("البريد الإلكتروني", "Email")}</Label>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            <div>
              <div className="d-flex items-center justify-content-between">
                <Label htmlFor="login-password">{l("كلمة المرور", "Password")}</Label>
                <Link href="/auth/forgot-password" className="text-xs text-primary hover:underline">
                  {l("نسيت كلمة المرور؟", "Forgot password?")}
                </Link>
              </div>
              <PasswordInput
                id="login-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <Button type="submit" className="w-100" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? l("جاري الدخول...", "Signing in...") : l("دخول", "Sign In")}
            </Button>
          </form>

          <div className="mt-4">
            <GoogleSignInButton label={l("المتابعة باستخدام Google", "Continue with Google")} next={nextPath} />
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {l("ليس لديك حساب؟ ", "New to Phoenix Library? ")}
            <Link href="/auth/register" className="fw-medium text-primary hover:underline">
              {l("أنشئ حساب قارئ مجاني", "Create a free account")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
