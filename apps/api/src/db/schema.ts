// Database schema (Drizzle). Ported from the old project's Supabase migrations
// (0000_phoenix_library_schema.sql + 0001_tighten_five_rls_policies.sql), minus
// everything Supabase-specific: auth.users, RLS policies, triggers and plpgsql
// functions. Permissions and business rules live in the Express services instead.
//
// After changing this file run `npm run db:generate`, review the new SQL file in
// apps/api/drizzle/, then `npm run db:migrate`.

import {
  ACTIVE_LOAN_STATUSES,
  ACTIVE_RESERVATION_STATUSES,
  APP_ROLES,
  ARTICLE_KINDS,
  BOOK_LANGUAGES,
  CONTACT_MESSAGE_STATUSES,
  COPY_CONDITIONS,
  COPY_STATUSES,
  DONATION_STATUSES,
  DONATION_TYPES,
  EMAIL_PATTERN_SQL,
  EMAIL_TOKEN_TYPES,
  EVENT_REGISTRATION_STATUSES,
  EVENT_STATUSES,
  LIMITS,
  LOAN_STATUSES,
  LOCALES,
  PARTNER_STATUSES,
  RESERVATION_STATUSES,
  VOLUNTEER_STATUSES,
} from "@phoenix/shared";
import { type SQL, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const timestamptz = (name: string) => timestamp(name, { withTimezone: true });
/** Text that is never NULL: empty string means "not provided". */
const textOrEmpty = (name: string) => text(name).notNull().default("");

/** SQL list literal for a CHECK constraint, e.g. ('a', 'b'). Values come from our own constants. */
const sqlList = (values: readonly string[]) => sql.raw(`(${values.map((v) => `'${v}'`).join(", ")})`);
const oneOf = (column: AnyPgColumn, values: readonly string[]): SQL => sql`${column} IN ${sqlList(values)}`;
const lengthBetween = (column: AnyPgColumn, min: number, max: number): SQL =>
  sql`char_length(trim(${column})) BETWEEN ${sql.raw(String(min))} AND ${sql.raw(String(max))}`;
const maxLength = (column: AnyPgColumn, max: number): SQL => sql`char_length(${column}) <= ${sql.raw(String(max))}`;
const validEmail = (column: AnyPgColumn): SQL =>
  sql`${column} ~* ${sql.raw(`'${EMAIL_PATTERN_SQL}'`)} AND ${lengthBetween(column, LIMITS.email.min, LIMITS.email.max)}`;

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

// ---------------------------------------------------------------------------
// Users, sessions and roles
// ---------------------------------------------------------------------------

export const appRole = pgEnum("app_role", APP_ROLES);

export const users = pgTable(
  "users",
  {
    id: id(),
    /** Always stored in lower case. */
    email: text("email").notNull().unique(),
    /** NULL for accounts that only sign in with Google. */
    passwordHash: text("password_hash"),
    googleId: text("google_id").unique(),
    emailVerifiedAt: timestamptz("email_verified_at"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("users_email_valid", validEmail(t.email)),
    check("users_has_login_method", sql`${t.passwordHash} IS NOT NULL OR ${t.googleId} IS NOT NULL`),
  ],
);

/**
 * One row per refresh token. Rotating a token revokes its row and points
 * `replaced_by_id` at the new one; all rows of one sign-in share `family_id`.
 * Presenting a token that was already replaced means it leaked, so every
 * session of that user is revoked.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    familyId: uuid("family_id").notNull(),
    refreshTokenHash: text("refresh_token_hash").notNull().unique(),
    replacedById: uuid("replaced_by_id"),
    userAgent: textOrEmpty("user_agent"),
    ip: textOrEmpty("ip"),
    createdAt: createdAt(),
    expiresAt: timestamptz("expires_at").notNull(),
    revokedAt: timestamptz("revoked_at"),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId), index("sessions_family_id_idx").on(t.familyId)],
);

export const emailTokens = pgTable(
  "email_tokens",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    type: text("type", { enum: EMAIL_TOKEN_TYPES }).notNull(),
    createdAt: createdAt(),
    expiresAt: timestamptz("expires_at").notNull(),
    usedAt: timestamptz("used_at"),
  },
  (t) => [check("email_tokens_type", oneOf(t.type, EMAIL_TOKEN_TYPES)), index("email_tokens_user_id_idx").on(t.userId)],
);

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    fullName: textOrEmpty("full_name"),
    phone: textOrEmpty("phone"),
    bio: textOrEmpty("bio"),
    preferredLanguage: text("preferred_language", { enum: LOCALES }).notNull().default("ar"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("profiles_preferred_language", oneOf(t.preferredLanguage, LOCALES)),
    check("profiles_full_name_length", maxLength(t.fullName, LIMITS.personName.max)),
    check("profiles_phone_length", maxLength(t.phone, LIMITS.phone.max)),
  ],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: appRole("role").notNull().default("reader"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const categories = pgTable("categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionAr: textOrEmpty("description_ar"),
  descriptionEn: textOrEmpty("description_en"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const authors = pgTable("authors", {
  id: id(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  bioAr: textOrEmpty("bio_ar"),
  bioEn: textOrEmpty("bio_en"),
  createdAt: createdAt(),
});

// Full-text search over both languages. The 'simple' configuration does no
// stemming, so Arabic and English words are matched as written.
const booksSearchVector = sql`
  setweight(to_tsvector('simple', coalesce(title_ar, '') || ' ' || coalesce(title_en, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(author_name_ar, '') || ' ' || coalesce(author_name_en, '') || ' ' || coalesce(isbn, '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(description_ar, '') || ' ' || coalesce(description_en, '')), 'C')`;

export const books = pgTable(
  "books",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    authorId: uuid("author_id").references(() => authors.id, { onDelete: "set null" }),
    authorNameAr: text("author_name_ar").notNull(),
    authorNameEn: text("author_name_en").notNull(),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    language: text("language", { enum: BOOK_LANGUAGES }).notNull().default("ar"),
    isbn: textOrEmpty("isbn"),
    publicationYear: integer("publication_year"),
    descriptionAr: textOrEmpty("description_ar"),
    descriptionEn: textOrEmpty("description_en"),
    coverUrl: text("cover_url"),
    /** Cloudinary public_id of the cover, needed to delete it. */
    coverPublicId: text("cover_public_id"),
    isRare: boolean("is_rare").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    isRescued: boolean("is_rescued").notNull().default(false),
    rescueStoryAr: textOrEmpty("rescue_story_ar"),
    rescueStoryEn: textOrEmpty("rescue_story_en"),
    isDemo: boolean("is_demo").notNull().default(false),
    archived: boolean("archived").notNull().default(false),
    searchVector: tsvector("search_vector").generatedAlwaysAs(booksSearchVector),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("books_language", oneOf(t.language, BOOK_LANGUAGES)),
    check("books_publication_year", sql`${t.publicationYear} IS NULL OR ${t.publicationYear} BETWEEN 1 AND 2100`),
    index("books_category_id_idx").on(t.categoryId),
    index("books_author_id_idx").on(t.authorId),
    index("books_search_vector_idx").using("gin", t.searchVector),
  ],
);

