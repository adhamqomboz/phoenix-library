import { z } from "zod";

import {
  APP_ROLES,
  ARTICLE_KINDS,
  BOOK_LANGUAGES,
  CONTACT_MESSAGE_STATUSES,
  COPY_CONDITIONS,
  COPY_STATUSES,
  DONATION_STATUSES,
  EVENT_REGISTRATION_STATUSES,
  EVENT_STATUSES,
  LOAN_STATUSES,
  PARTNER_STATUSES,
  RESERVATION_STATUSES,
  VOLUNTEER_STATUSES,
} from "../constants";
import { LIMITS } from "../limits";
import { paginationQuerySchema } from "./common";
import { emailField } from "./forms";

const slugField = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase letters, numbers, and hyphens only");

const nonEmpty = (max = 300) => z.string().trim().min(1).max(max);
const optStr = (max = 2000) => z.string().trim().max(max).optional().default("");
const nullableUrl = z.union([z.literal(""), z.url().max(1000)]).nullable().optional().transform((v) => (v ? v : null));
const nullableStr = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null));

export const UPLOAD_FOLDERS = ["books", "events", "articles", "rescued", "general"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

export const uploadQuerySchema = z.object({
  folder: z.enum(UPLOAD_FOLDERS).default("general"),
});

export const adminListQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  status: z.string().trim().max(50).optional(),
});
export type AdminListQuery = z.output<typeof adminListQuerySchema>;

// Categories
export const categoryBodySchema = z.object({
  slug: slugField,
  nameAr: nonEmpty(200),
  nameEn: nonEmpty(200),
  descriptionAr: optStr(2000),
  descriptionEn: optStr(2000),
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
});
export type CategoryInput = z.output<typeof categoryBodySchema>;

// Authors
export const authorBodySchema = z.object({
  nameAr: nonEmpty(200),
  nameEn: nonEmpty(200),
  bioAr: optStr(5000),
  bioEn: optStr(5000),
});
export type AuthorInput = z.output<typeof authorBodySchema>;

// Books
export const bookBodySchema = z.object({
  slug: slugField,
  titleAr: nonEmpty(300),
  titleEn: nonEmpty(300),
  authorId: z.uuid().nullable().optional().default(null),
  authorNameAr: nonEmpty(200),
  authorNameEn: nonEmpty(200),
  categoryId: z.uuid().nullable().optional().default(null),
  language: z.enum(BOOK_LANGUAGES).default("ar"),
  isbn: optStr(60),
  publicationYear: z.coerce.number().int().min(1).max(2100).nullable().optional().default(null),
  descriptionAr: optStr(10_000),
  descriptionEn: optStr(10_000),
  coverUrl: nullableUrl,
  coverPublicId: nullableStr(300),
  isRare: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isRescued: z.boolean().default(false),
  rescueStoryAr: optStr(10_000),
  rescueStoryEn: optStr(10_000),
  isDemo: z.boolean().default(false),
  archived: z.boolean().default(false),
});
export type BookInput = z.output<typeof bookBodySchema>;

// Book copies
export const bookCopyBodySchema = z.object({
  bookId: z.uuid(),
  inventoryCode: nonEmpty(100),
  condition: z.enum(COPY_CONDITIONS).default("good"),
  shelfCode: optStr(100),
  status: z.enum(COPY_STATUSES).default("available"),
  notes: optStr(1000),
});
export const updateBookCopyBodySchema = bookCopyBodySchema.omit({ bookId: true }).partial();
export type BookCopyInput = z.output<typeof bookCopyBodySchema>;

// Rescued books
export const rescuedBookBodySchema = z.object({
  bookId: z.uuid().nullable().optional().default(null),
  slug: slugField,
  titleAr: nonEmpty(300),
  titleEn: nonEmpty(300),
  authorAr: nonEmpty(200),
  authorEn: nonEmpty(200),
  originLocationAr: optStr(500),
  originLocationEn: optStr(500),
  rescuedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null))
    .default(null),
  conditionAr: optStr(1000),
  conditionEn: optStr(1000),
  culturalSignificanceAr: optStr(5000),
  culturalSignificanceEn: optStr(5000),
  rescueStoryAr: optStr(10_000),
  rescueStoryEn: optStr(10_000),
  imageUrl: nullableUrl,
  imagePublicId: nullableStr(300),
  approvedForPublication: z.boolean().default(true),
  isDemo: z.boolean().default(false),
});
export type RescuedBookInput = z.output<typeof rescuedBookBodySchema>;

