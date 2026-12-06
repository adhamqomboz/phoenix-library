import { paginationQuerySchema } from "@phoenix/shared";
import cookieParser from "cookie-parser";
import express from "express";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { conflict } from "../src/lib/errors";
import { logger } from "../src/lib/logger";
import { verifyOrigin } from "../src/middlewares/csrf";
import { errorHandler } from "../src/middlewares/error-handler";
import { validate } from "../src/middlewares/validate";

const APP_ORIGIN = "http://localhost:3000";

// A tiny app that wires the core middlewares the same way app.ts does.
function testApp() {
  const app = express();
  app.use(pinoHttp({ logger }));
  app.use(express.json({ limit: "1kb" }));
  app.use(cookieParser());
  app.use(verifyOrigin([APP_ORIGIN]));

  app.get("/items", validate({ query: paginationQuerySchema }), (req, res) => {
    res.json(req.query);
  });
  app.post("/items", validate({ body: z.object({ name: z.string().trim().min(2) }) }), (req, res) => {
    res.status(201).json(req.body);
  });
  app.post("/conflict", () => {
    throw conflict("Already reserved", "COPY_UNAVAILABLE");
  });
  app.post("/db-unique", () => {
    throw Object.assign(new Error("duplicate key"), { cause: { code: "23505" } });
  });
  app.get("/boom", () => {
    throw new Error("secret internal detail");
  });

  app.use(errorHandler);
  return app;
}

describe("core middlewares", () => {
  const app = testApp();

  it("applies pagination defaults and coerces numbers", async () => {
    const res = await request(app).get("/items?page=3");
    expect(res.body).toEqual({ page: 3, limit: 20 });
  });

  it("answers 422 with field errors when validation fails", async () => {
    const res = await request(app).get("/items?limit=500");
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.fieldErrors.limit).toBeDefined();
  });

  it("replaces the body with the parsed value", async () => {
    const res = await request(app).post("/items").send({ name: "  Phoenix  ", extra: "dropped" });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ name: "Phoenix" });
  });

  it("maps AppError, Postgres errors, bad JSON and large bodies", async () => {
    const appErr = await request(app).post("/conflict");
    expect(appErr.status).toBe(409);
    expect(appErr.body.error).toEqual({ code: "COPY_UNAVAILABLE", message: "Already reserved" });

    expect((await request(app).post("/db-unique")).status).toBe(409);

    const badJson = await request(app).post("/items").set("content-type", "application/json").send("{oops");
    expect(badJson.status).toBe(400);

    const big = await request(app)
      .post("/items")
      .send({ name: "x".repeat(2000) });
    expect(big.status).toBe(413);
  });

  it("hides internal error messages", async () => {
    const res = await request(app).get("/boom");
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(res.body)).not.toContain("secret");
  });
});

describe("CSRF origin check", () => {
  const app = testApp();
  const body = { name: "Phoenix" };

  it("accepts writes from our own origin", async () => {
    const res = await request(app).post("/items").set("Origin", APP_ORIGIN).set("Cookie", "a=1").send(body);
    expect(res.status).toBe(201);
  });

  it("refuses writes from another origin", async () => {
    const res = await request(app).post("/items").set("Origin", "https://evil.example").send(body);
    expect(res.status).toBe(403);
  });

  it("falls back to Referer when Origin is missing", async () => {
    const ok = await request(app)
      .post("/items")
      .set("Referer", `${APP_ORIGIN}/ar/support`)
      .set("Cookie", "a=1")
      .send(body);
    expect(ok.status).toBe(201);
  });

  it("refuses cookie-carrying writes with no origin at all", async () => {
    const res = await request(app).post("/items").set("Cookie", "a=1").send(body);
    expect(res.status).toBe(403);
  });

  it("lets cookie-less clients and reads through", async () => {
    expect((await request(app).post("/items").send(body)).status).toBe(201);
    expect((await request(app).get("/items").set("Origin", "https://evil.example")).status).toBe(200);
  });
});
