import { randomBytes, timingSafeEqual } from "node:crypto";

/**
 * A tiny cache interface with two implementations: Upstash in production and
 * an in-memory map for local development and tests.
 *
 * Rate limits and sessions use the same interface. In production the Upstash
 * client shares state across serverless instances; the in-memory fallback is
 * per instance, which is acceptable locally and in tests but never relied on
 * for correctness in production.
 */
export type Cache = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
  increment(key: string, ttlSeconds?: number): Promise<number>;
};

export class MemoryCache implements Cache {
  private readonly store = new Map<string, { value: string; expiresAt: number | null }>();

  async get(key: string) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds?: number) {
    this.store.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async delete(key: string) {
    this.store.delete(key);
  }

  async increment(key: string, ttlSeconds?: number) {
    const current = Number((await this.get(key)) ?? 0) + 1;
    await this.set(key, String(current), ttlSeconds);
    return current;
  }
}

/** Upstash over REST, so no socket is needed inside a serverless function. */
export class UpstashCache implements Cache {
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  private async command(body: unknown[]): Promise<unknown> {
    const response = await fetch(this.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Redis request failed with ${response.status}`);
    }
    const data = (await response.json()) as { result?: unknown; error?: string };
    if (data.error) throw new Error(data.error);
    return data.result;
  }

  async get(key: string) {
    const result = await this.command(["GET", key]);
    return result === null || result === undefined ? null : String(result);
  }

  async set(key: string, value: string, ttlSeconds?: number) {
    if (ttlSeconds) {
      await this.command(["SET", key, value, "EX", ttlSeconds]);
    } else {
      await this.command(["SET", key, value]);
    }
  }

  async delete(key: string) {
    await this.command(["DEL", key]);
  }

  async increment(key: string, ttlSeconds?: number) {
    const value = Number(await this.command(["INCR", key]));
    if (value === 1 && ttlSeconds) {
      await this.command(["EXPIRE", key, ttlSeconds]);
    }
    return value;
  }
}

let cached: Cache | null = null;

/** The cache in use for this process: Upstash when configured, else memory. */
export function getCache(): Cache {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  cached = url && token ? new UpstashCache(url, token) : new MemoryCache();
  return cached;
}

/** For tests that need a clean cache. */
export function setCache(cache: Cache) {
  cached = cache;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

export function tokensMatch(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
