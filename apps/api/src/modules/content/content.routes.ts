import { articleListQuerySchema, eventListQuerySchema, slugParamSchema } from "@phoenix/shared";
import { Router } from "express";

import { validate, validQuery } from "../../middlewares/validate";
import * as content from "./content.service";

export const contentRouter = Router();

contentRouter.get("/events", validate({ query: eventListQuerySchema }), async (req, res) => {
  res.json(await content.listEvents(validQuery(req, eventListQuerySchema)));
});

contentRouter.get("/events/:slug", validate({ params: slugParamSchema }), async (req, res) => {
  res.json(await content.getEvent(req.params.slug as string));
});

contentRouter.get("/articles", validate({ query: articleListQuerySchema }), async (req, res) => {
  res.json(await content.listArticles(validQuery(req, articleListQuerySchema)));
});

contentRouter.get("/articles/:slug", validate({ params: slugParamSchema }), async (req, res) => {
  res.json(await content.getArticle(req.params.slug as string));
});

contentRouter.get("/partners", async (_req, res) => {
  res.json(await content.listPublicPartners());
});