// Events
export const eventBodySchema = z.object({
  slug: slugField,
  titleAr: nonEmpty(300),
  titleEn: nonEmpty(300),
  category: z.string().trim().min(1).max(100).default("workshop"),
  descriptionAr: optStr(10_000),
  descriptionEn: optStr(10_000),
  eventDate: z.iso.datetime({ offset: true }),
  endDate: z.iso.datetime({ offset: true }).nullable().optional().default(null),
  locationAr: optStr(500),
  locationEn: optStr(500),
  targetAudienceAr: optStr(500),
  targetAudienceEn: optStr(500),
  capacity: z.coerce.number().int().min(1).max(10_000).default(30),
  imageUrl: nullableUrl,
  imagePublicId: nullableStr(300),
  status: z.enum(EVENT_STATUSES).default("upcoming"),
  isDemo: z.boolean().default(false),
});
export type EventInput = z.output<typeof eventBodySchema>;

// Articles & podcast
export const articleBodySchema = z.object({
  slug: slugField,
  kind: z.enum(ARTICLE_KINDS).default("article"),
  titleAr: nonEmpty(300),
  titleEn: nonEmpty(300),
  excerptAr: optStr(2000),
  excerptEn: optStr(2000),
  contentAr: optStr(50_000),
  contentEn: optStr(50_000),
  authorNameAr: optStr(200),
  authorNameEn: optStr(200),
  imageUrl: nullableUrl,
  imagePublicId: nullableStr(300),
  audioUrl: nullableUrl,
  durationMinutes: z.coerce.number().int().min(1).max(1000).nullable().optional().default(null),
  published: z.boolean().default(true),
  publishedAt: z.iso.datetime({ offset: true }).optional(),
  isDemo: z.boolean().default(false),
});
export type ArticleInput = z.output<typeof articleBodySchema>;

// Partners
export const partnerBodySchema = z.object({
  organizationName: z.string().trim().min(LIMITS.partner.organizationName.min).max(LIMITS.partner.organizationName.max),
  contactName: optStr(LIMITS.partner.contactNameMax),
  email: z.union([z.literal(""), emailField]).optional().default(""),
  websiteUrl: z
    .union([z.literal(""), z.url().max(LIMITS.partner.websiteMax)])
    .optional()
    .default(""),
  partnershipType: z.string().trim().min(1).max(100).default("cultural"),
  descriptionAr: optStr(LIMITS.partner.descriptionMax),
  descriptionEn: optStr(LIMITS.partner.descriptionMax),
  isPublic: z.boolean().default(false),
  status: z.enum(PARTNER_STATUSES).default("inquiry"),
  staffNotes: optStr(2000),
  isDemo: z.boolean().default(false),
});
export type PartnerInput = z.output<typeof partnerBodySchema>;

// Circulation admin actions
export const reservationListQuerySchema = adminListQuerySchema.extend({
  status: z.enum(RESERVATION_STATUSES).optional(),
});

export const loanListQuerySchema = adminListQuerySchema.extend({
  status: z.enum(LOAN_STATUSES).optional(),
  overdueOnly: z
    .enum(["true", "false", "1", "0"])
    .transform((v) => v === "true" || v === "1")
    .optional(),
});

export const staffNoteBodySchema = z.object({
  notes: optStr(1000),
});

// Visitor request status updates
export const updateDonationSchema = z.object({
  status: z.enum(DONATION_STATUSES),
  staffNotes: optStr(2000),
});

export const updateVolunteerSchema = z.object({
  status: z.enum(VOLUNTEER_STATUSES),
  staffNotes: optStr(2000),
});

export const updateContactSchema = z.object({
  status: z.enum(CONTACT_MESSAGE_STATUSES),
  staffNotes: optStr(2000),
});

export const updateEventRegistrationSchema = z.object({
  attended: z.boolean().optional(),
  status: z.enum(EVENT_REGISTRATION_STATUSES).optional(),
});

// Admin-only: users, roles, site settings
export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const updateUserRolesSchema = z.object({
  roles: z.array(z.enum(APP_ROLES)).min(1),
});

export const updateSiteSettingsSchema = z.object({
  borrowing_duration_days: z.object({ days: z.coerce.number().int().min(1).max(365) }).optional(),
  max_renewals: z.object({ count: z.coerce.number().int().min(0).max(20) }).optional(),
  max_active_loans: z.object({ count: z.coerce.number().int().min(1).max(50) }).optional(),
  reservation_pickup_days: z.object({ days: z.coerce.number().int().min(1).max(30) }).optional(),
  official_donation_url: z.object({ url: z.union([z.literal(""), z.url().max(1000)]) }).optional(),
  instagram_url: z.object({ url: z.union([z.literal(""), z.url().max(1000)]) }).optional(),
  contact_info: z
    .object({
      email: z.string().trim().max(255),
      working_hours_ar: z.string().trim().max(500),
      working_hours_en: z.string().trim().max(500),
      location_ar: z.string().trim().max(500),
      location_en: z.string().trim().max(500),
    })
    .optional(),
});
export type UpdateSiteSettingsInput = z.output<typeof updateSiteSettingsSchema>;
