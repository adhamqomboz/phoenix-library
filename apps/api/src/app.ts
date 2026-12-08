import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";

import { logger } from "./lib/logger";
import { verifyOrigin } from "./middlewares/csrf";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler";
import { adminRouter } from "./modules/admin/admin.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { catalogRouter } from "./modules/catalog/catalog.routes";
import { contentRouter } from "./modules/content/content.routes";
import { formsRouter } from "./modules/forms/forms.routes";
import { healthRouter } from "./modules/health/health.routes";
import { readerRouter } from "./modules/reader/reader.routes";
import { siteRouter } from "./modules/site/site.routes";

export function createApp() {
  const app = express();

  // The API sits behind the Next.js proxy (and a load balancer in production).
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(helmet());
  // Logger first, so errors from the body parser are logged with the request.
  app.use(pinoHttp({ logger }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(verifyOrigin());

  const api = express.Router();
  api.use("/health", healthRouter);
  api.use("/auth", authRouter);
  api.use(catalogRouter);
  api.use(contentRouter);
  api.use(siteRouter);
  api.use(formsRouter);
  api.use(readerRouter);
  api.use("/admin", adminRouter);
  app.use("/api", api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
