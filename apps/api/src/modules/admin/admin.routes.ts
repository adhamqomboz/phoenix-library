import {
  adminListQuerySchema,
  articleBodySchema,
  authorBodySchema,
  bookBodySchema,
  bookCopyBodySchema,
  categoryBodySchema,
  eventBodySchema,
  loanListQuerySchema,
  partnerBodySchema,
  rescuedBookBodySchema,
  reservationListQuerySchema,
  staffNoteBodySchema,
  updateBookCopyBodySchema,
  updateContactSchema,
  updateDonationSchema,
  updateEventRegistrationSchema,
  updateSiteContentSchema,
  updateSiteSettingsSchema,
  updateUserRolesSchema,
  updateUserStatusSchema,
  updateVolunteerSchema,
  uuidParamSchema,
} from "@phoenix/shared";
import { type Request, Router } from "express";
import { z } from "zod";

import { authenticate, requireRole } from "../../middlewares/auth";
import { validate, validQuery } from "../../middlewares/validate";
import * as reader from "../reader/reader.service";
import * as siteContent from "../site/site-content.service";
import * as catalogAdmin from "./admin-catalog.service";
import * as circAdmin from "./admin-circulation.service";
import * as sysAdmin from "./admin-system.service";
import { uploadsRouter } from "./uploads.routes";

const actor = (req: Request) => ({ id: req.user!.id, ip: req.ip ?? "" });
const idParam = validate({ params: uuidParamSchema });

export const adminRouter = Router();

adminRouter.use("/uploads", uploadsRouter);

// Everything below requires librarian or admin.
adminRouter.use(authenticate, requireRole("librarian", "admin"));

adminRouter.get("/stats", async (_req, res) => {
  res.json(await circAdmin.getAdminStats());
});

// Categories
adminRouter.get("/categories", async (_req, res) => {
  res.json(await catalogAdmin.listAdminCategories());
});
adminRouter.post("/categories", validate({ body: categoryBodySchema }), async (req, res) => {
  res.status(201).json(await catalogAdmin.createCategory(req.body, actor(req)));
});
adminRouter.patch("/categories/:id", idParam, validate({ body: categoryBodySchema.partial() }), async (req, res) => {
  res.json(await catalogAdmin.updateCategory(req.params.id as string, req.body, actor(req)));
});
adminRouter.delete("/categories/:id", idParam, async (req, res) => {
  await catalogAdmin.deleteCategory(req.params.id as string, actor(req));
  res.status(204).end();
});

// Authors
adminRouter.get("/authors", async (_req, res) => {
  res.json(await catalogAdmin.listAdminAuthors());
});
adminRouter.post("/authors", validate({ body: authorBodySchema }), async (req, res) => {
  res.status(201).json(await catalogAdmin.createAuthor(req.body, actor(req)));
});
adminRouter.patch("/authors/:id", idParam, validate({ body: authorBodySchema.partial() }), async (req, res) => {
  res.json(await catalogAdmin.updateAuthor(req.params.id as string, req.body, actor(req)));
});
adminRouter.delete("/authors/:id", idParam, async (req, res) => {
  await catalogAdmin.deleteAuthor(req.params.id as string, actor(req));
  res.status(204).end();
});

// Books & Copies
adminRouter.get("/books", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await catalogAdmin.listAdminBooks(validQuery(req, adminListQuerySchema)));
});
adminRouter.post("/books", validate({ body: bookBodySchema }), async (req, res) => {
  res.status(201).json(await catalogAdmin.createBook(req.body, actor(req)));
});
adminRouter.patch("/books/:id", idParam, validate({ body: bookBodySchema.partial() }), async (req, res) => {
  res.json(await catalogAdmin.updateBook(req.params.id as string, req.body, actor(req)));
});
adminRouter.delete("/books/:id", idParam, async (req, res) => {
  await catalogAdmin.deleteBook(req.params.id as string, actor(req));
  res.status(204).end();
});

adminRouter.post(
  "/books/:id/copies",
  idParam,
  validate({ body: bookCopyBodySchema.omit({ bookId: true }) }),
  async (req, res) => {
    res.status(201).json(await catalogAdmin.createBookCopy(req.params.id as string, req.body, actor(req)));
  },
);
adminRouter.patch("/copies/:id", idParam, validate({ body: updateBookCopyBodySchema }), async (req, res) => {
  res.json(await catalogAdmin.updateBookCopy(req.params.id as string, req.body, actor(req)));
});
adminRouter.delete("/copies/:id", idParam, async (req, res) => {
  await catalogAdmin.deleteBookCopy(req.params.id as string, actor(req));
  res.status(204).end();
});

