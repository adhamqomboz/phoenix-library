import { z } from "zod";

import { DONATION_TYPES } from "../constants";
import { EMAIL_PATTERN, LIMITS } from "../limits";

// Public visitor forms. The status of a new request is always set by the server,
// so it is deliberately absent from every schema here.

const personName = z.string().trim().min(LIMITS.personName.min).max(LIMITS.personName.max);

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(LIMITS.email.min)
  .max(LIMITS.email.max)
  .regex(EMAIL_PATTERN, "Invalid email address");

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

/** Hidden field that real visitors leave empty. Bots tend to fill it. */
const honeypot = z.string().max(0).optional();

export const donationRequestSchema = z.object({
  donorName: personName,
  email: emailField,
  phone: optionalText(LIMITS.phone.max),
  donationType: z.enum(DONATION_TYPES).default("books"),
  bookTitles: optionalText(LIMITS.donation.bookTitlesMax),
  quantity: z.coerce.number().int().min(LIMITS.donation.quantityMin).max(LIMITS.donation.quantityMax).default(1),
  notes: optionalText(LIMITS.donation.notesMax),
  fax: honeypot,
});
export type DonationRequestInput = z.input<typeof donationRequestSchema>;

export const volunteerRequestSchema = z.object({
  fullName: personName,
  email: emailField,
  phone: optionalText(LIMITS.phone.max),
  skills: optionalText(LIMITS.volunteer.skillsMax),
  availability: optionalText(LIMITS.volunteer.availabilityMax),
  motivation: optionalText(LIMITS.volunteer.motivationMax),
  fax: honeypot,
});
export type VolunteerRequestInput = z.input<typeof volunteerRequestSchema>;

export const contactMessageSchema = z.object({
  fullName: personName,
  email: emailField,
  subject: z.string().trim().min(LIMITS.contact.subject.min).max(LIMITS.contact.subject.max),
  message: z.string().trim().min(LIMITS.contact.message.min).max(LIMITS.contact.message.max),
  fax: honeypot,
});
export type ContactMessageInput = z.input<typeof contactMessageSchema>;

export const partnerInquirySchema = z.object({
  organizationName: z.string().trim().min(LIMITS.partner.organizationName.min).max(LIMITS.partner.organizationName.max),
  contactName: optionalText(LIMITS.partner.contactNameMax),
  email: emailField,
  websiteUrl: z
    .union([z.literal(""), z.url().max(LIMITS.partner.websiteMax)])
    .optional()
    .default(""),
  partnershipType: z.string().trim().min(1).max(50).optional().default("cultural"),
  description: optionalText(LIMITS.partner.descriptionMax),
  fax: honeypot,
});
export type PartnerInquiryInput = z.input<typeof partnerInquirySchema>;
