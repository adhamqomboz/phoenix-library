// Response shapes shared by the API and its clients.

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface HealthResponse {
  status: "ok";
  uptime: number;
  timestamp: string;
}

/** Response returned by POST /api/auth/register (email verification required before sign-in). */
export interface RegisterResponse {
  email: string;
  verificationRequired: true;
}

/** GET /api/auth/me, and the body returned by login and refresh. */
export interface MeResponse {
  user: {
    id: string;
    email: string;
    emailVerified: boolean;
    hasPassword: boolean;
    hasGoogle: boolean;
    createdAt: string;
  };
  profile: {
    fullName: string;
    phone: string;
    bio: string;
    preferredLanguage: "ar" | "en";
  };
  roles: ("reader" | "librarian" | "admin")[];
}
