import { createPgliteDatabase, createNeonDatabase, runMigrations, type DatabaseHandle } from "./client";
import { seedCatalogue, seedAdmin } from "./seed";

/**
 * Applies every migration to the database named by DATABASE_URL.
 *
 * Run with `pnpm db:migrate`. Without DATABASE_URL it targets a throwaway
 * in-memory database, which is only useful for checking the SQL parses.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  const handle: DatabaseHandle = url
    ? createNeonDatabase(url)
    : await createPgliteDatabase();

  if (!url) {
    console.log("No DATABASE_URL set. Migrating an in-memory database only.");
  }

  await runMigrations(handle);
  console.log("Migrations applied.");

  if (process.argv.includes("--seed")) {
    await seedAdmin(handle);
    await seedCatalogue(handle);
    console.log("Seeded the catalogue and the admin account.");
  }

  await handle.close();
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
