import { expect, test } from "@playwright/test";
import { eq, sql } from "drizzle-orm";

import { db, pool } from "../apps/api/src/db";
import { bookCopies, books, profiles, userRoles, users } from "../apps/api/src/db/schema";
import { hashPassword } from "../apps/api/src/lib/password";

async function resetE2EDb() {
  const { rows } = await db.execute<{ tablename: string }>(
    sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  if (rows.length > 0) {
    const tables = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
    await db.execute(sql.raw(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`));
  }

  const [admin] = await db
    .insert(users)
    .values({
      email: "staff@phoenix.test",
      passwordHash: await hashPassword("staffpassword123"),
      emailVerifiedAt: new Date(),
    })
    .returning();
  await db.insert(profiles).values({ id: admin!.id, fullName: "Library Staff", preferredLanguage: "en" });
  await db.insert(userRoles).values([
    { userId: admin!.id, role: "reader" },
    { userId: admin!.id, role: "admin" },
  ]);

  const [book] = await db
    .insert(books)
    .values({
      slug: "e2e-book",
      titleAr: "كتاب الاختبار",
      titleEn: "E2E Test Book",
      authorNameAr: "مؤلف تجريبي",
      authorNameEn: "Test Author",
      isFeatured: true,
    })
    .returning();
  await db.insert(bookCopies).values({
    bookId: book!.id,
    inventoryCode: "E2E-001",
    shelfCode: "B2",
    condition: "good",
    status: "available",
  });
}

test.beforeEach(async () => {
  await resetE2EDb();
});

test.afterAll(async () => {
  await pool.end();
});

test("switches between Arabic and English across main pages", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("من بين الركام، تنهض المعرفة");

  await page.getByRole("button", { name: "تغيير اللغة" }).click();
  await page.waitForURL("**/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("From the Rubble, Knowledge Rises");

  await page.goto("/en/catalog");
  await expect(page.getByText("E2E Test Book")).toBeVisible();
});

test("visitor volunteer submission appears in admin dashboard", async ({ page }) => {
  await page.goto("/en/support");
  await page.getByRole("tab", { name: "Volunteer" }).click();

  await page.locator("#v-name").fill("Layla Volunteer");
  await page.locator("#v-email").fill("layla@example.org");
  await page.locator("#v-skills").fill("Archiving and children storytelling");
  await page.getByRole("button", { name: "Submit Application" }).click();
  await expect(page.getByText("Volunteer application received! Thank you.")).toBeVisible();

  // Sign in as staff and check Admin Inbox
  await page.goto("/en/auth/login");
  await page.locator("#login-email").fill("staff@phoenix.test");
  await page.locator("#login-password").fill("staffpassword123");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL("**/en/admin");

  await page.getByRole("button", { name: "Inquiries & Inbox" }).click();
  await page.getByRole("tab", { name: "Volunteers" }).click();
  await expect(page.getByText("Layla Volunteer · layla@example.org")).toBeVisible();
});

test("full reader lending lifecycle: register -> reserve -> approve & checkout -> renew -> return", async ({
  browser,
}) => {
  const readerCtx = await browser.newContext();
  const staffCtx = await browser.newContext();
  const readerPage = await readerCtx.newPage();
  const staffPage = await staffCtx.newPage();

  // 1. Reader registers, verifies email, and signs in
  await readerPage.goto("/en/auth/register");
  await readerPage.locator("#reg-name").fill("Ahmad Reader");
  await readerPage.locator("#reg-email").fill("ahmad.reader@example.org");
  await readerPage.locator("#reg-pass").fill("readerpass1234");
  await readerPage.getByRole("button", { name: "Create Account" }).click();
  await expect(readerPage.getByText("We sent a verification link to your email:")).toBeVisible();

  await readerPage.goto("/en/auth/login");
  await readerPage.locator("#login-email").fill("ahmad.reader@example.org");
  await readerPage.locator("#login-password").fill("readerpass1234");
  await readerPage.getByRole("button", { name: "Sign In" }).click();
  await expect(readerPage.getByText("Please verify your email address before signing in.")).toBeVisible();

  await db
    .update(users)
    .set({ emailVerifiedAt: new Date() })
    .where(eq(users.email, "ahmad.reader@example.org"));
  await readerPage.getByRole("button", { name: "Sign In" }).click();
  await readerPage.waitForURL("**/en/reader");

  // 2. Reader reserves the available copy
  await readerPage.goto("/en/catalog/e2e-book");
  await readerPage.getByRole("button", { name: "Reserve Copy" }).click();
  await expect(readerPage.getByText("Copy reserved!")).toBeVisible();

  // 3. Staff signs in, approves, and checks out
  await staffPage.goto("/en/auth/login");
  await staffPage.locator("#login-email").fill("staff@phoenix.test");
  await staffPage.locator("#login-password").fill("staffpassword123");
  await staffPage.getByRole("button", { name: "Sign In" }).click();
  await staffPage.waitForURL("**/en/admin");

  await staffPage.getByRole("button", { name: "Reservations", exact: true }).click();
  await expect(staffPage.getByText("E2E Test Book")).toBeVisible();
  await staffPage.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(staffPage.getByRole("button", { name: "Checkout", exact: true })).toBeVisible();
  await staffPage.getByRole("button", { name: "Checkout", exact: true }).click();
  await expect(staffPage.locator("table").getByText("Checked Out", { exact: true }).first()).toBeVisible();

  // 4. Reader renews the active loan
  await readerPage.goto("/en/reader");
  await expect(readerPage.getByRole("button", { name: "Renew", exact: true })).toBeVisible();
  await readerPage.getByRole("button", { name: "Renew", exact: true }).click();
  await expect(readerPage.getByText("Loan renewed successfully!")).toBeVisible();

  // 5. Staff records the return
  await staffPage.getByRole("button", { name: "Loans", exact: true }).click();
  await expect(staffPage.getByRole("button", { name: "Return", exact: true })).toBeVisible();
  await staffPage.getByRole("button", { name: "Return", exact: true }).click();
  await expect(staffPage.locator("table").getByText("Returned", { exact: true }).first()).toBeVisible();

  await readerCtx.close();
  await staffCtx.close();
});
