import type { Store } from "@/services/demo/demo-service";
import { seedStore } from "@/services/demo/demo-service";
import { STORE_KEYS, type StateRepo, type StoreKey } from "./state-repo";

/** The slice of a pg Pool the repo needs. Tests and callers may pass any object that fits. */
export interface PgClientLike {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  release(): void;
}
export interface PgPoolLike {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  connect(): Promise<PgClientLike>;
  end(): Promise<void>;
}

export interface PostgresRepo extends StateRepo {
  /** Drops all stored state. For tests. */
  clear(): Promise<void>;
  /** Releases the connection pool. */
  close(): Promise<void>;
}

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS store_state (
    key        text PRIMARY KEY,
    value      jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;

const UPSERT = `
  INSERT INTO store_state (key, value, updated_at) VALUES ($1, $2::jsonb, now())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;

const isStoreKey = (key: unknown): key is StoreKey => STORE_KEYS.includes(key as StoreKey);

/**
 * Keeps each Store array as one jsonb row. A save is one transaction, so a failed write
 * leaves the previous state intact.
 */
export function createPostgresRepo(pool: PgPoolLike): PostgresRepo {
  return {
    async load() {
      const { rows } = await pool.query("SELECT key, value FROM store_state");
      if (rows.length === 0) return null;
      // Arrays added to the Store after the first save fall back to their seed.
      const state: Record<string, unknown> = { ...seedStore() };
      for (const row of rows) {
        if (isStoreKey(row["key"])) state[row["key"]] = row["value"];
      }
      return state as unknown as Store;
    },

    async save(patch) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        for (const key of STORE_KEYS) {
          const value = patch[key];
          if (value !== undefined) await client.query(UPSERT, [key, JSON.stringify(value)]);
        }
        await client.query("COMMIT");
      } catch (cause) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw cause;
      } finally {
        client.release();
      }
    },

    async clear() {
      await pool.query("DELETE FROM store_state");
    },

    async close() {
      await pool.end();
    },
  };
}

/** Connects to Postgres and makes sure the table exists. Server-only: pg never reaches the browser. */
export async function openPostgresRepo(dsn: string): Promise<PostgresRepo> {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString: dsn, max: 4 });
  try {
    await pool.query(CREATE_TABLE);
  } catch (cause) {
    await pool.end().catch(() => undefined);
    throw cause;
  }
  return createPostgresRepo(pool as unknown as PgPoolLike);
}
