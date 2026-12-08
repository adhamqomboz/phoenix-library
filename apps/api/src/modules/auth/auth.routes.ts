import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  tokenSchema,
} from "@phoenix/shared";
import { Router } from "express";

import { authenticate, optionalAuth } from "../../middlewares/auth";
import { authRateLimit } from "../../middlewares/rate-limit";
import { validate } from "../../middlewares/validate";
import * as c from "./auth.controller";

export const authRouter = Router();

authRouter.post("/register", authRateLimit, validate({ body: registerSchema }), c.register);
authRouter.post("/login", authRateLimit, validate({ body: loginSchema }), c.login);
authRouter.post("/refresh", c.refresh);
authRouter.post("/logout", optionalAuth, c.logout);
authRouter.post("/logout-all", authenticate, c.logoutAll);
authRouter.get("/me", authenticate, c.me);

authRouter.post("/verify-email", validate({ body: tokenSchema }), c.verifyEmail);
authRouter.post("/resend-verification", authRateLimit, validate({ body: resendVerificationSchema }), c.resendVerification);
authRouter.post("/forgot-password", authRateLimit, validate({ body: forgotPasswordSchema }), c.forgotPassword);
authRouter.post("/reset-password", authRateLimit, validate({ body: resetPasswordSchema }), c.resetPassword);
authRouter.post(
  "/change-password",
  authRateLimit,
  authenticate,
  validate({ body: changePasswordSchema }),
  c.changePassword,
);

authRouter.get("/google", c.googleStart);
authRouter.get("/google/callback", c.googleCallback);
