// Field length limits. Postgres CHECK constraints and the zod schemas both read
// from here, so a value the form accepts is never rejected by the database.
// Source: the old project's migration 0001 (public form policies).

/** Same pattern as the old RLS policies: something@something.tld, no spaces. */
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** The same pattern written for Postgres' case-insensitive regex operator (~*). */
export const EMAIL_PATTERN_SQL = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$";

export const LIMITS = {
  personName: { min: 2, max: 150 },
  email: { min: 5, max: 255 },
  phone: { max: 50 },
  donation: { quantityMin: 1, quantityMax: 10_000, bookTitlesMax: 2000, notesMax: 2000 },
  volunteer: { skillsMax: 1000, availabilityMax: 500, motivationMax: 2000 },
  contact: { subject: { min: 2, max: 200 }, message: { min: 2, max: 5000 } },
  partner: { organizationName: { min: 2, max: 200 }, contactNameMax: 150, websiteMax: 500, descriptionMax: 2000 },
  password: { min: 8, max: 128 },
} as const;
