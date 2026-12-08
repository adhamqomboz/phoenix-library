import "server-only";

import type { ApiErrorBody } from "@phoenix/shared";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

// Server Components talk to Express directly, not through the /api rewrite.
const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

function buildUrl(path: string, query?: Query) {
  const url = new URL(`/api${path}`, API_URL);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  return url;
}

/**
 * GET from the API. `withCookies` forwards the visitor's cookies, for data that
 * depends on who is signed in. A 404 renders the not-found page.
 */
export async function apiGet<T>(path: string, options: { query?: Query; withCookies?: boolean } = {}): Promise<T> {
  const headers: HeadersInit = { accept: "application/json" };
  if (options.withCookies) headers.cookie = (await cookies()).toString();

  const res = await fetch(buildUrl(path, options.query), { headers, cache: "no-store" });
  if (res.status === 404) notFound();
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiRequestError(res.status, body?.error.code ?? "HTTP_ERROR", body?.error.message ?? res.statusText);
  }
  return (await res.json()) as T;
}

/** Like apiGet, but returns null instead of throwing (for optional page sections). */
export async function apiGetOrNull<T>(path: string, options?: { query?: Query; withCookies?: boolean }) {
  try {
    return await apiGet<T>(path, options);
  } catch (err) {
    if (err instanceof ApiRequestError || err instanceof TypeError) return null;
    throw err;
  }
}
