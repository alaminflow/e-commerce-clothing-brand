import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://unused",
  },
  // Tables are created by the generated migration; the checkout function is
  // hand-written and sorts after it because 0001 sorts before 1000.
  verbose: true,
  strict: true,
});
