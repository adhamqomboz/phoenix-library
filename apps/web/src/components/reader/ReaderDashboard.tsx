"use client";

import type {
  EventRegistrationItem,
  FavoriteItem,
  LoanItem,
  MeResponse,
  NotificationItem,
  PublicSettings,
  ReservationItem,
} from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BookMarked, Calendar, CheckCheck, Heart, LogOut, RefreshCw, Trash2, User } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { useLocalized } from "@/lib/use-localized";

function ProfileForm({ me }: { me: MeResponse }) {
  const { l } = useLocalized();
  const { reload, logout } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState(me.profile.fullName);
  const [phone, setPhone] = useState(me.profile.phone);
  const [bio, setBio] = useState(me.profile.bio);
  const [preferredLanguage, setPreferredLanguage] = useState<"ar" | "en">(me.profile.preferredLanguage);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const saveProfile = useMutation({
    mutationFn: () =>
      api<MeResponse>("/me/profile", {
        method: "PATCH",
        body: { fullName: fullName.trim(), phone: phone.trim(), bio: bio.trim(), preferredLanguage },
      }),
    onSuccess: async () => {
      await reload();
      toast.success(l("تم تحديث بيانات ملفك الشخصي", "Profile updated"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("فشل التحديث", "Update failed")),
  });

  const changePassword = useMutation({
    mutationFn: () =>
      api("/auth/change-password", {
        method: "POST",
        body: { ...(me.user.hasPassword ? { currentPassword } : {}), newPassword },
      }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      toast.success(l("تم تغيير كلمة المرور بنجاح", "Password updated"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("فشل تغيير كلمة المرور", "Failed")),
  });

  const resendVerify = useMutation({
    mutationFn: () => api("/auth/resend-verification", { method: "POST", body: { email: me.user.email } }),
    onSuccess: () => toast.success(l("تم إرسال رابط التأكيد إلى بريدك", "Verification link sent")),
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("فشل الإرسال", "Failed")),
  });

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveProfile.mutate();
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    changePassword.mutate();
  };

  return (
    <div className="space-y-6">
      {!me.user.emailVerified && (
        <div className="d-flex flex-wrap items-center justify-content-between gap-3 rounded-xl border border-gold/50 bg-secondary/70 p-4 text-sm">
          <span>
            {l(
              "بريدك الإلكتروني غير مؤكّد بعد. أكّد بريدك لتلقي تنبيهات الإعارة والحجوزات.",
              "Your email address is not verified yet.",
            )}
          </span>
          <Button size="sm" variant="outline" onClick={() => resendVerify.mutate()} disabled={resendVerify.isPending}>
            {l("إعادة إرسال رابط التأكيد", "Resend verification")}
          </Button>
        </div>
      )}

      <form onSubmit={handleProfileSubmit} className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-editorial text-xl fw-bold">{l("البيانات الشخصية", "Personal Profile")}</h2>
        <div className="d-grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="pr-name">{l("الاسم الكامل", "Full Name")}</Label>
            <Input id="pr-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="pr-phone">{l("رقم الهاتف", "Phone")}</Label>
            <Input id="pr-phone" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" />
          </div>
          <div>
            <Label htmlFor="pr-lang">{l("اللغة المفضلة للإشعارات", "Preferred Language")}</Label>
            <select
              id="pr-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as "ar" | "en")}
              className="h-9 w-100 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="pr-bio">{l("نبذة مختصرة", "Bio")}</Label>
            <Textarea id="pr-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} />
          </div>
        </div>
        <Button type="submit" disabled={saveProfile.isPending}>
          {saveProfile.isPending ? l("جاري الحفظ...", "Saving...") : l("حفظ التغييرات", "Save Changes")}
        </Button>
      </form>

      <form onSubmit={handlePasswordSubmit} className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-editorial text-xl fw-bold">{l("الأمان وكلمة المرور", "Security & Password")}</h2>
        <div className="d-grid gap-4 sm:grid-cols-2">
          {me.user.hasPassword && (
            <div>
              <Label htmlFor="pw-cur">{l("كلمة المرور الحالية", "Current Password")}</Label>
              <PasswordInput
                id="pw-cur"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
          )}
          <div>
            <Label htmlFor="pw-new">{l("كلمة المرور الجديدة (8 أحرف فأكثر)", "New Password (8+ chars)")}</Label>
            <PasswordInput
              id="pw-new"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="d-flex flex-wrap items-center justify-content-between gap-3">
          <Button type="submit" variant="outline" disabled={changePassword.isPending}>
            {l("تحديث كلمة المرور", "Update Password")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={async () => {
              await logout(true);
              router.replace("/");
              router.refresh();
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{l("تسجيل الخروج من كل الأجهزة", "Sign out of all devices")}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}

export function ReaderDashboard() {
  const { l, date } = useLocalized();
  const { me, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (!loading && !me) {
      router.replace("/auth/login?next=/reader");
    }
  }, [loading, me, router]);

  const { data: settings } = useQuery({
    queryKey: ["public_settings"],
    queryFn: () => api<PublicSettings>("/settings/public"),
  });

  const { data: reservations = [] } = useQuery({
    queryKey: ["my_reservations"],
    enabled: Boolean(me),
    queryFn: () => api<ReservationItem[]>("/me/reservations"),
  });

  const { data: loans = [] } = useQuery({
    queryKey: ["my_loans"],
    enabled: Boolean(me),
    queryFn: () => api<LoanItem[]>("/me/loans"),
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ["my_favorites"],
    enabled: Boolean(me),
    queryFn: () => api<FavoriteItem[]>("/me/favorites"),
  });

  const { data: myEvents = [] } = useQuery({
    queryKey: ["my_events"],
    enabled: Boolean(me),
    queryFn: () => api<EventRegistrationItem[]>("/me/events"),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["my_notifications"],
    enabled: Boolean(me),
    queryFn: () => api<NotificationItem[]>("/me/notifications"),
  });

  const cancelRes = useMutation({
    mutationFn: (id: string) => api(`/reservations/${id}/cancel`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my_reservations"] });
      toast.success(l("تم إلغاء الحجز", "Reservation cancelled"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر الإلغاء", "Failed")),
  });

  const renewLoan = useMutation({
    mutationFn: (id: string) => api(`/loans/${id}/renew`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my_loans"] });
      toast.success(l("تم تجديد مدة الإعارة بنجاح!", "Loan renewed successfully!"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر التجديد", "Renewal failed")),
  });

  const removeFav = useMutation({
    mutationFn: (bookId: string) => api(`/me/favorites/${bookId}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["my_favorites"] }),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api(`/me/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["my_notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => api("/me/notifications/read-all", { method: "PATCH" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["my_notifications"] }),
  });

  if (loading || !me) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-xl bg-secondary" />
      </div>
    );
  }

  const maxRenewals = settings?.max_renewals?.count ?? 2;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const statusPill = (s: string) => {
    const map: Record<string, { ar: string; en: string; cls: string }> = {
      pending: { ar: "قيد المراجعة", en: "Pending", cls: "phx-badge-neutral" },
      approved: { ar: "جاهز للاستلام", en: "Approved", cls: "phx-badge-success" },
      checked_out: { ar: "مستعار", en: "Checked Out", cls: "phx-badge-primary" },
      active: { ar: "نشطة", en: "Active", cls: "phx-badge-success" },
      overdue: { ar: "متأخرة", en: "Overdue", cls: "phx-badge-danger" },
      returned: { ar: "مُرجعة", en: "Returned", cls: "phx-badge-neutral" },
      cancelled: { ar: "ملغاة", en: "Cancelled", cls: "phx-badge-danger" },
      confirmed: { ar: "مؤكد", en: "Confirmed", cls: "phx-badge-success" },
    };
    const item = map[s] ?? { ar: s, en: s, cls: "phx-badge-neutral" };
    return <span className={`phx-badge ${item.cls}`}>{l(item.ar, item.en)}</span>;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl fw-bold sm:text-4xl">
            {l(`أهلاً، ${me.profile.fullName || "قارئ العنقاء"}`, `Welcome, ${me.profile.fullName || "Reader"}`)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{me.user.email}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/catalog">{l("تصفح الكتب للحجز", "Browse Catalog")}</Link>
        </Button>
      </div>

      <Tabs defaultValue="loans" className="mt-8">
        <TabsList className="d-flex h-auto flex-wrap justify-content-start gap-1">
          <TabsTrigger value="loans" className="gap-1.5">
            <BookMarked className="h-4 w-4" />
            {l("الإعارات والحجوزات", "Loans & Reservations")}
          </TabsTrigger>
          <TabsTrigger value="favorites" className="gap-1.5">
            <Heart className="h-4 w-4" />
            {l("المفضلة", "Favorites")} ({favorites.length})
          </TabsTrigger>
          <TabsTrigger value="events" className="gap-1.5">
            <Calendar className="h-4 w-4" />
            {l("فعالياتي", "My Events")} ({myEvents.length})
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-1.5">
            <Bell className="h-4 w-4" />
            {l("الإشعارات", "Notifications")} {unreadCount > 0 ? `(${unreadCount})` : ""}
          </TabsTrigger>
          <TabsTrigger value="profile" className="gap-1.5">
            <User className="h-4 w-4" />
            {l("الملف الشخصي", "Profile")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="loans" className="mt-6 space-y-8">
          <section className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-editorial text-xl fw-bold">{l("طلبات الحجز", "Book Reservations")}</h2>
            {reservations.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{l("لا توجد حجوزات حالياً.", "No reservations yet.")}</p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {reservations.map((r) => (
                  <div key={r.id} className="d-flex flex-wrap align-items-center justify-content-between gap-3 py-3 text-sm">
                    <div>
                      <Link href={`/catalog/${r.book.slug}`} className="fw-semibold hover:text-primary">
                        {l(r.book.titleAr, r.book.titleEn)}
                      </Link>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {r.copy.inventoryCode} · {date(r.requestedAt)} · {statusPill(r.status)}
                      </p>
                    </div>
                    {(r.status === "pending" || r.status === "approved") && (
                      <Button size="sm" variant="outline" onClick={() => cancelRes.mutate(r.id)} disabled={cancelRes.isPending}>
                        {l("إلغاء الحجز", "Cancel")}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-editorial text-xl fw-bold">{l("الإعارات النشطة وسجل الاستعارة", "Active Loans & History")}</h2>
            {loans.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{l("لا توجد إعارات مسجلة بعد.", "No borrowing history yet.")}</p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {loans.map((loan) => {
                  const overdue = loan.status === "overdue" || (loan.status === "active" && new Date(loan.dueDate).getTime() <= now);
                  const renewable = loan.status === "active" && !overdue && loan.renewalCount < maxRenewals;
                  return (
                    <div key={loan.id} className="d-flex flex-wrap align-items-center justify-content-between gap-3 py-3 text-sm">
                      <div>
                        <Link href={`/catalog/${loan.book.slug}`} className="fw-semibold hover:text-primary">
                          {l(loan.book.titleAr, loan.book.titleEn)}
                        </Link>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {loan.copy.inventoryCode} · {l("تاريخ الإرجاع:", "Due:")} {date(loan.dueDate)} ·{" "}
                          {statusPill(overdue ? "overdue" : loan.status)}
                        </p>
                      </div>
                      {renewable && (
                        <Button size="sm" variant="outline" onClick={() => renewLoan.mutate(loan.id)} disabled={renewLoan.isPending}>
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{l("تجديد الإعارة", "Renew")}</span>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </TabsContent>

        <TabsContent value="favorites" className="mt-6 rounded-xl border border-border bg-card p-6">
          <h2 className="font-editorial text-xl fw-bold">{l("قائمة المفضلة", "Saved Books")}</h2>
          {favorites.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{l("لم تضف كتباً إلى المفضلة بعد.", "No saved books yet.")}</p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {favorites.map((fav) => (
                <div key={fav.bookId} className="d-flex items-center justify-content-between gap-3 py-3 text-sm">
                  <div>
                    <Link href={`/catalog/${fav.book.slug}`} className="fw-semibold hover:text-primary">
                      {l(fav.book.titleAr, fav.book.titleEn)}
                    </Link>
                    <p className="text-xs text-muted-foreground">{l(fav.book.authorNameAr, fav.book.authorNameEn)}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => removeFav.mutate(fav.bookId)} aria-label={l("إزالة", "Remove")}>
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="events" className="mt-6 rounded-xl border border-border bg-card p-6">
          <h2 className="font-editorial text-xl fw-bold">{l("الفعاليات المسجّل فيها", "Registered Events")}</h2>
          {myEvents.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{l("لم تسجل في أي فعالية بعد.", "No event registrations yet.")}</p>
          ) : (
            <div className="mt-4 divide-y divide-border">
              {myEvents.map((reg) => (
                <div key={reg.id} className="d-flex flex-wrap items-center justify-content-between gap-3 py-3 text-sm">
                  <div>
                    <Link href={`/events/${reg.event.slug}`} className="fw-semibold hover:text-primary">
                      {l(reg.event.titleAr, reg.event.titleEn)}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {date(reg.event.eventDate)} · {l(reg.event.locationAr, reg.event.locationEn)}
                    </p>
                  </div>
                  {statusPill(reg.status)}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="notifications" className="mt-6 rounded-xl border border-border bg-card p-6">
          <div className="d-flex items-center justify-content-between gap-3">
            <h2 className="font-editorial text-xl fw-bold">{l("الإشعارات", "Notifications")}</h2>
            {unreadCount > 0 && (
              <Button size="sm" variant="outline" onClick={() => markAllRead.mutate()}>
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                <span>{l("تعليم الكل كمقروء", "Mark all read")}</span>
              </Button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{l("لا توجد إشعارات.", "No notifications.")}</p>
          ) : (
            <div className="mt-4 space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`d-flex items-start justify-content-between gap-3 rounded-lg border p-4 text-sm ${
                    n.isRead ? "border-border bg-background" : "border-primary/40 bg-secondary/60"
                  }`}
                >
                  <div>
                    <p className="fw-semibold">{l(n.titleAr, n.titleEn)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{l(n.bodyAr, n.bodyEn)}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{date(n.createdAt)}</p>
                  </div>
                  {!n.isRead && (
                    <Button size="sm" variant="ghost" onClick={() => markRead.mutate(n.id)}>
                      {l("قرأت", "Mark read")}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="profile" className="mt-6">
          <ProfileForm key={me.user.id} me={me} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
