import { bookListQuerySchema, paginationQuerySchema, slugParamSchema } from "@phoenix/shared";
import { Router } from "express";

import { validate, validQuery } from "../../middlewares/validate";
import * as catalog from "./catalog.service";

export const catalogRouter = Router();

catalogRouter.get("/categories", async (_req, res) => {
  res.json(await catalog.listCategories());
});

catalogRouter.get("/books", validate({ query: bookListQuerySchema }), async (req, res) => {
  res.json(await catalog.listBooks(validQuery(req, bookListQuerySchema)));
});

catalogRouter.get("/books/:slug", validate({ params: slugParamSchema }), async (req, res) => {
  res.json(await catalog.getBook(req.params.slug as string));
});

catalogRouter.get("/rescued-books", validate({ query: paginationQuerySchema }), async (req, res) => {
  res.json(await catalog.listRescuedBooks(validQuery(req, paginationQuerySchema)));
});
