"use client";

import type { MeResponse } from "@phoenix/shared";
import {
  BookOpen,
  Calendar,
  FileText,
  FolderTree,
  Handshake,
  History,
  Inbox,
  LayoutDashboard,
  PenLine,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  AdminBooksPanel,
  AdminCategoriesAndAuthorsPanel,
  AdminRescuedPanel,
} from "@/components/admin/AdminCatalog";
import { AdminLoansPanel, AdminReservationsPanel } from "@/components/admin/AdminCirculation";
import { AdminArticlesPanel, AdminEventsPanel, AdminPartnersPanel } from "@/components/admin/AdminCommunity";
import { AdminInboxPanel } from "@/components/admin/AdminInbox";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminSiteContentPanel } from "@/components/admin/AdminSiteContent";
import { AdminAuditLogsPanel, AdminSettingsPanel, AdminUsersPanel } from "@/components/admin/AdminSystem";
import { roleLabel } from "@/components/admin/labels";
import { useLocalized } from "@/lib/use-localized";

export function AdminShell({ me }: { me: MeResponse }) {
  const { l } = useLocalized();
  const isAdmin = me.roles.includes("admin");
  const [tab, setTab] = useState("overview");

  const navItems = [
    { id: "overview", labelAr: "نظرة عامة", labelEn: "Overview", icon: LayoutDashboard },
    { id: "reservations", labelAr: "الحجوزات", labelEn: "Reservations", icon: RefreshCw },
    { id: "loans", labelAr: "الإعارات", labelEn: "Loans", icon: BookOpen },
    { id: "books", labelAr: "الكتب والنسخ", labelEn: "Books & Copies", icon: BookOpen },
    { id: "taxonomy", labelAr: "التصنيفات والمؤلفون", labelEn: "Categories & Authors", icon: FolderTree },
    { id: "rescued", labelAr: "الكتب المُنقذة", labelEn: "Rescued Books", icon: Sparkles },
    { id: "events", labelAr: "الفعاليات", labelEn: "Events", icon: Calendar },
    { id: "articles", labelAr: "المقالات والبودكاست", labelEn: "Journal & Podcast", icon: FileText },
    { id: "partners", labelAr: "الشركاء", labelEn: "Partners", icon: Handshake },
    { id: "inbox", labelAr: "التبرعات والتطوع والرسائل", labelEn: "Inquiries & Inbox", icon: Inbox },
    ...(isAdmin
      ? [
          { id: "content", labelAr: "محتوى الموقع", labelEn: "Site Content", icon: PenLine },
          { id: "users", labelAr: "المستخدمون والأدوار", labelEn: "Users & Roles", icon: Users },
          { id: "settings", labelAr: "إعدادات الموقع", labelEn: "Site Settings", icon: Settings },
          { id: "audit", labelAr: "سجل التدقيق", labelEn: "Audit Logs", icon: History },
        ]
      : []),
  ];

  const activeItem = navItems.find((n) => n.id === tab) ?? navItems[0]!;

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-8 sm:px-6 lg:px-10">
      <div className="d-grid gap-6 lg:grid-cols-12">
        <aside className="min-w-0 lg:col-span-3 xl:col-span-2">
          <div className="rounded-xl border border-border bg-card p-3 space-y-1 lg:sticky lg:top-24">
            <p className="px-3 py-2 text-xs fw-semibold text-primary uppercase">
              {l("لوحة إدارة المكتبة", "Library Admin")}
            </p>
            <div className="d-flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.id === tab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`d-flex flex-shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm transition-colors lg:w-100 ${
                      active ? "bg-primary text-primary-foreground fw-medium shadow-xs" : "text-foreground/85 hover:bg-secondary"
                    }`}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                    <span className="text-nowrap">{l(item.labelAr, item.labelEn)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="min-w-0 space-y-6 lg:col-span-9 xl:col-span-10">
          <div className="d-flex flex-wrap items-center justify-content-between gap-2 border-b border-border pb-4">
            <h1 className="font-editorial text-2xl fw-bold sm:text-3xl">
              {l(activeItem.labelAr, activeItem.labelEn)}
            </h1>
            <span className="text-xs text-muted-foreground">
              {me.profile.fullName || me.user.email} ({me.roles.map((r) => roleLabel(r, l)).join(l("، ", ", "))})
            </span>
          </div>

          {tab === "overview" && <AdminOverview onNavigate={setTab} />}
          {tab === "reservations" && <AdminReservationsPanel />}
          {tab === "loans" && <AdminLoansPanel />}
          {tab === "books" && <AdminBooksPanel />}
          {tab === "taxonomy" && <AdminCategoriesAndAuthorsPanel />}
          {tab === "rescued" && <AdminRescuedPanel />}
          {tab === "events" && <AdminEventsPanel />}
          {tab === "articles" && <AdminArticlesPanel />}
          {tab === "partners" && <AdminPartnersPanel />}
          {tab === "inbox" && <AdminInboxPanel />}
          {tab === "content" && isAdmin && <AdminSiteContentPanel />}
          {tab === "users" && isAdmin && <AdminUsersPanel />}
          {tab === "settings" && isAdmin && <AdminSettingsPanel />}
          {tab === "audit" && isAdmin && <AdminAuditLogsPanel />}
        </section>
      </div>
    </div>
  );
}
