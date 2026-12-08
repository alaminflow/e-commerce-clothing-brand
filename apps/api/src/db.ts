import {
  createNeonDatabase,
  createPgliteDatabase,
  runMigrations,
  type DatabaseHandle,
} from "@rime/db";

/**
 * The API owns the database connection. In production it talks to Neon over
 * HTTP; in tests it uses an in-process Postgres so the suite needs no network.
 *
 * The handle is created lazily and reused, which matters on Vercel where a
 * function instance may serve several requests.
 */

let handlePromise: Promise<DatabaseHandle> | null = null;

export async function getDatabase(): Promise<DatabaseHandle> {
  if (handlePromise) return handlePromise;

  handlePromise = (async () => {
    const url = process.env.DATABASE_URL;

    if (!url) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("DATABASE_URL is required in production.");
      }
      // Local development and tests without Neon: fall back to an in-memory
      // database so the app runs out of the box. Data does not persist across
      // restarts, which is the point.
      const { createPgliteDatabase: create, runMigrations: migrate } = await import(
        "@rime/db"
      );
      const pglite = await create();
      await migrate(pglite);

      // Seed when asked, or always outside tests so `pnpm dev` has a shop.
      const shouldSeed =
        process.env.SEED_ON_START === "1" || process.env.NODE_ENV !== "test";
      if (shouldSeed) {
        const { seedAdmin, seedCatalogue } = await import("@rime/db");
        if (!process.env.ADMIN_EMAIL) {
          process.env.ADMIN_EMAIL = "admin@rime.studio";
          process.env.ADMIN_PASSWORD = "change-me-in-production-1";
        }
        await seedAdmin(pglite);
        await seedCatalogue(pglite);
      }
      return pglite;
    }

    return createNeonDatabase(url);
  })();

  return handlePromise;
}

/** Used by tests to inject a prepared database. */
export function setDatabase(handle: DatabaseHandle | null) {
  handlePromise = handle ? Promise.resolve(handle) : null;
}
