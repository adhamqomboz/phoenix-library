import { defineConfig } from "vitest/config";

// Tests run against a separate database (created by docker/postgres/init.sql).
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://phoenix:phoenix@localhost:5432/phoenix_test";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    // Test files share one database, so they run one after another.
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      DATABASE_URL: TEST_DATABASE_URL,
      // Keep external providers switched off in tests even when a developer's .env has real keys.
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      RESEND_API_KEY: "",
    },
  },
});
