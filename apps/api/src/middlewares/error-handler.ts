import type { ErrorRequestHandler, RequestHandler } from "express";
import type { ApiErrorBody } from "@phoenix/shared";

// Minimal versions for phase 0. Phase 2.1 adds AppError, zod error mapping and error codes.

export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiErrorBody = { error: { code: "NOT_FOUND", message: `Route not found: ${req.method} ${req.path}` } };
  res.status(404).json(body);
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  req.log.error({ err }, "Unhandled error");
  const body: ApiErrorBody = { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } };
  res.status(500).json(body);
};
