"use client";

import type { AdminLoanItem, AdminReservationItem, Paginated } from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { CsvExportButton } from "@/components/admin/CsvExportButton";
import { AdminListState } from "@/components/admin/AdminListState";
import { enumLabel } from "@/components/admin/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export function AdminReservationsPanel() {
  const { l, date } = useLocalized();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const statusPill = (s: string) => {
    const map: Record<string, { ar: string; en: string; cls: string }> = {
      pending: { ar: "قيد الانتظار", en: "Pending", cls: "phx-badge-neutral" },
      approved: { ar: "موافق عليه", en: "Approved", cls: "phx-badge-success" },
      checked_out: { ar: "تم التسليم", en: "Checked Out", cls: "phx-badge-primary" },
      overdue: { ar: "متأخر", en: "Overdue", cls: "phx-badge-danger" },
      returned: { ar: "مُرجع", en: "Returned", cls: "phx-badge-neutral" },
      cancelled: { ar: "ملغى", en: "Cancelled", cls: "phx-badge-danger" },
    };
    const item = map[s] ?? { ar: s, en: s, cls: "phx-badge-neutral" };
    return <span className={`phx-badge ${item.cls}`}>{l(item.ar, item.en)}</span>;
  };

  const qs = new URLSearchParams({ page: String(page), limit: "20" });
  if (status) qs.set("status", status);
  if (q.trim()) qs.set("q", q.trim());

  const reservationsQuery = useQuery({
    queryKey: ["admin_reservations", status, q, page],
    queryFn: () => api<Paginated<AdminReservationItem>>(`/admin/reservations?${qs}`),
  });
  const { data } = reservationsQuery;

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin_reservations"] });
    void queryClient.invalidateQueries({ queryKey: ["admin_loans"] });
    void queryClient.invalidateQueries({ queryKey: ["admin_stats"] });
  };

  const approve = useMutation({
    mutationFn: (id: string) => api(`/admin/reservations/${id}/approve`, { method: "POST" }),
    onSuccess: () => {
      refreshAll();
      toast.success(l("تمت الموافقة على الحجز", "Reservation approved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const checkout = useMutation({
    mutationFn: (id: string) => api(`/admin/reservations/${id}/checkout`, { method: "POST", body: {} }),
    onSuccess: () => {
      refreshAll();
      toast.success(l("تم تسليم الكتاب وتسجيل الإعارة", "Checked out"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => api(`/admin/reservations/${id}/cancel`, { method: "POST" }),
    onSuccess: () => {
      refreshAll();
      toast.success(l("تم إلغاء الحجز", "Cancelled"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap items-center justify-content-between gap-3">
        <div className="d-flex flex-wrap items-center gap-2">
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={l("بحث بالكتاب أو القارئ...", "Search book or reader...")}
            aria-label={l("بحث بالكتاب أو القارئ...", "Search book or reader...")}
            className="w-56"
          />
          <select
            aria-label={l("تصفية حسب الحالة", "Filter by status")}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{l("كل الحالات", "All Statuses")}</option>
            <option value="pending">{l("قيد الانتظار", "Pending")}</option>
            <option value="approved">{l("موافق عليه", "Approved")}</option>
            <option value="checked_out">{l("تم التسليم", "Checked Out")}</option>
            <option value="returned">{l("مُرجع", "Returned")}</option>
            <option value="cancelled">{l("ملغى", "Cancelled")}</option>
          </select>
        </div>
        <CsvExportButton resource="reservations" />
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-100 text-sm">
          <thead>
            <tr className="border-b border-border text-start text-xs text-muted-foreground">
              <th className="p-3 text-start">{l("الكتاب / النسخة", "Book / Copy")}</th>
              <th className="p-3 text-start">{l("القارئ", "Reader")}</th>
              <th className="p-3 text-start">{l("التاريخ", "Requested")}</th>
              <th className="p-3 text-start">{l("الحالة", "Status")}</th>
              <th className="p-3 text-end">{l("الإجراءات", "Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <AdminListState query={reservationsQuery} count={data?.data.length ?? 0} empty={l("لا توجد حجوزات مطابقة.", "No matching reservations.")} colSpan={5} />
            {(data?.data ?? []).map((r) => (
              <tr key={r.id}>
                <td className="p-3">
                  <p className="fw-medium">{l(r.book.titleAr, r.book.titleEn)}</p>
                  <p className="text-xs text-muted-foreground">{r.copy.inventoryCode}</p>
                </td>
                <td className="p-3 text-xs">
                  <p>{r.reader.fullName || "—"}</p>
                  <p className="text-muted-foreground">{r.reader.email}</p>
                </td>
                <td className="p-3 text-xs text-muted-foreground tabular-nums">{date(r.requestedAt)}</td>
                <td className="p-3 text-xs">{statusPill(r.status)}</td>
                <td className="p-3 text-end">
                  <div className="d-inline-flex flex-wrap gap-1.5">
                    {r.status === "pending" && (
                      <Button size="sm" onClick={() => approve.mutate(r.id)} disabled={approve.isPending}>
                        {l("موافقة", "Approve")}
                      </Button>
                    )}
                    {(r.status === "pending" || r.status === "approved") && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => checkout.mutate(r.id)} disabled={checkout.isPending}>
                          {l("تسليم", "Checkout")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => cancel.mutate(r.id)} disabled={cancel.isPending}>
                          {l("رفض/إلغاء", "Cancel")}
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.meta.total > data.meta.limit && (
        <div className="d-flex justify-content-end gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            {l("السابق", "Prev")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page * data.meta.limit >= data.meta.total}
            onClick={() => setPage((p) => p + 1)}
          >
            {l("التالي", "Next")}
          </Button>
        </div>
      )}
    </div>
  );
}

export function AdminLoansPanel() {
  const { l, date } = useLocalized();
  const queryClient = useQueryClient();
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const qs = new URLSearchParams({ page: String(page), limit: "20" });
  if (overdueOnly) qs.set("overdueOnly", "true");
  if (q.trim()) qs.set("q", q.trim());

  const loansQuery = useQuery({
    queryKey: ["admin_loans", overdueOnly, q, page],
    queryFn: () => api<Paginated<AdminLoanItem>>(`/admin/loans?${qs}`),
  });
  const { data } = loansQuery;

  const returnLoan = useMutation({
    mutationFn: (id: string) => api(`/admin/loans/${id}/return`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_loans"] });
      void queryClient.invalidateQueries({ queryKey: ["admin_stats"] });
      toast.success(l("تم تسجيل إرجاع الكتاب", "Return recorded"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap items-center justify-content-between gap-3">
        <div className="d-flex flex-wrap items-center gap-3">
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={l("بحث بالكتاب أو القارئ...", "Search book or reader...")}
            aria-label={l("بحث بالكتاب أو القارئ...", "Search book or reader...")}
            className="w-56"
          />
          <label className="d-inline-flex cursor-pointer items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
            />
            <span>{l("المتأخرة فقط", "Overdue only")}</span>
          </label>
        </div>
        <CsvExportButton resource="loans" />
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-100 text-sm">
          <thead>
            <tr className="border-b border-border text-start text-xs text-muted-foreground">
              <th className="p-3 text-start">{l("الكتاب / النسخة", "Book / Copy")}</th>
              <th className="p-3 text-start">{l("القارئ", "Reader")}</th>
              <th className="p-3 text-start">{l("موعد الإرجاع", "Due Date")}</th>
              <th className="p-3 text-start">{l("الحالة", "Status")}</th>
              <th className="p-3 text-end">{l("الإجراء", "Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <AdminListState query={loansQuery} count={data?.data.length ?? 0} empty={l("لا توجد إعارات مطابقة.", "No matching loans.")} colSpan={5} />
            {(data?.data ?? []).map((loan) => (
              <tr key={loan.id}>
                <td className="p-3">
                  <p className="fw-medium">{l(loan.book.titleAr, loan.book.titleEn)}</p>
                  <p className="text-xs text-muted-foreground">{loan.copy.inventoryCode}</p>
                </td>
                <td className="p-3 text-xs">
                  <p>{loan.reader.fullName || "—"}</p>
                  <p className="text-muted-foreground">{loan.reader.email}</p>
                </td>
                <td className="p-3 text-xs text-muted-foreground tabular-nums">{date(loan.dueDate)}</td>
                <td className="p-3 text-xs">
                  <span
                    className={`phx-badge ${
                      loan.status === "active"
                        ? "phx-badge-success"
                        : loan.status === "overdue"
                          ? "phx-badge-danger"
                          : "phx-badge-neutral"
                    }`}
                  >
                    {loan.status === "active"
                      ? l("نشطة", "Active")
                      : loan.status === "overdue"
                        ? l("متأخرة", "Overdue")
                        : loan.status === "returned"
                          ? l("مُرجعة", "Returned")
                          : enumLabel(loan.status, l)}
                  </span>
                </td>
                <td className="p-3 text-end">
                  {(loan.status === "active" || loan.status === "overdue") && (
                    <Button size="sm" onClick={() => returnLoan.mutate(loan.id)} disabled={returnLoan.isPending}>
                      {l("استلام / إرجاع", "Return")}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
