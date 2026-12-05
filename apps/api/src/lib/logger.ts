import { pino } from "pino";

import { env } from "../config/env";

export const logger = pino({
  level: env.LOG_LEVEL,
  // Readable output while developing; plain JSON in production for log collectors.
  transport: env.NODE_ENV === "development" ? { target: "pino-pretty", options: { colorize: true } } : undefined,
  redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
});
