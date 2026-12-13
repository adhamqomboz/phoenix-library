import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import { routing } from "./i18n/routing";
import { isPreviewToken, PREVIEW_HEADER, PREVIEW_PARAM } from "./lib/preview";

const intl = createMiddleware(routing);

/** Set by the API next to the auth cookies. It only says "a sign-in exists"; the API checks the real thing. */
const SESSION_HINT_COOKIE = "phx_session";
const PROTECTED = /^\/(ar|en)\/(reader|admin)(\/|$)/;

/**
 * The admin editor's live preview loads pages with ?phx_preview=<token>; the token travels to the
 * message loader as a request header (see i18n/request.ts). A header sent by the browser is dropped.
 */
function withPreviewHeader(request: NextRequest): NextRequest {
  const token = request.nextUrl.searchParams.get(PREVIEW_PARAM);
  if (!request.headers.has(PREVIEW_HEADER) && !token) return request;
  const headers = new Headers(request.headers);
  headers.delete(PREVIEW_HEADER);
  if (isPreviewToken(token)) headers.set(PREVIEW_HEADER, token);
  return new NextRequest(request, { headers });
}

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

  return intl(withPreviewHeader(request));
}

export const config = {
  // Everything except the API, Next.js internals and files with an extension (images, favicon...).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
