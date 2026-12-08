import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * One database type both drivers satisfy, so repositories are written once and
 * run against Neon in production and PGlite in tests.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export type DatabaseHandle = {
  db: Database;
  /** Runs a raw statement. Used for the checkout function and advisory locks. */
  execute: (query: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
  close: () => Promise<void>;
};

export function createNeonDatabase(url: string): DatabaseHandle {
  const client = neon(url);
  const db = drizzleNeon(client, { schema });
  return {
    db,
    execute: async (query, params = []) => {
      // The neon client is a tagged-template function, but it also accepts a
      // plain query plus parameters through the same call shape.
      const rows = await (client as unknown as (
        query: string,
        params?: unknown[],
      ) => Promise<unknown[]>)(query, params);
      return rows as Record<string, unknown>[];
    },
    close: async () => {},
  };
}

export async function createPgliteDatabase(): Promise<DatabaseHandle> {
  const client = new PGlite();
  const db = drizzlePglite(client, { schema });
  return {
    db,
    execute: async (query, params = []) => {
      // PGlite's query() runs exactly one statement and returns its rows.
      // runMigrations() splits scripts on semicolons first, so everything that
      // reaches this call is a single statement.
      const result = await client.query(query, params);
      return result.rows as Record<string, unknown>[];
    },
    close: async () => {
      await client.close();
    },
  };
}

/** Applies the SQL migrations in order. Safe to run more than once. */
export async function runMigrations(handle: DatabaseHandle) {
  await handle.execute(`
    create table if not exists _rime_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const migrations = (await import("node:fs")).readdirSync(
    new URL("../migrations", import.meta.url),
  )
    .filter((name) => name.endsWith(".sql"))
    .sort();

  for (const name of migrations) {
    const already = await handle.execute(
      "select 1 from _rime_migrations where name = $1",
      [name],
    );
    if (already.length > 0) continue;

    const body = (await import("node:fs")).readFileSync(
      new URL(`../migrations/${name}`, import.meta.url),
      "utf8",
    );
    // PGlite runs one statement per call. Split on semicolons that are not
    // inside a dollar-quoted function body or a quoted string.
    for (const statement of splitStatements(body)) {
      await handle.execute(statement);
    }
    await handle.execute("insert into _rime_migrations (name) values ($1)", [name]);
  }
}

/** True when a request hit the checkout function's stock guard. */
export function isStockError(error: unknown): boolean {
  return errorText(error).includes("RIME1");
}

/** True when a discount code was rejected. */
export function isDiscountError(error: unknown): boolean {
  return errorText(error).includes("RIME3");
}

/** True when a cart or payload was malformed. */
export function isCartError(error: unknown): boolean {
  return errorText(error).includes("RIME2");
}

/** True when a loyalty redemption was rejected. */
export function isPointsError(error: unknown): boolean {
  return errorText(error).includes("RIME4");
}

function errorText(error: unknown): string {
  if (!error) return "";
  if (error instanceof Error) {
    const withCode = error as Error & { code?: string; detail?: string };
    return `${error.message} ${withCode.code ?? ""} ${withCode.detail ?? ""}`;
  }
  return String(error);
}

export { schema, sql };

/**
 * Splits a SQL script into statements. Semicolons inside $$ ... $$ function
 * bodies, single quotes and double quotes are ignored.
 */
export function splitStatements(script: string): string[] {
  const statements: string[] = [];
  let current = "";
  let dollarTag: string | null = null;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;

  for (let i = 0; i < script.length; i += 1) {
    const char = script[i];
    const next = script[i + 1];

    if (inLineComment) {
      if (char === "\n") inLineComment = false;
      continue;
    }

    if (!inSingle && !inDouble && char === "-" && next === "-") {
      inLineComment = true;
      continue;
    }

    if (!inSingle && !inDouble) {
      if (dollarTag === null && char === "$") {
        const match = /^\$([A-Za-z_]*)\$/.exec(script.slice(i));
        if (match) {
          dollarTag = match[0];
          current += match[0];
          i += match[0].length - 1;
          continue;
        }
      } else if (dollarTag !== null && script.startsWith(dollarTag, i)) {
        current += dollarTag;
        i += dollarTag.length - 1;
        dollarTag = null;
        continue;
      }
    }

    if (dollarTag === null) {
      if (!inDouble && char === "'" && !isEscaped(script, i)) {
        inSingle = !inSingle;
      } else if (!inSingle && char === '"') {
        inDouble = !inDouble;
      }
    }

    if (char === ";" && dollarTag === null && !inSingle && !inDouble) {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = "";
      continue;
    }

    current += char;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function isEscaped(text: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}
