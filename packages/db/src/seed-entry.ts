import { createNeonDatabase, runMigrations } from "./client";
import { seedAdmin, seedCatalogue } from "./seed";

/**
 * Seeds the launch catalogue and the first admin account.
 *
 * The admin email and password come from the environment so no default
 * credential is ever committed. Run with `pnpm db:seed` after `db:migrate`.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required to seed a real database.");
    process.exit(1);
  }

  const handle = createNeonDatabase(url);
  await runMigrations(handle);
  await seedAdmin(handle);
  await seedCatalogue(handle);
  await handle.close();
  console.log("Seed complete.");
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
