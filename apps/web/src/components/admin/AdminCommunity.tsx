"use client";

import {
  ARTICLE_KINDS,
  EVENT_STATUSES,
  PARTNER_STATUSES,
  type AdminEventRegistrationItem,
  type AdminPartnerItem,
  type Article,
  type EventItem,
  type Paginated,
} from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { CsvExportButton } from "@/components/admin/CsvExportButton";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { AdminDeleteButton } from "@/components/admin/AdminDeleteButton";
import { AdminListState } from "@/components/admin/AdminListState";
import { SlugField } from "@/components/admin/SlugField";
import { enumLabel } from "@/components/admin/labels";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

type AdminEventRow = EventItem & { imagePublicId?: string | null };
type AdminArticleRow = Article & { published: boolean; imagePublicId?: string | null };

export function AdminEventsPanel() {
  const { l, date } = useLocalized();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Partial<AdminEventRow> | null>(null);
  const [regEventId, setRegEventId] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["admin_events"],
    queryFn: () => api<Paginated<AdminEventRow>>("/admin/events?limit=50"),
  });
  const { data } = eventsQuery;

  const { data: registrations = [] } = useQuery({
    queryKey: ["admin_event_regs", regEventId],
    enabled: Boolean(regEventId),
    queryFn: () => api<AdminEventRegistrationItem[]>(`/admin/events/${regEventId}/registrations`),
  });

  const save = useMutation({
    mutationFn: (payload: Partial<AdminEventRow>) =>
      payload.id
        ? api(`/admin/events/${payload.id}`, { method: "PATCH", body: payload })
        : api("/admin/events", { method: "POST", body: payload }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["admin_events"] });
      toast.success(l("تم حفظ الفعالية", "Event saved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/admin/events/${id}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin_events"] }),
  });

  const toggleAttend = useMutation({
    mutationFn: ({ id, attended }: { id: string; attended: boolean }) =>
      api(`/admin/event-registrations/${id}`, { method: "PATCH", body: { attended } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin_event_regs", regEventId] }),
  });

  return (
    <div className="space-y-4">
      <div className="d-flex justify-content-between">
        <CsvExportButton resource="events" />
        <Button
          size="sm"
          onClick={() =>
            setEditing({
              slug: "",
              titleAr: "",
              titleEn: "",
              category: "reading_circle",
              descriptionAr: "",
              descriptionEn: "",
              eventDate: new Date(Date.now() + 7 * 86_400_000).toISOString(),
              locationAr: "مكتبة العنقاء — غزة",
              locationEn: "Phoenix Library — Gaza",
              capacity: 30,
              status: "upcoming",
              imageUrl: null,
              imagePublicId: null,
            })
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{l("إضافة فعالية", "Add Event")}</span>
        </Button>
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        <AdminListState query={eventsQuery} count={data?.data.length ?? 0} empty={l("لا توجد فعاليات بعد.", "No events yet.")} />
        {(data?.data ?? []).map((ev) => (
          <div key={ev.id} className="d-flex flex-wrap items-center justify-content-between gap-3 p-4 text-sm">
            <div>
              <p className="fw-medium">{l(ev.titleAr, ev.titleEn)}</p>
              <p className="text-xs text-muted-foreground">
                {date(ev.eventDate)} · {ev.registeredCount}/{ev.capacity} · {enumLabel(ev.status, l)}
              </p>
            </div>
            <div className="d-flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setRegEventId(ev.id)}>
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{l("المسجلون", "Registrants")}</span>
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(ev)}>
                {l("تعديل", "Edit")}
              </Button>
              <AdminDeleteButton onConfirm={() => remove.mutate(ev.id)} disabled={remove.isPending} />
            </div>
          </div>
        ))}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-editorial">{l("بيانات الفعالية", "Event Details")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="space-y-3"
            >
              <div className="d-grid gap-3 sm:grid-cols-2">
                <SlugField
                  id="com-f1"
                  value={editing.slug ?? ""}
                  onChange={(slug) => setEditing({ ...editing, slug })}
                  basePath="/events"
                  suggestFrom={editing.titleEn ?? ""}
                />
                <div>
                  <Label htmlFor="com-f2">{l("التصنيف", "Category")}</Label>
                  <Input id="com-f2" value={editing.category ?? "workshop"} onChange={(e) => setEditing({ ...editing, category: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="com-f3">{l("العنوان (عربي) *", "Title (Ar) *")}</Label>
                  <Input dir="rtl" id="com-f3" value={editing.titleAr ?? ""} onChange={(e) => setEditing({ ...editing, titleAr: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="com-f4">{l("العنوان (إنجليزي) *", "Title (En) *")}</Label>
                  <Input dir="ltr" id="com-f4" value={editing.titleEn ?? ""} onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="com-f5">{l("تاريخ الفعالية (ISO)", "Event Date (ISO)")}</Label>
                  <Input id="com-f5" value={editing.eventDate ?? ""} onChange={(e) => setEditing({ ...editing, eventDate: e.target.value })} required />
                </div>
                <div>
                  <Label>{l("السعة / الحالة", "Capacity / Status")}</Label>
                  <div className="d-flex gap-2">
                    <Input
                      type="number"
                      min={1}
                      aria-label={l("السعة", "Capacity")}
                      value={editing.capacity ?? 30}
                      onChange={(e) => setEditing({ ...editing, capacity: Number(e.target.value) })}
                    />
                    <select
                      aria-label={l("الحالة", "Status")}
                      value={editing.status ?? "upcoming"}
                      onChange={(e) => setEditing({ ...editing, status: e.target.value as (typeof EVENT_STATUSES)[number] })}
                      className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    >
                      {EVENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {enumLabel(s, l)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="com-f6">{l("المكان (عربي)", "Location (Ar)")}</Label>
                  <Input dir="rtl" id="com-f6" value={editing.locationAr ?? ""} onChange={(e) => setEditing({ ...editing, locationAr: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="com-f7">{l("المكان (إنجليزي)", "Location (En)")}</Label>
                  <Input dir="ltr" id="com-f7" value={editing.locationEn ?? ""} onChange={(e) => setEditing({ ...editing, locationEn: e.target.value })} />
                </div>
              </div>
              <div className="d-grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="com-f8">{l("الوصف (عربي)", "Description (Ar)")}</Label>
                  <Textarea dir="rtl" id="com-f8" value={editing.descriptionAr ?? ""} onChange={(e) => setEditing({ ...editing, descriptionAr: e.target.value })} rows={3} />
                </div>
                <div>
                  <Label htmlFor="com-f9">{l("الوصف (إنجليزي)", "Description (En)")}</Label>
                  <Textarea dir="ltr" id="com-f9" value={editing.descriptionEn ?? ""} onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })} rows={3} />
                </div>
              </div>
              <ImageUploadField
                label={l("صورة الفعالية", "Event Image")}
                folder="events"
                url={editing.imageUrl ?? null}
                publicId={editing.imagePublicId ?? null}
                onChange={({ url, publicId }) => setEditing({ ...editing, imageUrl: url, imagePublicId: publicId })}
              />
              <div className="d-flex justify-content-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  {l("إلغاء", "Cancel")}
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {l("حفظ", "Save")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(regEventId)} onOpenChange={(o) => !o && setRegEventId(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-editorial">{l("قائمة المسجلين", "Event Registrants")}</DialogTitle>
          </DialogHeader>
          <div className="divide-y divide-border">
            {registrations.map((r) => (
              <div key={r.id} className="d-flex items-center justify-content-between py-3 text-sm">
                <div>
                  <p className="fw-medium">{r.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.email} {r.phone ? `· ${r.phone}` : ""}
                  </p>
                </div>
                <label className="d-inline-flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={r.attended}
                    onChange={(e) => toggleAttend.mutate({ id: r.id, attended: e.target.checked })}
                  />
                  <span>{l("حضر", "Attended")}</span>
                </label>
              </div>
            ))}
            {registrations.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">{l("لا يوجد مسجلون بعد.", "No registrants yet.")}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminArticlesPanel() {
  const { l, date } = useLocalized();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Partial<AdminArticleRow> | null>(null);

  const articlesQuery = useQuery({
    queryKey: ["admin_articles"],
    queryFn: () => api<Paginated<AdminArticleRow>>("/admin/articles?limit=50"),
  });
  const { data } = articlesQuery;

  const save = useMutation({
    mutationFn: (payload: Partial<AdminArticleRow>) =>
      payload.id
        ? api(`/admin/articles/${payload.id}`, { method: "PATCH", body: payload })
        : api("/admin/articles", { method: "POST", body: payload }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["admin_articles"] });
      toast.success(l("تم الحفظ", "Saved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/admin/articles/${id}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin_articles"] }),
  });

  return (
    <div className="space-y-4">
      <div className="d-flex justify-content-between">
        <CsvExportButton resource="articles" />
        <Button
          size="sm"
          onClick={() =>
            setEditing({
              slug: "",
              kind: "article",
              titleAr: "",
              titleEn: "",
              excerptAr: "",
              excerptEn: "",
              contentAr: "",
              contentEn: "",
              authorNameAr: "",
              authorNameEn: "",
              imageUrl: null,
              imagePublicId: null,
              audioUrl: null,
              published: true,
            })
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{l("إضافة مقال / بودكاست", "Add Article / Podcast")}</span>
        </Button>
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        <AdminListState query={articlesQuery} count={data?.data.length ?? 0} empty={l("لا توجد مقالات أو حلقات بعد.", "No articles or episodes yet.")} />
        {(data?.data ?? []).map((a) => (
          <div key={a.id} className="d-flex items-center justify-content-between gap-3 p-4 text-sm">
            <div>
              <p className="fw-medium">{l(a.titleAr, a.titleEn)}</p>
              <p className="text-xs text-muted-foreground">
                {enumLabel(a.kind, l)} · {date(a.publishedAt)} · {a.published ? l("منشور", "Published") : l("مسودة", "Draft")}
              </p>
            </div>
            <div className="d-flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setEditing(a)}>
                {l("تعديل", "Edit")}
              </Button>
              <AdminDeleteButton onConfirm={() => remove.mutate(a.id)} disabled={remove.isPending} />
            </div>
          </div>
        ))}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-editorial">{l("مقال / حلقة بودكاست", "Article / Podcast")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="space-y-3"
            >
              <div className="d-grid gap-3 sm:grid-cols-2">
                <SlugField
                  id="com-f10"
                  value={editing.slug ?? ""}
                  onChange={(slug) => setEditing({ ...editing, slug })}
                  basePath="/journal"
                  suggestFrom={editing.titleEn ?? ""}
                />
                <div>
                  <Label htmlFor="com-f11">{l("النوع", "Kind")}</Label>
                  <select id="com-f11"
                    value={editing.kind ?? "article"}
                    onChange={(e) => setEditing({ ...editing, kind: e.target.value as (typeof ARTICLE_KINDS)[number] })}
                    className="h-9 w-100 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {ARTICLE_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {enumLabel(k, l)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="com-f12">{l("العنوان (عربي) *", "Title (Ar) *")}</Label>
                  <Input dir="rtl" id="com-f12" value={editing.titleAr ?? ""} onChange={(e) => setEditing({ ...editing, titleAr: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="com-f13">{l("العنوان (إنجليزي) *", "Title (En) *")}</Label>
                  <Input dir="ltr" id="com-f13" value={editing.titleEn ?? ""} onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="com-f14">{l("الكاتب (عربي)", "Author (Ar)")}</Label>
                  <Input dir="rtl" id="com-f14" value={editing.authorNameAr ?? ""} onChange={(e) => setEditing({ ...editing, authorNameAr: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="com-f15">{l("الكاتب (إنجليزي)", "Author (En)")}</Label>
                  <Input dir="ltr" id="com-f15" value={editing.authorNameEn ?? ""} onChange={(e) => setEditing({ ...editing, authorNameEn: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="com-f16">{l("رابط الصوت (للبودكاست)", "Audio URL")}</Label>
                  <Input id="com-f16" value={editing.audioUrl ?? ""} onChange={(e) => setEditing({ ...editing, audioUrl: e.target.value || null })} />
                </div>
                <div>
                  <Label htmlFor="com-f17">{l("المدة (دقائق)", "Duration (min)")}</Label>
                  <Input id="com-f17"
                    type="number"
                    min={1}
                    value={editing.durationMinutes ?? ""}
                    onChange={(e) => setEditing({ ...editing, durationMinutes: e.target.value ? Number(e.target.value) : null })}
                  />
                </div>
              </div>
              <div className="d-grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="com-f18">{l("ملخص (عربي)", "Excerpt (Ar)")}</Label>
                  <Textarea dir="rtl" id="com-f18" value={editing.excerptAr ?? ""} onChange={(e) => setEditing({ ...editing, excerptAr: e.target.value })} rows={2} />
                </div>
                <div>
                  <Label htmlFor="com-f19">{l("ملخص (إنجليزي)", "Excerpt (En)")}</Label>
                  <Textarea dir="ltr" id="com-f19" value={editing.excerptEn ?? ""} onChange={(e) => setEditing({ ...editing, excerptEn: e.target.value })} rows={2} />
                </div>
                <div>
                  <Label htmlFor="com-f20">{l("المحتوى (عربي)", "Content (Ar)")}</Label>
                  <Textarea dir="rtl" id="com-f20" value={editing.contentAr ?? ""} onChange={(e) => setEditing({ ...editing, contentAr: e.target.value })} rows={4} />
                </div>
                <div>
                  <Label htmlFor="com-f21">{l("المحتوى (إنجليزي)", "Content (En)")}</Label>
                  <Textarea dir="ltr" id="com-f21" value={editing.contentEn ?? ""} onChange={(e) => setEditing({ ...editing, contentEn: e.target.value })} rows={4} />
                </div>
              </div>
              <ImageUploadField
                label={l("صورة الغلاف", "Cover Image")}
                folder="articles"
                url={editing.imageUrl ?? null}
                publicId={editing.imagePublicId ?? null}
                onChange={({ url, publicId }) => setEditing({ ...editing, imageUrl: url, imagePublicId: publicId })}
              />
              <label className="d-inline-flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={Boolean(editing.published)} onChange={(e) => setEditing({ ...editing, published: e.target.checked })} />
                <span>{l("منشور", "Published")}</span>
              </label>
              <div className="d-flex justify-content-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  {l("إلغاء", "Cancel")}
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {l("حفظ", "Save")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminPartnersPanel() {
  const { l } = useLocalized();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Partial<AdminPartnerItem> | null>(null);

  const partnersQuery = useQuery({
    queryKey: ["admin_partners"],
    queryFn: () => api<Paginated<AdminPartnerItem>>("/admin/partners?limit=50"),
  });
  const { data } = partnersQuery;

  const save = useMutation({
    mutationFn: (payload: Partial<AdminPartnerItem>) =>
      payload.id
        ? api(`/admin/partners/${payload.id}`, { method: "PATCH", body: payload })
        : api("/admin/partners", { method: "POST", body: payload }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["admin_partners"] });
      toast.success(l("تم الحفظ", "Saved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/admin/partners/${id}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin_partners"] }),
  });

  return (
    <div className="space-y-4">
      <div className="d-flex justify-content-between">
        <CsvExportButton resource="partners" />
        <Button
          size="sm"
          onClick={() =>
            setEditing({
              organizationName: "",
              contactName: "",
              email: "",
              websiteUrl: "",
              partnershipType: "cultural",
              descriptionAr: "",
              descriptionEn: "",
              isPublic: false,
              status: "inquiry",
            })
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{l("إضافة شريك", "Add Partner")}</span>
        </Button>
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        <AdminListState query={partnersQuery} count={data?.data.length ?? 0} empty={l("لا يوجد شركاء بعد.", "No partners yet.")} />
        {(data?.data ?? []).map((p) => (
          <div key={p.id} className="d-flex items-center justify-content-between gap-3 p-4 text-sm">
            <div>
              <p className="fw-medium">{p.organizationName}</p>
              <p className="text-xs text-muted-foreground">
                {enumLabel(p.partnershipType, l)} · {enumLabel(p.status, l)} · {p.isPublic ? l("ظاهر للعامة", "Public") : l("خاص", "Private")}
              </p>
            </div>
            <div className="d-flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setEditing(p)}>
                {l("تعديل", "Edit")}
              </Button>
              <AdminDeleteButton onConfirm={() => remove.mutate(p.id)} disabled={remove.isPending} />
            </div>
          </div>
        ))}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-editorial">{l("بيانات الشريك", "Partner Details")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="space-y-3"
            >
              <Input
                placeholder={l("اسم المؤسسة *", "Organization Name *")}
                aria-label={l("اسم المؤسسة *", "Organization Name *")}
                value={editing.organizationName ?? ""}
                onChange={(e) => setEditing({ ...editing, organizationName: e.target.value })}
                required
              />
              <div className="d-grid gap-3 sm:grid-cols-2">
                <Input placeholder={l("المسؤول", "Contact Name")} aria-label={l("المسؤول", "Contact Name")} value={editing.contactName ?? ""} onChange={(e) => setEditing({ ...editing, contactName: e.target.value })} />
                <Input placeholder={l("البريد", "Email")} aria-label={l("البريد", "Email")} value={editing.email ?? ""} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
                <Input placeholder="https://..." value={editing.websiteUrl ?? ""} onChange={(e) => setEditing({ ...editing, websiteUrl: e.target.value })} />
                <select
                  value={editing.status ?? "inquiry"}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as (typeof PARTNER_STATUSES)[number] })}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {PARTNER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {enumLabel(s, l)}
                    </option>
                  ))}
                </select>
              </div>
              <Textarea dir="rtl" placeholder={l("الوصف (عربي)", "Description (Ar)")} aria-label={l("الوصف (عربي)", "Description (Ar)")} value={editing.descriptionAr ?? ""} onChange={(e) => setEditing({ ...editing, descriptionAr: e.target.value })} rows={2} />
              <Textarea dir="ltr" placeholder={l("الوصف (إنجليزي)", "Description (En)")} aria-label={l("الوصف (إنجليزي)", "Description (En)")} value={editing.descriptionEn ?? ""} onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })} rows={2} />
              <label className="d-inline-flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={Boolean(editing.isPublic)} onChange={(e) => setEditing({ ...editing, isPublic: e.target.checked })} />
                <span>{l("عرض في الصفحة العامة", "Show publicly")}</span>
              </label>
              <div className="d-flex justify-content-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  {l("إلغاء", "Cancel")}
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {l("حفظ", "Save")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
