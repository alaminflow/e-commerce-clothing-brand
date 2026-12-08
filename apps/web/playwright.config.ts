import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests.
 *
 * They run the real Next.js app and the real API. The API uses an in-memory
 * Postgres seeded with the catalogue and one admin, so no Neon account is
 * needed. Both servers are started by Playwright and torn down afterwards.
 */
const WEB_PORT = 3100;
const API_PORT = 4100;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `pnpm --filter @rime/api exec tsx src/server.ts`,
      port: API_PORT,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        PORT: String(API_PORT),
        WEB_ORIGIN: `http://localhost:${WEB_PORT}`,
        SESSION_SECRET: "e2e-session-secret-that-is-long-enough-12",
        // Seeding is what gives the E2E run a catalogue and an admin. Leaving
        // NODE_ENV at its default is deliberate: "test" disables the seed.
        SEED_ON_START: "1",
        ADMIN_EMAIL: "admin@rime.studio",
        ADMIN_PASSWORD: "change-me-in-production-1",
      },
    },
    {
      // Pass the API location on the command line so the value reaches the
      // Next process regardless of env-file ordering.
      command: `API_BASE_URL=http://localhost:${API_PORT} NEXT_PUBLIC_SITE_URL=http://localhost:${WEB_PORT} pnpm --filter @rime/web exec next dev -p ${WEB_PORT}`,
      port: WEB_PORT,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        API_BASE_URL: `http://localhost:${API_PORT}`,
        NEXT_PUBLIC_SITE_URL: `http://localhost:${WEB_PORT}`,
      },
    },
  ],
});
