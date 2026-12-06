import type { Request, RequestHandler } from "express";
import type { z } from "zod";

interface Schemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

/**
 * Validates and replaces req.body / req.query / req.params with the parsed
 * values (trimmed, coerced, defaults applied). A ZodError goes to errorHandler,
 * which answers 422 with the field errors.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    if (schemas.params) req.params = schemas.params.parse(req.params) as typeof req.params;
    // Express 5 exposes req.query as a getter, so it is redefined instead of assigned.
    if (schemas.query) {
      Object.defineProperty(req, "query", { value: schemas.query.parse(req.query), writable: true, enumerable: true });
    }
    if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
    next();
  };
}

/** req.query after validate({ query: schema }) ran, typed by that schema. */
export const validQuery = <S extends z.ZodType>(req: Request, _schema: S) => req.query as unknown as z.output<S>;
