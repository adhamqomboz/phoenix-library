import { Google } from "arctic";

import { env, googleEnabled } from "../config/env";

/** null until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set. */
export const google = googleEnabled
  ? new Google(env.GOOGLE_CLIENT_ID!, env.GOOGLE_CLIENT_SECRET!, env.GOOGLE_REDIRECT_URI)
  : null;

export const GOOGLE_SCOPES = ["openid", "profile", "email"];
