import { z } from "zod";

import { LOCALES } from "../constants";
import { LIMITS } from "../limits";
import { emailField } from "./forms";

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(LIMITS.personName.min).max(LIMITS.personName.max),
  phone: z.string().trim().max(LIMITS.phone.max).optional().default(""),
  bio: z.string().trim().max(1000).optional().default(""),
  preferredLanguage: z.enum(LOCALES).default("ar"),
});
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;

export const createReservationSchema = z.object({
  copyId: z.uuid(),
  notes: z.string().trim().max(500).optional().default(""),
});
export type CreateReservationInput = z.input<typeof createReservationSchema>;

export const favoriteSchema = z.object({
  bookId: z.uuid(),
});
export type FavoriteInput = z.input<typeof favoriteSchema>;

export const registerEventSchema = z.object({
  fullName: z.string().trim().min(LIMITS.personName.min).max(LIMITS.personName.max),
  email: emailField,
  phone: z.string().trim().max(LIMITS.phone.max).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});
export type RegisterEventInput = z.input<typeof registerEventSchema>;
