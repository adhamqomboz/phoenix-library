import type { Paginated, PaginationQuery } from "@phoenix/shared";

export const pageOffset = ({ page, limit }: PaginationQuery) => (page - 1) * limit;

export function toPage<T>(data: T[], total: number, { page, limit }: PaginationQuery): Paginated<T> {
  return { data, meta: { page, limit, total } };
}
