import type { AppRole } from "@phoenix/shared";

declare global {
  namespace Express {
    interface Request {
      /** Set by the authenticate middleware. */
      user?: {
        id: string;
        email: string;
        roles: AppRole[];
        /** The session family of the current sign-in (JWT `sid`). */
        sessionFamilyId: string;
      };
    }
  }
}

export {};
