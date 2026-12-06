import { Router } from "express";

import * as site from "./site.service";

export const siteRouter = Router();

siteRouter.get("/stats", async (_req, res) => {
  res.json(await site.getPublicStats());
});

siteRouter.get("/settings/public", async (_req, res) => {
  res.json(await site.getPublicSettings());
});
