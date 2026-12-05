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
