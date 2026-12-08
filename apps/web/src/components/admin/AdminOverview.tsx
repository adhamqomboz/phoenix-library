"use client";

import type { AdminLoanItem, AdminReservationItem, AdminStats, Paginated } from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, BookOpen, Clock, Inbox } from "lucide-react";
import { toast } from "sonner";

import { AdminListState } from "@/components/admin/AdminListState";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export function AdminOverview({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { l, date } = useLocalized();
  const queryClient = useQueryClient();

  const statsQuery = useQuery({
    queryKey: ["admin_stats"],
    queryFn: () => api<AdminStats>("/admin/stats"),
  });
  const { data: stats } = statsQuery;

  const pendingQuery = useQuery({
    queryKey: ["admin_reservations_urgent"],
    queryFn: () => api<Paginated<AdminReservationItem>>("/admin/reservations?status=pending&limit=5"),
  });
  const { data: pendingRes } = pendingQuery;

  const overdueQuery = useQuery({
    queryKey: ["admin_loans_overdue"],
    queryFn: () => api<Paginated<AdminLoanItem>>("/admin/loans?overdueOnly=true&limit=5"),
  });
  const { data: overdueLoans } = overdueQuery;

  const approveMutation = useMutation({
    mutationFn: (id: string) => api(`/admin/reservations/${id}/approve`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_stats"] });
      void queryClient.invalidateQueries({ queryKey: ["admin_reservations_urgent"] });
      toast.success(l("تمت الموافقة على الحجز", "Reservation approved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر التنفيذ", "Action failed")),
  });

  const returnMutation = useMutation({
    mutationFn: (id: string) => api(`/admin/loans/${id}/return`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_stats"] });
      void queryClient.invalidateQueries({ queryKey: ["admin_loans_overdue"] });
      toast.success(l("تم تسجيل الإرجاع", "Return recorded"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر التنفيذ", "Action failed")),
  });

  const cards = [
    {
      label: l("حجوزات بانتظار الموافقة", "Pending Reservations"),
      value: stats ? stats.pendingReservations : "—",
      icon: Clock,
      tab: "reservations",
    },
    {
      label: l("إعارات متأخرة", "Overdue Loans"),
      value: stats ? stats.overdueLoans : "—",
      icon: AlertTriangle,
      tab: "loans",
    },
    {
      label: l("إعارات هذا الشهر", "Loans This Month"),
      value: stats ? stats.loansThisMonth : "—",
      icon: BookOpen,
      tab: "loans",
    },
    {
      label: l("طلبات ورسائل جديدة", "New Inquiries & Mail"),
      value: stats
        ? stats.pendingDonations + stats.pendingVolunteers + stats.unreadMessages + stats.partnerInquiries
        : "—",
      icon: Inbox,
      tab: "inbox",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="d-grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate(c.tab)}
              className="rounded-xl border border-border bg-card p-5 text-start transition-colors hover:border-primary"
            >
              <div className="d-flex items-center justify-content-between">
                <span className="text-xs text-muted-foreground">{c.label}</span>
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="font-editorial mt-2 text-3xl fw-bold tabular-nums" aria-busy={!stats}>
                {c.value}
              </p>
            </button>
          );
        })}
      </div>

      <div className="d-grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="d-flex items-center justify-content-between">
            <h2 className="font-editorial text-lg fw-bold">{l("حجوزات بانتظار المراجعة", "Pending Reservations")}</h2>
            <Button size="sm" variant="ghost" onClick={() => onNavigate("reservations")}>
              {l("عرض الكل", "View all")}
            </Button>
          </div>
          {(pendingRes?.data ?? []).length === 0 ? (
            <AdminListState query={pendingQuery} count={0} empty={l("لا توجد حجوزات معلقة.", "No pending reservations.")} />
          ) : (
            <div className="mt-3 divide-y divide-border">
              {(pendingRes?.data ?? []).map((r) => (
                <div key={r.id} className="d-flex items-center justify-content-between gap-2 py-3 text-sm">
                  <div>
                    <p className="fw-medium">{l(r.book.titleAr, r.book.titleEn)}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.reader.fullName || r.reader.email} · {r.copy.inventoryCode} · {date(r.requestedAt)}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => approveMutation.mutate(r.id)} disabled={approveMutation.isPending}>
                    {l("موافقة", "Approve")}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="d-flex items-center justify-content-between">
            <h2 className="font-editorial text-lg fw-bold">{l("إعارات متأخرة عن الموعد", "Overdue Loans")}</h2>
            <Button size="sm" variant="ghost" onClick={() => onNavigate("loans")}>
              {l("عرض الكل", "View all")}
            </Button>
          </div>
          {(overdueLoans?.data ?? []).length === 0 ? (
            <AdminListState query={overdueQuery} count={0} empty={l("لا توجد إعارات متأخرة.", "No overdue loans.")} />
          ) : (
            <div className="mt-3 divide-y divide-border">
              {(overdueLoans?.data ?? []).map((loan) => (
                <div key={loan.id} className="d-flex items-center justify-content-between gap-2 py-3 text-sm">
                  <div>
                    <p className="fw-medium">{l(loan.book.titleAr, loan.book.titleEn)}</p>
                    <p className="text-xs text-destructive">
                      {loan.reader.fullName || loan.reader.email} · {l("استحق في", "Due")} {date(loan.dueDate)}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => returnMutation.mutate(loan.id)} disabled={returnMutation.isPending}>
                    {l("تسجيل إرجاع", "Return")}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
