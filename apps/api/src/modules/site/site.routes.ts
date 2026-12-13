import { Router } from "express";
import { z } from "zod";

import { notFound } from "../../lib/errors";
import * as siteContent from "./site-content.service";
import * as site from "./site.service";

export const siteRouter = Router();

siteRouter.get("/stats", async (_req, res) => {
  res.json(await site.getPublicStats());
});

siteRouter.get("/settings/public", async (_req, res) => {
  res.json(await site.getPublicSettings());
});

/** The admin's overrides for the site's copy and photos; the web app layers them over its defaults. */
siteRouter.get("/site-content", async (_req, res) => {
  res.json(await siteContent.getSiteContent());
});

/**
 * An admin's unsaved draft, for the editor's live preview. The token is a random UUID the editor
 * made and only ever puts in its own preview frame's URL; the web server reads it from here.
 */
siteRouter.get("/site-content/preview/:token", (req, res) => {
  const token = z.uuid().safeParse(req.params.token);
  const draft = token.success ? siteContent.getPreview(token.data) : null;
  if (!draft) throw notFound("Preview not found or expired");
  res.set("cache-control", "no-store").json(draft);
});
