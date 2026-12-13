import { createApp } from "./app";
import { env } from "./config/env";
import { pool } from "./db";
import { startScheduler } from "./jobs/scheduler";
import { verifyCloudinaryCredentials } from "./lib/cloudinary";
import { logger } from "./lib/logger";

const app = createApp();
const schedulerTask = startScheduler();

const server = app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
  void verifyCloudinaryCredentials();
});

function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  schedulerTask.stop();
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  // Force exit if open connections keep the server alive.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
