import { z } from "zod";

export const MAX_PAGE_SIZE = 100;

/** `?page=&limit=` on every list endpoint. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});
export type PaginationQuery = z.output<typeof paginationQuerySchema>;

export const uuidParamSchema = z.object({ id: z.uuid() });
