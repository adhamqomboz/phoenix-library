import { defineConfig } from "@playwright/test";

const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgres://phoenix:phoenix@localhost:5432/phoenix_test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: "http://localhost:3001",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npm run build -w @phoenix/api && npm run start -w @phoenix/api",
      port: 4001,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        NODE_ENV: "test",
        PORT: "4001",
        APP_URL: "http://localhost:3001",
        DATABASE_URL: TEST_DB,
        JWT_ACCESS_SECRET: "e2e-test-secret-key-with-more-than-32-chars",
        LOG_LEVEL: "silent",
      },
    },
    {
      command: "npx next build && npx next start -p 3001",
      cwd: "./apps/web",
      port: 3001,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        API_INTERNAL_URL: "http://localhost:4001",
        NEXT_PUBLIC_SITE_URL: "http://localhost:3001",
      },
    },
  ],
});
