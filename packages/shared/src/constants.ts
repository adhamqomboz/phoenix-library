export const APP_ROLES = ["reader", "librarian", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const STAFF_ROLES: readonly AppRole[] = ["librarian", "admin"];

export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

// ---------------------------------------------------------------------------
// Allowed values for status/kind columns. The database CHECK constraints are
// generated from these lists, so the API, the web app and Postgres agree.
// ---------------------------------------------------------------------------

export const BOOK_LANGUAGES = ["ar", "en", "bilingual"] as const;
export type BookLanguage = (typeof BOOK_LANGUAGES)[number];

export const COPY_CONDITIONS = ["excellent", "good", "fair", "fragile", "restored"] as const;
export type CopyCondition = (typeof COPY_CONDITIONS)[number];

export const COPY_STATUSES = ["available", "reserved", "loaned", "reference_only", "maintenance", "lost"] as const;
export type CopyStatus = (typeof COPY_STATUSES)[number];

export const RESERVATION_STATUSES = ["pending", "approved", "checked_out", "returned", "overdue", "cancelled"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
/** A copy can hold at most one reservation in one of these states. */
export const ACTIVE_RESERVATION_STATUSES = ["pending", "approved", "checked_out", "overdue"] as const;

export const LOAN_STATUSES = ["active", "returned", "overdue", "lost"] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];
/** A copy can be in at most one loan in one of these states. */
export const ACTIVE_LOAN_STATUSES = ["active", "overdue"] as const;

export const EVENT_STATUSES = ["upcoming", "completed", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_REGISTRATION_STATUSES = ["confirmed", "cancelled"] as const;
export type EventRegistrationStatus = (typeof EVENT_REGISTRATION_STATUSES)[number];

export const ARTICLE_KINDS = ["article", "news", "review", "story", "podcast"] as const;
export type ArticleKind = (typeof ARTICLE_KINDS)[number];

export const DONATION_TYPES = ["books", "financial_inquiry", "equipment"] as const;
export type DonationType = (typeof DONATION_TYPES)[number];

export const DONATION_STATUSES = ["pending", "approved", "received", "declined"] as const;
export type DonationStatus = (typeof DONATION_STATUSES)[number];

export const VOLUNTEER_STATUSES = ["pending", "approved", "active", "declined"] as const;
export type VolunteerStatus = (typeof VOLUNTEER_STATUSES)[number];

export const PARTNER_STATUSES = ["inquiry", "active", "archived"] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

export const CONTACT_MESSAGE_STATUSES = ["unread", "read", "replied"] as const;
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number];

export const EMAIL_TOKEN_TYPES = ["verify_email", "reset_password"] as const;
export type EmailTokenType = (typeof EMAIL_TOKEN_TYPES)[number];

// ---------------------------------------------------------------------------
// Site settings (key/value rows in the site_settings table).
// ---------------------------------------------------------------------------

export interface SiteSettings {
  borrowing_duration_days: { days: number };
  max_renewals: { count: number };
  max_active_loans: { count: number };
  /** How long an approved reservation waits for pickup before it is cancelled. */
  reservation_pickup_days: { days: number };
  official_donation_url: { url: string };
  instagram_url: { url: string };
  contact_info: {
    email: string;
    working_hours_ar: string;
    working_hours_en: string;
    location_ar: string;
    location_en: string;
  };
}
export type SiteSettingKey = keyof SiteSettings;

/** Settings any visitor may read. Everything else is staff-only. */
export const PUBLIC_SITE_SETTING_KEYS = [
  "borrowing_duration_days",
  "max_renewals",
  "max_active_loans",
  "official_donation_url",
  "instagram_url",
  "contact_info",
] as const satisfies readonly SiteSettingKey[];
