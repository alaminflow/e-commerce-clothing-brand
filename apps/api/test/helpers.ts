import { spawn } from "node:child_process";
import { once } from "node:events";
import type { DatabaseHandle } from "@rime/db";
import argon2 from "argon2";

/**
 * A throwaway environment for tests: an in-memory Postgres, migrated and
 * seeded, with the database injected into the API and a clean cache.
 *
 * Nothing here touches Neon, Redis or the network, so the suite is runnable on
 * a machine with no cloud accounts.
 */

export const TEST_PASSWORD = "correcthorse1";
export const ADMIN_EMAIL = "admin@rime.test";
export const CUSTOMER_EMAIL = "shopper@rime.test";

export async function prepareDatabase(): Promise<DatabaseHandle> {
  const { createPgliteDatabase, runMigrations, seedCatalogue } = await import("@rime/db");
  const handle = await createPgliteDatabase();
  await runMigrations(handle);
  await seedCatalogue(handle);
  return handle;
}

export async function createUser(
  db: DatabaseHandle,
  email: string,
  role: "admin" | "customer",
  password = TEST_PASSWORD,
) {
  const hash = await argon2.hash(password, { type: argon2.argon2id });
  const rows = await db.execute(
    `insert into users (email, password_hash, role, first_name, last_name)
     values ($1, $2, $3, 'Test', 'User') returning id`,
    [email, hash, role],
  );
  return String(rows[0].id);
}

export function setTestEnv() {
  process.env.SESSION_SECRET = "test-session-secret-that-is-long-enough-123";
  process.env.WEB_ORIGIN = "http://localhost:3000";
  process.env.NODE_ENV = "test";
}

/**
 * Starts the API in a child process against a fresh database file, for the
 * Playwright end-to-end run. Returns a stop function.
 */
export async function startApi(env: Record<string, string>): Promise<() => Promise<void>> {
  const child = spawn("pnpm", ["--filter", "@rime/api", "exec", "tsx", "src/server.ts"], {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });

  // Wait for the listening line rather than sleeping a fixed time.
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("API did not start in time")), 30_000);
    child.stdout?.on("data", (chunk: Buffer) => {
      if (chunk.toString().includes("listening")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`API exited early with code ${code}`));
    });
  });

  return async () => {
    child.kill("SIGTERM");
    await Promise.race([once(child, "exit"), new Promise((r) => setTimeout(r, 3000))]);
  };
}
