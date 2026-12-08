import { z } from "zod";

import { LOCALES } from "../constants";
import { LIMITS } from "../limits";
import { emailField } from "./forms";

export const passwordField = z
  .string()
  .min(LIMITS.password.min, `Password must be at least ${LIMITS.password.min} characters`)
  .max(LIMITS.password.max);

export const registerSchema = z.object({
  email: emailField,
  password: passwordField,
  fullName: z.string().trim().min(LIMITS.personName.min).max(LIMITS.personName.max),
  preferredLanguage: z.enum(LOCALES).default("ar"),
});
export type RegisterInput = z.input<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailField,
  // No length rules here: old passwords must keep working if the policy changes.
  password: z.string().min(1).max(LIMITS.password.max),
});
export type LoginInput = z.input<typeof loginSchema>;

export const tokenSchema = z.object({ token: z.string().min(10).max(200) });

export const resendVerificationSchema = z.object({ email: emailField });

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z.object({
  token: z.string().min(10).max(200),
  password: passwordField,
});

export const changePasswordSchema = z.object({
  /** Not needed for accounts that only had Google sign-in so far. */
  currentPassword: z.string().max(LIMITS.password.max).optional(),
  newPassword: passwordField,
});
