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
      // Local development without Neon: fall back to an in-memory database so
      // `pnpm dev` works out of the box. Data does not persist across restarts.
      const pglite = await createPgliteDatabase();
      await runMigrations(pglite);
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
