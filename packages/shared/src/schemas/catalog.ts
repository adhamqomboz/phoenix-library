import { z } from "zod";

import { ARTICLE_KINDS, BOOK_LANGUAGES } from "../constants";
import { paginationQuerySchema } from "./common";

/** "true"/"1" → true, "false"/"0" → false, missing → undefined (no filter). */
const flag = z
  .enum(["true", "false", "1", "0"])
  .transform((v) => v === "true" || v === "1")
  .optional();

export const BOOK_SORTS = ["relevance", "newest", "title_ar", "title_en", "year"] as const;
export type BookSort = (typeof BOOK_SORTS)[number];

export const bookListQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(100).optional(),
  language: z.enum(BOOK_LANGUAGES).optional(),
  rare: flag,
  rescued: flag,
  featured: flag,
  /** Default: relevance when searching, otherwise newest. */
  sort: z.enum(BOOK_SORTS).optional(),
});
export type BookListQuery = z.input<typeof bookListQuerySchema>;

export const EVENT_WHEN = ["upcoming", "past", "all"] as const;
export const eventListQuerySchema = paginationQuerySchema.extend({
  when: z.enum(EVENT_WHEN).default("upcoming"),
  category: z.string().trim().max(100).optional(),
});
export type EventListQuery = z.input<typeof eventListQuerySchema>;

export const articleListQuerySchema = paginationQuerySchema.extend({
  kind: z.enum(ARTICLE_KINDS).optional(),
  /** Everything except podcast episodes (the journal page). */
  excludePodcast: flag,
});
export type ArticleListQuery = z.input<typeof articleListQuerySchema>;

export const slugParamSchema = z.object({ slug: z.string().trim().min(1).max(200) });
