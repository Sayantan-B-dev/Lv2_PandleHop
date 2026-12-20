import { Pool, type PoolConfig, type QueryResultRow } from "pg";

let pool: Pool | null = null;

function connectionString(): string | undefined {
  const value = process.env.DATABASE_URL;
  return value?.trim() || undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(connectionString());
}

function poolConfig(url: string): PoolConfig {
  const parsed = new URL(url);
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL must use the postgres:// or postgresql:// scheme");
  }

  const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
  let ssl: PoolConfig["ssl"];

  if (sslMode === "disable" || (isLocal && !sslMode)) {
    ssl = false;
  } else if (sslMode === "verify-ca" || sslMode === "verify-full") {
    ssl = { rejectUnauthorized: true };
  } else {
    // Neon terminates TLS with its own certificate chain.
    ssl = { rejectUnauthorized: false };
  }

  return {
    connectionString: url,
    ssl,
    max: 5,
    connectionTimeoutMillis: 5000,
  };
}

export function getPool(): Pool {
  const url = connectionString();
  if (!url) {
    throw new Error("Neon Postgres is not configured. Set DATABASE_URL.");
  }
  if (!pool) {
    pool = new Pool(poolConfig(url));
  }
  return pool;
}

export async function query<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(sql, params);
  return result.rows;
}
