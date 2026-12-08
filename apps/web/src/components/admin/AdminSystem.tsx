"use client";

import {
  APP_ROLES,
  type AdminAuditLogItem,
  type AdminSiteSettings,
  type AdminUserItem,
  type AppRole,
  type Paginated,
} from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AdminListState } from "@/components/admin/AdminListState";
import { roleLabel } from "@/components/admin/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export function AdminUsersPanel() {
  const { l } = useLocalized();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");

  const usersQuery = useQuery({
    queryKey: ["admin_users", q],
    queryFn: () => api<Paginated<AdminUserItem>>(`/admin/users?limit=50${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`),
  });
  const { data } = usersQuery;

  const toggleStatus = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api(`/admin/users/${id}/status`, { method: "PATCH", body: { isActive } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_users"] });
      toast.success(l("تم تحديث حالة الحساب", "Account status updated"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const updateRoles = useMutation({
    mutationFn: ({ id, roles }: { id: string; roles: AppRole[] }) =>
      api(`/admin/users/${id}/roles`, { method: "PATCH", body: { roles } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_users"] });
      toast.success(l("تم تحديث الصلاحيات", "Roles updated"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  return (
    <div className="space-y-4">
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={l("بحث بالبريد أو الاسم...", "Search email or name...")}
        aria-label={l("بحث بالبريد أو الاسم...", "Search email or name...")}
        className="w-64"
      />
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        <AdminListState query={usersQuery} count={data?.data.length ?? 0} empty={l("لا يوجد مستخدمون مطابقون.", "No matching users.")} />
        {(data?.data ?? []).map((u) => (
          <div key={u.id} className="d-flex flex-wrap items-center justify-content-between gap-3 p-4 text-sm">
            <div>
              <p className="fw-medium">{u.fullName || u.email}</p>
              <p className="text-xs text-muted-foreground">
                {u.email} · {u.isActive ? l("نشط", "Active") : l("معطّل", "Disabled")}
              </p>
            </div>
            <div className="d-flex flex-wrap items-center gap-3">
              {APP_ROLES.map((role) => {
                const checked = u.roles.includes(role);
                return (
                  <label key={role} className="d-inline-flex items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked ? u.roles.filter((r) => r !== role) : [...u.roles, role];
                        if (next.length > 0) updateRoles.mutate({ id: u.id, roles: next });
                      }}
                    />
                    <span>{roleLabel(role, l)}</span>
                  </label>
                );
              })}
              <Button
                size="sm"
                variant={u.isActive ? "outline" : "default"}
                onClick={() => toggleStatus.mutate({ id: u.id, isActive: !u.isActive })}
              >
                {u.isActive ? l("تعطيل", "Disable") : l("تفعيل", "Activate")}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsEditor({ initial }: { initial: AdminSiteSettings }) {
  const { l } = useLocalized();
  const queryClient = useQueryClient();
  const [days, setDays] = useState(String(initial.borrowing_duration_days.days));
  const [maxRenewals, setMaxRenewals] = useState(String(initial.max_renewals.count));
  const [maxLoans, setMaxLoans] = useState(String(initial.max_active_loans.count));
  const [pickupDays, setPickupDays] = useState(String(initial.reservation_pickup_days.days));
  const [donationUrl, setDonationUrl] = useState(initial.official_donation_url.url);
  const [instagramUrl, setInstagramUrl] = useState(initial.instagram_url.url);
  const [contactEmail, setContactEmail] = useState(initial.contact_info.email);
  const [hoursAr, setHoursAr] = useState(initial.contact_info.working_hours_ar);
  const [hoursEn, setHoursEn] = useState(initial.contact_info.working_hours_en);
  const [locationAr, setLocationAr] = useState(initial.contact_info.location_ar);
  const [locationEn, setLocationEn] = useState(initial.contact_info.location_en);

  const save = useMutation({
    mutationFn: () =>
      api("/admin/settings", {
        method: "PATCH",
        body: {
          borrowing_duration_days: { days: Number(days) },
          max_renewals: { count: Number(maxRenewals) },
          max_active_loans: { count: Number(maxLoans) },
          reservation_pickup_days: { days: Number(pickupDays) },
          official_donation_url: { url: donationUrl.trim() },
          instagram_url: { url: instagramUrl.trim() },
          contact_info: {
            email: contactEmail.trim(),
            working_hours_ar: hoursAr.trim(),
            working_hours_en: hoursEn.trim(),
            location_ar: locationAr.trim(),
            location_en: locationEn.trim(),
          },
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_settings"] });
      toast.success(l("تم حفظ إعدادات الموقع", "Settings saved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="d-grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label htmlFor="sys-f1">{l("مدة الإعارة (أيام)", "Loan Duration (days)")}</Label>
          <Input id="sys-f1" type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f2">{l("الحد الأقصى للتجديد", "Max Renewals")}</Label>
          <Input id="sys-f2" type="number" min={0} value={maxRenewals} onChange={(e) => setMaxRenewals(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f3">{l("الحد الأقصى للإعارات النشطة", "Max Active Loans")}</Label>
          <Input id="sys-f3" type="number" min={1} value={maxLoans} onChange={(e) => setMaxLoans(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f4">{l("مهلة استلام الحجز (أيام)", "Pickup Window (days)")}</Label>
          <Input id="sys-f4" type="number" min={1} value={pickupDays} onChange={(e) => setPickupDays(e.target.value)} />
        </div>
      </div>

      <div className="d-grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sys-f5">{l("رابط التبرع الرسمي", "Official Donation URL")}</Label>
          <Input id="sys-f5" type="url" value={donationUrl} onChange={(e) => setDonationUrl(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f6">{l("رابط Instagram", "Instagram URL")}</Label>
          <Input id="sys-f6" type="url" value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f7">{l("بريد التواصل", "Contact Email")}</Label>
          <Input id="sys-f7" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
        </div>
        <div />
        <div>
          <Label htmlFor="sys-f8">{l("ساعات العمل (عربي)", "Working Hours (Ar)")}</Label>
          <Input dir="rtl" id="sys-f8" value={hoursAr} onChange={(e) => setHoursAr(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f9">{l("ساعات العمل (إنجليزي)", "Working Hours (En)")}</Label>
          <Input dir="ltr" id="sys-f9" value={hoursEn} onChange={(e) => setHoursEn(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f10">{l("العنوان (عربي)", "Location (Ar)")}</Label>
          <Input dir="rtl" id="sys-f10" value={locationAr} onChange={(e) => setLocationAr(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sys-f11">{l("العنوان (إنجليزي)", "Location (En)")}</Label>
          <Input dir="ltr" id="sys-f11" value={locationEn} onChange={(e) => setLocationEn(e.target.value)} />
        </div>
      </div>

      <Button type="submit" disabled={save.isPending}>
        {l("حفظ الإعدادات", "Save Settings")}
      </Button>
    </form>
  );
}

export function AdminSettingsPanel() {
  const settingsQuery = useQuery({
    queryKey: ["admin_settings"],
    queryFn: () => api<AdminSiteSettings>("/admin/settings"),
  });
  const { data } = settingsQuery;
  if (settingsQuery.isError) return <AdminListState query={settingsQuery} count={0} empty="" />;
  if (!data) return <div className="h-40 animate-pulse rounded-xl bg-secondary" aria-busy="true" />;
  return <SettingsEditor initial={data} />;
}

export function AdminAuditLogsPanel() {
  const { l, date } = useLocalized();
  const [q, setQ] = useState("");
  const logsQuery = useQuery({
    queryKey: ["admin_audit_logs", q],
    queryFn: () =>
      api<Paginated<AdminAuditLogItem>>(`/admin/audit-logs?limit=50${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`),
  });
  const { data } = logsQuery;

  return (
    <div className="space-y-4">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={l("بحث في السجل...", "Search audit logs...")} aria-label={l("بحث في السجل...", "Search audit logs...")} className="w-64" />
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        <AdminListState query={logsQuery} count={data?.data.length ?? 0} empty={l("لا توجد سجلات بعد.", "No audit entries yet.")} />
        {(data?.data ?? []).map((log) => (
          <div key={log.id} className="p-3 text-xs d-flex flex-wrap items-center justify-content-between gap-2">
            <div>
              <span className="fw-semibold text-primary">{log.action}</span> · {log.entityType}{" "}
              {log.entityId ? `(${log.entityId})` : ""}
              <span className="ms-2 text-muted-foreground">{log.actorEmail ?? "system"}</span>
            </div>
            <span className="text-muted-foreground">{date(log.createdAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
