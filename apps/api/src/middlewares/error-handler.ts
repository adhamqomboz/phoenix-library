import type { ApiErrorBody } from "@phoenix/shared";
import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { MulterError } from "multer";
import { ZodError, z } from "zod";

import { AppError } from "../lib/errors";

function send(res: Response, status: number, code: string, message: string, details?: unknown) {
  const body: ApiErrorBody = { error: { code, message, ...(details === undefined ? {} : { details }) } };
  res.status(status).json(body);
}

export const notFoundHandler: RequestHandler = (req, res) => {
  send(res, 404, "NOT_FOUND", `Route not found: ${req.method} ${req.path}`);
};

/** Postgres error codes that mean "the request conflicts with stored data", not a server fault. */
const PG_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  "23505": { status: 409, code: "CONFLICT", message: "This record already exists" },
  "23503": { status: 409, code: "CONFLICT", message: "A related record does not exist or is still in use" },
  "23514": { status: 422, code: "VALIDATION_ERROR", message: "A value is out of the allowed range" },
  "22P02": { status: 400, code: "BAD_REQUEST", message: "Malformed value" },
};

function pgCode(err: unknown): string | undefined {
  // Drizzle wraps the driver error and keeps it as `cause`.
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  const code = e?.cause?.code ?? e?.code;
  return typeof code === "string" ? code : undefined;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    req.log.error({ err }, "Error after response was sent");
    return;
  }

  if (err instanceof AppError) {
    return send(res, err.status, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    return send(res, 422, "VALIDATION_ERROR", "Some fields are invalid", z.flattenError(err));
  }

  if (err instanceof MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return send(res, 413, "PAYLOAD_TOO_LARGE", "Uploaded file exceeds the 5 MB limit");
    }
    return send(res, 400, "BAD_REQUEST", err.message);
  }

  // Errors from express.json(): malformed JSON or an oversized body.
  const bodyErr = err as { type?: string; status?: number };
  if (bodyErr.type === "entity.parse.failed") return send(res, 400, "BAD_REQUEST", "Malformed JSON body");
  if (bodyErr.type === "entity.too.large") return send(res, 413, "PAYLOAD_TOO_LARGE", "Request body is too large");

  const mapped = PG_ERRORS[pgCode(err) ?? ""];
  if (mapped) {
    req.log.warn({ err }, "Database constraint rejected the request");
    return send(res, mapped.status, mapped.code, mapped.message);
  }

  req.log.error({ err }, "Unhandled error");
  send(res, 500, "INTERNAL_ERROR", "Something went wrong");
};
