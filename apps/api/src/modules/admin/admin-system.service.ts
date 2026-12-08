import type {
  AdminAuditLogItem,
  AdminListQuery,
  AdminUserItem,
  AppRole,
  Paginated,
  UpdateSiteSettingsInput,
} from "@phoenix/shared";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

import { db } from "../../db";
import { auditLogs, profiles, sessions, siteSettings, userRoles, users } from "../../db/schema";
import { recordAudit } from "../../lib/audit";
import { notFound, unprocessable } from "../../lib/errors";
import { pageOffset, toPage } from "../../lib/pagination";
import { getAllSettings } from "../../lib/settings";
import type { ActorCtx } from "./admin-catalog.service";

export async function listUsers(query: AdminListQuery): Promise<Paginated<AdminUserItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q?.trim();
  const where = q ? or(ilike(users.email, `%${q}%`), ilike(profiles.fullName, `%${q}%`)) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        emailVerifiedAt: users.emailVerifiedAt,
        isActive: users.isActive,
        createdAt: users.createdAt,
        fullName: profiles.fullName,
        phone: profiles.phone,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.id, users.id))
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .leftJoin(profiles, eq(profiles.id, users.id))
      .where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;

  const ids = rows.map((r) => r.id);
  const roleRows = ids.length ? await db.select().from(userRoles).where(inArray(userRoles.userId, ids)) : [];
  const rolesByUser = new Map<string, AppRole[]>();
  for (const r of roleRows) {
    const arr = rolesByUser.get(r.userId) ?? [];
    arr.push(r.role);
    rolesByUser.set(r.userId, arr);
  }

  return toPage(
    rows.map((u) => ({
      id: u.id,
      email: u.email,
      emailVerified: Boolean(u.emailVerifiedAt),
      isActive: u.isActive,
      fullName: u.fullName ?? "",
      phone: u.phone ?? "",
      roles: rolesByUser.get(u.id) ?? [],
      createdAt: u.createdAt.toISOString(),
    })),
    total,
    { page, limit },
  );
}

export async function updateUserStatus(userId: string, isActive: boolean, actor: ActorCtx) {
  if (userId === actor.id && !isActive) {
    throw unprocessable("You cannot deactivate your own admin account", "SELF_DEACTIVATION");
  }

  return db.transaction(async (tx) => {
    const [before] = await tx.select({ id: users.id, isActive: users.isActive }).from(users).where(eq(users.id, userId));
    if (!before) throw notFound("User not found");

    await tx.update(users).set({ isActive }).where(eq(users.id, userId));
    if (!isActive) {
      await tx.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, userId)));
    }

    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_user_status",
      entityType: "user",
      entityId: userId,
      details: { before: { isActive: before.isActive }, after: { isActive } },
      ip: actor.ip,
    });
    return { id: userId, isActive };
  });
}

export async function updateUserRoles(userId: string, roles: AppRole[], actor: ActorCtx) {
  const uniqueRoles = [...new Set(roles)];
  if (userId === actor.id && !uniqueRoles.includes("admin")) {
    throw unprocessable("You cannot remove your own admin role", "SELF_ROLE_DOWNGRADE");
  }

  return db.transaction(async (tx) => {
    const [user] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId));
    if (!user) throw notFound("User not found");

    const prevRoles = (
      await tx.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId))
    ).map((r) => r.role);

    await tx.delete(userRoles).where(eq(userRoles.userId, userId));
    await tx.insert(userRoles).values(uniqueRoles.map((role) => ({ userId, role })));

    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_user_roles",
      entityType: "user",
      entityId: userId,
      details: { before: { roles: prevRoles }, after: { roles: uniqueRoles } },
      ip: actor.ip,
    });

    return { id: userId, roles: uniqueRoles };
  });
}

export async function getAdminSettings() {
  return getAllSettings(db);
}

export async function updateAdminSettings(input: UpdateSiteSettingsInput, actor: ActorCtx) {
  return db.transaction(async (tx) => {
    const before = await getAllSettings(tx);
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined) continue;
      await tx
        .insert(siteSettings)
        .values({ key, value, updatedBy: actor.id })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { value, updatedBy: actor.id },
        });
    }
    const after = await getAllSettings(tx);
    await recordAudit(tx, {
      actorId: actor.id,
      action: "update_site_settings",
      entityType: "site_settings",
      entityId: "global",
      details: { before, after },
      ip: actor.ip,
    });
    return after;
  });
}

export async function listAuditLogs(query: AdminListQuery): Promise<Paginated<AdminAuditLogItem>> {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q?.trim();
  const where = q
    ? or(ilike(auditLogs.action, `%${q}%`), ilike(auditLogs.entityType, `%${q}%`), ilike(users.email, `%${q}%`))
    : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: auditLogs.id,
        actorId: auditLogs.actorId,
        actorEmail: users.email,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        details: auditLogs.details,
        ip: auditLogs.ip,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .where(where)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)
      .offset(pageOffset({ page, limit })),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .where(where),
  ]);
  const total = totalRows[0]?.total ?? 0;

  return toPage(
    rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total,
    { page, limit },
  );
}
