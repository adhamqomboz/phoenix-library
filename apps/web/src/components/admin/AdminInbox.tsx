"use client";

import {
  CONTACT_MESSAGE_STATUSES,
  DONATION_STATUSES,
  VOLUNTEER_STATUSES,
  type AdminContactMessageItem,
  type AdminDonationItem,
  type AdminVolunteerItem,
  type Paginated,
} from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { CsvExportButton } from "@/components/admin/CsvExportButton";
import { AdminListState } from "@/components/admin/AdminListState";
import { enumLabel } from "@/components/admin/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export function AdminInboxPanel() {
  const { l, date } = useLocalized();
  const queryClient = useQueryClient();
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  const donationsQuery = useQuery({
    queryKey: ["admin_donations"],
    queryFn: () => api<Paginated<AdminDonationItem>>("/admin/donations?limit=50"),
  });
  const { data: donations } = donationsQuery;
  const volunteersQuery = useQuery({
    queryKey: ["admin_volunteers"],
    queryFn: () => api<Paginated<AdminVolunteerItem>>("/admin/volunteers?limit=50"),
  });
  const { data: volunteers } = volunteersQuery;
  const messagesQuery = useQuery({
    queryKey: ["admin_messages"],
    queryFn: () => api<Paginated<AdminContactMessageItem>>("/admin/messages?limit=50"),
  });
  const { data: messages } = messagesQuery;

  const updateDonation = useMutation({
    mutationFn: ({ id, status, staffNotes }: { id: string; status: string; staffNotes: string }) =>
      api(`/admin/donations/${id}`, { method: "PATCH", body: { status, staffNotes } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_donations"] });
      void queryClient.invalidateQueries({ queryKey: ["admin_stats"] });
      toast.success(l("تم التحديث", "Updated"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const updateVolunteer = useMutation({
    mutationFn: ({ id, status, staffNotes }: { id: string; status: string; staffNotes: string }) =>
      api(`/admin/volunteers/${id}`, { method: "PATCH", body: { status, staffNotes } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_volunteers"] });
      void queryClient.invalidateQueries({ queryKey: ["admin_stats"] });
      toast.success(l("تم التحديث", "Updated"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const updateMessage = useMutation({
    mutationFn: ({ id, status, staffNotes }: { id: string; status: string; staffNotes: string }) =>
      api(`/admin/messages/${id}`, { method: "PATCH", body: { status, staffNotes } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_messages"] });
      void queryClient.invalidateQueries({ queryKey: ["admin_stats"] });
      toast.success(l("تم التحديث", "Updated"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  return (
    <Tabs defaultValue="donations" className="space-y-4">
      <TabsList>
        <TabsTrigger value="donations">{l("التبرعات", "Donations")}</TabsTrigger>
        <TabsTrigger value="volunteers">{l("المتطوعون", "Volunteers")}</TabsTrigger>
        <TabsTrigger value="messages">{l("الرسائل", "Messages")}</TabsTrigger>
      </TabsList>

      <TabsContent value="donations" className="space-y-3">
        <div className="d-flex justify-content-end">
          <CsvExportButton resource="donations" />
        </div>
        <AdminListState query={donationsQuery} count={donations?.data.length ?? 0} empty={l("لا توجد طلبات تبرع.", "No donation requests.")} />
        {(donations?.data ?? []).map((d) => (
          <div key={d.id} className="rounded-xl border border-border bg-card p-4 text-sm space-y-2">
            <div className="d-flex flex-wrap items-center justify-content-between gap-2">
              <div>
                <p className="fw-semibold">
                  {d.donorName} · {d.email}
                </p>
                <p className="text-xs text-muted-foreground">
                  {d.donationType} · {d.quantity} · {date(d.createdAt)}
                </p>
              </div>
              <select
                value={d.status}
                onChange={(e) =>
                  updateDonation.mutate({
                    id: d.id,
                    status: e.target.value,
                    staffNotes: notesDraft[d.id] ?? d.staffNotes,
                  })
                }
                className="h-8 rounded border border-input bg-background px-2 text-xs"
              >
                {DONATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {enumLabel(s, l)}
                  </option>
                ))}
              </select>
            </div>
            {d.bookTitles && <p className="text-xs text-foreground/85">{d.bookTitles}</p>}
            <div className="d-flex gap-2">
              <Input
                placeholder={l("ملاحظات الإدارة...", "Staff notes...")}
                aria-label={l("ملاحظات الإدارة...", "Staff notes...")}
                value={notesDraft[d.id] ?? d.staffNotes}
                onChange={(e) => setNotesDraft({ ...notesDraft, [d.id]: e.target.value })}
                className="h-8 text-xs"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  updateDonation.mutate({ id: d.id, status: d.status, staffNotes: notesDraft[d.id] ?? d.staffNotes })
                }
              >
                {l("حفظ", "Save")}
              </Button>
            </div>
          </div>
        ))}
      </TabsContent>

      <TabsContent value="volunteers" className="space-y-3">
        <div className="d-flex justify-content-end">
          <CsvExportButton resource="volunteers" />
        </div>
        <AdminListState query={volunteersQuery} count={volunteers?.data.length ?? 0} empty={l("لا توجد طلبات تطوع.", "No volunteer applications.")} />
        {(volunteers?.data ?? []).map((v) => (
          <div key={v.id} className="rounded-xl border border-border bg-card p-4 text-sm space-y-2">
            <div className="d-flex flex-wrap items-center justify-content-between gap-2">
              <div>
                <p className="fw-semibold">
                  {v.fullName} · {v.email}
                </p>
                <p className="text-xs text-muted-foreground">
                  {v.availability} · {date(v.createdAt)}
                </p>
              </div>
              <select
                value={v.status}
                onChange={(e) =>
                  updateVolunteer.mutate({
                    id: v.id,
                    status: e.target.value,
                    staffNotes: notesDraft[v.id] ?? v.staffNotes,
                  })
                }
                className="h-8 rounded border border-input bg-background px-2 text-xs"
              >
                {VOLUNTEER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {enumLabel(s, l)}
                  </option>
                ))}
              </select>
            </div>
            {v.skills && <p className="text-xs text-foreground/85">{v.skills}</p>}
            {v.motivation && <p className="text-xs text-muted-foreground">{v.motivation}</p>}
            <div className="d-flex gap-2">
              <Input
                placeholder={l("ملاحظات الإدارة...", "Staff notes...")}
                aria-label={l("ملاحظات الإدارة...", "Staff notes...")}
                value={notesDraft[v.id] ?? v.staffNotes}
                onChange={(e) => setNotesDraft({ ...notesDraft, [v.id]: e.target.value })}
                className="h-8 text-xs"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  updateVolunteer.mutate({ id: v.id, status: v.status, staffNotes: notesDraft[v.id] ?? v.staffNotes })
                }
              >
                {l("حفظ", "Save")}
              </Button>
            </div>
          </div>
        ))}
      </TabsContent>

      <TabsContent value="messages" className="space-y-3">
        <div className="d-flex justify-content-end">
          <CsvExportButton resource="messages" />
        </div>
        <AdminListState query={messagesQuery} count={messages?.data.length ?? 0} empty={l("لا توجد رسائل.", "No messages.")} />
        {(messages?.data ?? []).map((m) => (
          <div key={m.id} className="rounded-xl border border-border bg-card p-4 text-sm space-y-2">
            <div className="d-flex flex-wrap items-center justify-content-between gap-2">
              <div>
                <p className="fw-semibold">{m.subject}</p>
                <p className="text-xs text-muted-foreground">
                  {m.fullName} · {m.email} · {date(m.createdAt)}
                </p>
              </div>
              <select
                value={m.status}
                onChange={(e) =>
                  updateMessage.mutate({
                    id: m.id,
                    status: e.target.value,
                    staffNotes: notesDraft[m.id] ?? m.staffNotes,
                  })
                }
                className="h-8 rounded border border-input bg-background px-2 text-xs"
              >
                {CONTACT_MESSAGE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {enumLabel(s, l)}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs leading-relaxed text-foreground/90">{m.message}</p>
            <div className="d-flex gap-2">
              <Input
                placeholder={l("ملاحظات الإدارة...", "Staff notes...")}
                aria-label={l("ملاحظات الإدارة...", "Staff notes...")}
                value={notesDraft[m.id] ?? m.staffNotes}
                onChange={(e) => setNotesDraft({ ...notesDraft, [m.id]: e.target.value })}
                className="h-8 text-xs"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  updateMessage.mutate({ id: m.id, status: m.status, staffNotes: notesDraft[m.id] ?? m.staffNotes })
                }
              >
                {l("حفظ", "Save")}
              </Button>
            </div>
          </div>
        ))}
      </TabsContent>
    </Tabs>
  );
}
