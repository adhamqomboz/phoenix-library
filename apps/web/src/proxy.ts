import createMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";

import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

/** Set by the API next to the auth cookies. It only says "a sign-in exists"; the API checks the real thing. */
const SESSION_HINT_COOKIE = "phx_session";
const PROTECTED = /^\/(ar|en)\/(reader|admin)(\/|$)/;

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (PROTECTED.test(pathname) && !request.cookies.has(SESSION_HINT_COOKIE)) {
    const locale = pathname.split("/")[1];
    const url = new URL(`/${locale}/auth/login`, request.url);
    url.searchParams.set("next", pathname + search);
    const res = NextResponse.redirect(url);
    res.headers.set("cache-control", "no-store");
    return res;
  }

  return intl(request);
}

export const config = {
  // Everything except the API, Next.js internals and files with an extension (images, favicon...).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