export const bookCopies = pgTable(
  "book_copies",
  {
    id: id(),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    inventoryCode: text("inventory_code").notNull().unique(),
    condition: text("condition", { enum: COPY_CONDITIONS }).notNull().default("good"),
    shelfCode: textOrEmpty("shelf_code"),
    status: text("status", { enum: COPY_STATUSES }).notNull().default("available"),
    notes: textOrEmpty("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("book_copies_condition", oneOf(t.condition, COPY_CONDITIONS)),
    check("book_copies_status", oneOf(t.status, COPY_STATUSES)),
    index("book_copies_book_id_idx").on(t.bookId),
  ],
);

// ---------------------------------------------------------------------------
// Circulation
// ---------------------------------------------------------------------------

export const reservations = pgTable(
  "reservations",
  {
    id: id(),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    copyId: uuid("copy_id")
      .notNull()
      .references(() => bookCopies.id, { onDelete: "cascade" }),
    // Users with circulation history are deactivated, never deleted.
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: text("status", { enum: RESERVATION_STATUSES }).notNull().default("pending"),
    notes: textOrEmpty("notes"),
    requestedAt: timestamptz("requested_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at"),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamptz("approved_at"),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("reservations_status", oneOf(t.status, RESERVATION_STATUSES)),
    // Last line of defence against double booking: one active reservation per copy.
    uniqueIndex("reservations_one_active_per_copy")
      .on(t.copyId)
      .where(sql`${t.status} IN ${sqlList(ACTIVE_RESERVATION_STATUSES)}`),
    index("reservations_user_id_idx").on(t.userId),
    index("reservations_status_idx").on(t.status),
  ],
);

export const loans = pgTable(
  "loans",
  {
    id: id(),
    reservationId: uuid("reservation_id").references(() => reservations.id, { onDelete: "set null" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    copyId: uuid("copy_id")
      .notNull()
      .references(() => bookCopies.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    checkedOutBy: uuid("checked_out_by").references(() => users.id, { onDelete: "set null" }),
    checkedOutAt: timestamptz("checked_out_at").notNull().defaultNow(),
    dueDate: timestamptz("due_date").notNull(),
    returnedAt: timestamptz("returned_at"),
    renewalCount: integer("renewal_count").notNull().default(0),
    status: text("status", { enum: LOAN_STATUSES }).notNull().default("active"),
    notes: textOrEmpty("notes"),
    /** Set by the daily job so a reader gets each email only once. */
    reminderSentAt: timestamptz("reminder_sent_at"),
    overdueNotifiedAt: timestamptz("overdue_notified_at"),
    createdAt: createdAt(),
  },
  (t) => [
    check("loans_status", oneOf(t.status, LOAN_STATUSES)),
    check("loans_renewal_count", sql`${t.renewalCount} >= 0`),
    check("loans_due_after_checkout", sql`${t.dueDate} > ${t.checkedOutAt}`),
    uniqueIndex("loans_one_active_per_copy")
      .on(t.copyId)
      .where(sql`${t.status} IN ${sqlList(ACTIVE_LOAN_STATUSES)}`),
    index("loans_user_id_idx").on(t.userId),
    index("loans_status_due_date_idx").on(t.status, t.dueDate),
  ],
);

export const favorites = pgTable(
  "favorites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId] })],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    bodyAr: textOrEmpty("body_ar"),
    bodyEn: textOrEmpty("body_en"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_id_created_at_idx").on(t.userId, t.createdAt)],
);

// ---------------------------------------------------------------------------
// Rescued books archive
// ---------------------------------------------------------------------------

export const rescuedBooks = pgTable("rescued_books", {
  id: id(),
  bookId: uuid("book_id").references(() => books.id, { onDelete: "set null" }),
  slug: text("slug").notNull().unique(),
  titleAr: text("title_ar").notNull(),
  titleEn: text("title_en").notNull(),
  authorAr: text("author_ar").notNull(),
  authorEn: text("author_en").notNull(),
  originLocationAr: textOrEmpty("origin_location_ar"),
  originLocationEn: textOrEmpty("origin_location_en"),
  rescuedDate: date("rescued_date"),
  conditionAr: textOrEmpty("condition_ar"),
  conditionEn: textOrEmpty("condition_en"),
  culturalSignificanceAr: textOrEmpty("cultural_significance_ar"),
  culturalSignificanceEn: textOrEmpty("cultural_significance_en"),
  rescueStoryAr: textOrEmpty("rescue_story_ar"),
  rescueStoryEn: textOrEmpty("rescue_story_en"),
  imageUrl: text("image_url"),
  imagePublicId: text("image_public_id"),
  approvedForPublication: boolean("approved_for_publication").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export const events = pgTable(
  "events",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    category: text("category").notNull().default("workshop"),
    descriptionAr: textOrEmpty("description_ar"),
    descriptionEn: textOrEmpty("description_en"),
    eventDate: timestamptz("event_date").notNull(),
    endDate: timestamptz("end_date"),
    locationAr: textOrEmpty("location_ar"),
    locationEn: textOrEmpty("location_en"),
    targetAudienceAr: textOrEmpty("target_audience_ar"),
    targetAudienceEn: textOrEmpty("target_audience_en"),
    capacity: integer("capacity").notNull().default(30),
    registeredCount: integer("registered_count").notNull().default(0),
    imageUrl: text("image_url"),
    imagePublicId: text("image_public_id"),
    status: text("status", { enum: EVENT_STATUSES }).notNull().default("upcoming"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("events_status", oneOf(t.status, EVENT_STATUSES)),
    check("events_capacity", sql`${t.capacity} > 0`),
    check("events_registered_count", sql`${t.registeredCount} BETWEEN 0 AND ${t.capacity}`),
    check("events_end_after_start", sql`${t.endDate} IS NULL OR ${t.endDate} >= ${t.eventDate}`),
    index("events_status_event_date_idx").on(t.status, t.eventDate),
  ],
);

export const eventRegistrations = pgTable(
  "event_registrations",
  {
    id: id(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: textOrEmpty("phone"),
    notes: textOrEmpty("notes"),
    attended: boolean("attended").notNull().default(false),
    status: text("status", { enum: EVENT_REGISTRATION_STATUSES }).notNull().default("confirmed"),
    createdAt: createdAt(),
  },
  (t) => [
    check("event_registrations_status", oneOf(t.status, EVENT_REGISTRATION_STATUSES)),
    check("event_registrations_full_name", lengthBetween(t.fullName, LIMITS.personName.min, LIMITS.personName.max)),
    check("event_registrations_email", validEmail(t.email)),
    check("event_registrations_phone", maxLength(t.phone, LIMITS.phone.max)),
    uniqueIndex("event_registrations_one_per_email")
      .on(t.eventId, sql`lower(${t.email})`)
      .where(sql`${t.status} = 'confirmed'`),
    index("event_registrations_user_id_idx").on(t.userId),
  ],
);

// ---------------------------------------------------------------------------
// Articles and podcast episodes
// ---------------------------------------------------------------------------

export const articles = pgTable(
  "articles",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    kind: text("kind", { enum: ARTICLE_KINDS }).notNull().default("article"),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    excerptAr: textOrEmpty("excerpt_ar"),
    excerptEn: textOrEmpty("excerpt_en"),
    contentAr: textOrEmpty("content_ar"),
    contentEn: textOrEmpty("content_en"),
    authorNameAr: textOrEmpty("author_name_ar"),
    authorNameEn: textOrEmpty("author_name_en"),
    imageUrl: text("image_url"),
    imagePublicId: text("image_public_id"),
    audioUrl: text("audio_url"),
    durationMinutes: integer("duration_minutes"),
    published: boolean("published").notNull().default(true),
    publishedAt: timestamptz("published_at").notNull().defaultNow(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("articles_kind", oneOf(t.kind, ARTICLE_KINDS)),
    check("articles_duration", sql`${t.durationMinutes} IS NULL OR ${t.durationMinutes} > 0`),
    index("articles_kind_published_at_idx").on(t.kind, t.publishedAt),
  ],
);

// ---------------------------------------------------------------------------
// Visitor requests (donations, volunteers, partners, contact)
// Length limits match migration 0001 and the zod schemas in @phoenix/shared.
// ---------------------------------------------------------------------------

export const donationRequests = pgTable(
  "donation_requests",
  {
    id: id(),
    donorName: text("donor_name").notNull(),
    email: text("email").notNull(),
    phone: textOrEmpty("phone"),
    donationType: text("donation_type", { enum: DONATION_TYPES }).notNull().default("books"),
    bookTitles: textOrEmpty("book_titles"),
    quantity: integer("quantity").notNull().default(1),
    notes: textOrEmpty("notes"),
    status: text("status", { enum: DONATION_STATUSES }).notNull().default("pending"),
    staffNotes: textOrEmpty("staff_notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("donation_requests_type", oneOf(t.donationType, DONATION_TYPES)),
    check("donation_requests_status", oneOf(t.status, DONATION_STATUSES)),
    check(
      "donation_requests_quantity",
      sql`${t.quantity} BETWEEN ${sql.raw(String(LIMITS.donation.quantityMin))} AND ${sql.raw(String(LIMITS.donation.quantityMax))}`,
    ),
    check("donation_requests_donor_name", lengthBetween(t.donorName, LIMITS.personName.min, LIMITS.personName.max)),
    check("donation_requests_email", validEmail(t.email)),
    check("donation_requests_phone", maxLength(t.phone, LIMITS.phone.max)),
    check("donation_requests_book_titles", maxLength(t.bookTitles, LIMITS.donation.bookTitlesMax)),
    check("donation_requests_notes", maxLength(t.notes, LIMITS.donation.notesMax)),
    index("donation_requests_status_idx").on(t.status, t.createdAt),
  ],
);

export const volunteerRequests = pgTable(
  "volunteer_requests",
  {
    id: id(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: textOrEmpty("phone"),
    skills: textOrEmpty("skills"),
    availability: textOrEmpty("availability"),
    motivation: textOrEmpty("motivation"),
    status: text("status", { enum: VOLUNTEER_STATUSES }).notNull().default("pending"),
    staffNotes: textOrEmpty("staff_notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("volunteer_requests_status", oneOf(t.status, VOLUNTEER_STATUSES)),
    check("volunteer_requests_full_name", lengthBetween(t.fullName, LIMITS.personName.min, LIMITS.personName.max)),
    check("volunteer_requests_email", validEmail(t.email)),
    check("volunteer_requests_phone", maxLength(t.phone, LIMITS.phone.max)),
    check("volunteer_requests_skills", maxLength(t.skills, LIMITS.volunteer.skillsMax)),
    check("volunteer_requests_availability", maxLength(t.availability, LIMITS.volunteer.availabilityMax)),
    check("volunteer_requests_motivation", maxLength(t.motivation, LIMITS.volunteer.motivationMax)),
    index("volunteer_requests_status_idx").on(t.status, t.createdAt),
  ],
);

export const partners = pgTable(
  "partners",
  {
    id: id(),
    organizationName: text("organization_name").notNull(),
    contactName: textOrEmpty("contact_name"),
    email: textOrEmpty("email"),
    websiteUrl: textOrEmpty("website_url"),
    partnershipType: text("partnership_type").notNull().default("cultural"),
    descriptionAr: textOrEmpty("description_ar"),
    descriptionEn: textOrEmpty("description_en"),
    isPublic: boolean("is_public").notNull().default(false),
    status: text("status", { enum: PARTNER_STATUSES }).notNull().default("inquiry"),
    staffNotes: textOrEmpty("staff_notes"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("partners_status", oneOf(t.status, PARTNER_STATUSES)),
    check(
      "partners_organization_name",
      lengthBetween(t.organizationName, LIMITS.partner.organizationName.min, LIMITS.partner.organizationName.max),
    ),
    check("partners_email", sql`${t.email} = '' OR (${validEmail(t.email)})`),
    check("partners_website_url", maxLength(t.websiteUrl, LIMITS.partner.websiteMax)),
    index("partners_status_idx").on(t.status, t.createdAt),
  ],
);

export const contactMessages = pgTable(
  "contact_messages",
  {
    id: id(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: text("status", { enum: CONTACT_MESSAGE_STATUSES }).notNull().default("unread"),
    staffNotes: textOrEmpty("staff_notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("contact_messages_status", oneOf(t.status, CONTACT_MESSAGE_STATUSES)),
    check("contact_messages_full_name", lengthBetween(t.fullName, LIMITS.personName.min, LIMITS.personName.max)),
    check("contact_messages_email", validEmail(t.email)),
    check("contact_messages_subject", lengthBetween(t.subject, LIMITS.contact.subject.min, LIMITS.contact.subject.max)),
    check("contact_messages_message", lengthBetween(t.message, LIMITS.contact.message.min, LIMITS.contact.message.max)),
    index("contact_messages_status_idx").on(t.status, t.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// Settings and audit log
// ---------------------------------------------------------------------------

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: textOrEmpty("entity_id"),
    /** Free-form context, usually `{ before, after }` for updates. */
    details: jsonb("details").notNull().default({}),
    ip: textOrEmpty("ip"),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_logs_created_at_idx").on(t.createdAt),
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
    index("audit_logs_actor_id_idx").on(t.actorId),
  ],
);