// Rescued Books
adminRouter.get("/rescued-books", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await catalogAdmin.listAdminRescuedBooks(validQuery(req, adminListQuerySchema)));
});
adminRouter.post("/rescued-books", validate({ body: rescuedBookBodySchema }), async (req, res) => {
  res.status(201).json(await catalogAdmin.createRescuedBook(req.body, actor(req)));
});
adminRouter.patch(
  "/rescued-books/:id",
  idParam,
  validate({ body: rescuedBookBodySchema.partial() }),
  async (req, res) => {
    res.json(await catalogAdmin.updateRescuedBook(req.params.id as string, req.body, actor(req)));
  },
);
adminRouter.delete("/rescued-books/:id", idParam, async (req, res) => {
  await catalogAdmin.deleteRescuedBook(req.params.id as string, actor(req));
  res.status(204).end();
});

// Events & Registrations
adminRouter.get("/events", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await catalogAdmin.listAdminEvents(validQuery(req, adminListQuerySchema)));
});
adminRouter.post("/events", validate({ body: eventBodySchema }), async (req, res) => {
  res.status(201).json(await catalogAdmin.createEvent(req.body, actor(req)));
});
adminRouter.patch("/events/:id", idParam, validate({ body: eventBodySchema.partial() }), async (req, res) => {
  res.json(await catalogAdmin.updateEvent(req.params.id as string, req.body, actor(req)));
});
adminRouter.delete("/events/:id", idParam, async (req, res) => {
  await catalogAdmin.deleteEvent(req.params.id as string, actor(req));
  res.status(204).end();
});
adminRouter.get("/events/:id/registrations", idParam, async (req, res) => {
  res.json(await catalogAdmin.listEventRegistrations(req.params.id as string));
});
adminRouter.patch(
  "/event-registrations/:id",
  idParam,
  validate({ body: updateEventRegistrationSchema }),
  async (req, res) => {
    res.json(await catalogAdmin.updateEventRegistration(req.params.id as string, req.body, actor(req)));
  },
);

// Articles & Podcast
adminRouter.get("/articles", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await catalogAdmin.listAdminArticles(validQuery(req, adminListQuerySchema)));
});
adminRouter.post("/articles", validate({ body: articleBodySchema }), async (req, res) => {
  res.status(201).json(await catalogAdmin.createArticle(req.body, actor(req)));
});
adminRouter.patch("/articles/:id", idParam, validate({ body: articleBodySchema.partial() }), async (req, res) => {
  res.json(await catalogAdmin.updateArticle(req.params.id as string, req.body, actor(req)));
});
adminRouter.delete("/articles/:id", idParam, async (req, res) => {
  await catalogAdmin.deleteArticle(req.params.id as string, actor(req));
  res.status(204).end();
});

// Partners
adminRouter.get("/partners", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await catalogAdmin.listAdminPartners(validQuery(req, adminListQuerySchema)));
});
adminRouter.post("/partners", validate({ body: partnerBodySchema }), async (req, res) => {
  res.status(201).json(await catalogAdmin.createPartner(req.body, actor(req)));
});
adminRouter.patch("/partners/:id", idParam, validate({ body: partnerBodySchema.partial() }), async (req, res) => {
  res.json(await catalogAdmin.updatePartner(req.params.id as string, req.body, actor(req)));
});
adminRouter.delete("/partners/:id", idParam, async (req, res) => {
  await catalogAdmin.deletePartner(req.params.id as string, actor(req));
  res.status(204).end();
});

// Reservations & Loans
adminRouter.get("/reservations", validate({ query: reservationListQuerySchema }), async (req, res) => {
  res.json(await circAdmin.listAdminReservations(validQuery(req, reservationListQuerySchema)));
});
adminRouter.post("/reservations/:id/approve", idParam, async (req, res) => {
  await circAdmin.approveReservation(req.params.id as string, actor(req));
  res.status(204).end();
});
adminRouter.post("/reservations/:id/cancel", idParam, async (req, res) => {
  await reader.cancelReservation(req.params.id as string, req.user!, req.ip);
  res.status(204).end();
});
adminRouter.post("/reservations/:id/checkout", idParam, validate({ body: staffNoteBodySchema }), async (req, res) => {
  res.status(201).json(await circAdmin.checkoutReservation(req.params.id as string, actor(req), req.body.notes));
});

adminRouter.get("/loans", validate({ query: loanListQuerySchema }), async (req, res) => {
  res.json(await circAdmin.listAdminLoans(validQuery(req, loanListQuerySchema)));
});
adminRouter.post("/loans/:id/return", idParam, async (req, res) => {
  await circAdmin.returnLoan(req.params.id as string, actor(req));
  res.status(204).end();
});

// Donations, Volunteers, Messages
adminRouter.get("/donations", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await circAdmin.listAdminDonations(validQuery(req, adminListQuerySchema)));
});
adminRouter.patch("/donations/:id", idParam, validate({ body: updateDonationSchema }), async (req, res) => {
  res.json(await circAdmin.updateDonation(req.params.id as string, req.body, actor(req)));
});

adminRouter.get("/volunteers", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await circAdmin.listAdminVolunteers(validQuery(req, adminListQuerySchema)));
});
adminRouter.patch("/volunteers/:id", idParam, validate({ body: updateVolunteerSchema }), async (req, res) => {
  res.json(await circAdmin.updateVolunteer(req.params.id as string, req.body, actor(req)));
});

adminRouter.get("/messages", validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await circAdmin.listAdminMessages(validQuery(req, adminListQuerySchema)));
});
adminRouter.patch("/messages/:id", idParam, validate({ body: updateContactSchema }), async (req, res) => {
  res.json(await circAdmin.updateContactMessage(req.params.id as string, req.body, actor(req)));
});

// CSV export
adminRouter.get("/export/:resource", async (req, res) => {
  const { filename, csv } = await circAdmin.exportAdminCsv(req.params.resource as string);
  res.setHeader("content-type", "text/csv; charset=utf-8");
  res.setHeader("content-disposition", `attachment; filename="${filename}"`);
  res.send(csv);
});

// ---------------------------------------------------------------------------
// Admin-only routes
// ---------------------------------------------------------------------------

adminRouter.get("/users", requireRole("admin"), validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await sysAdmin.listUsers(validQuery(req, adminListQuerySchema)));
});
adminRouter.patch(
  "/users/:id/status",
  requireRole("admin"),
  idParam,
  validate({ body: updateUserStatusSchema }),
  async (req, res) => {
    res.json(await sysAdmin.updateUserStatus(req.params.id as string, req.body.isActive, actor(req)));
  },
);
adminRouter.patch(
  "/users/:id/roles",
  requireRole("admin"),
  idParam,
  validate({ body: updateUserRolesSchema }),
  async (req, res) => {
    res.json(await sysAdmin.updateUserRoles(req.params.id as string, req.body.roles, actor(req)));
  },
);

adminRouter.get("/settings", requireRole("admin"), async (_req, res) => {
  res.json(await sysAdmin.getAdminSettings());
});
adminRouter.patch("/settings", requireRole("admin"), validate({ body: updateSiteSettingsSchema }), async (req, res) => {
  res.json(await sysAdmin.updateAdminSettings(req.body, actor(req)));
});

adminRouter.get("/site-content", requireRole("admin"), async (_req, res) => {
  res.json(await siteContent.getSiteContent());
});
adminRouter.put("/site-content", requireRole("admin"), validate({ body: updateSiteContentSchema }), async (req, res) => {
  res.json(await siteContent.replaceSiteContent(req.body, actor(req)));
});

const previewTokenSchema = z.object({ token: z.uuid() });
adminRouter.put(
  "/site-content/preview/:token",
  requireRole("admin"),
  validate({ params: previewTokenSchema, body: updateSiteContentSchema }),
  (req, res) => {
    siteContent.setPreview(req.params.token as string, req.body);
    res.status(204).end();
  },
);
adminRouter.delete("/site-content/preview/:token", requireRole("admin"), validate({ params: previewTokenSchema }), (req, res) => {
  siteContent.deletePreview(req.params.token as string);
  res.status(204).end();
});

adminRouter.get("/audit-logs", requireRole("admin"), validate({ query: adminListQuerySchema }), async (req, res) => {
  res.json(await sysAdmin.listAuditLogs(validQuery(req, adminListQuerySchema)));
});
