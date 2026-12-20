import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";

let pool: Pool | null = null;

const required = ["AIVEN_MYSQL_HOST", "AIVEN_MYSQL_DATABASE", "AIVEN_MYSQL_USER", "AIVEN_MYSQL_PASSWORD"] as const;

function connectionUrl(): string | undefined {
  const value = process.env.AIVEN_MYSQL_URL ?? process.env.MYSQL_URL ?? process.env.DATABASE_URL;
  return value?.trim() || undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(connectionUrl()) || required.every((name) => Boolean(process.env[name]));
}

function sslConfig(url?: URL) {
  const ca = process.env.AIVEN_MYSQL_CA;
  const mode = url?.searchParams.get("ssl-mode")?.toUpperCase();

  if (mode === "DISABLED") {
    return undefined;
  }
  if (ca) {
    return { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true };
  }
  if (mode === "VERIFY_CA" || mode === "VERIFY_IDENTITY") {
    return { rejectUnauthorized: true };
  }
  // Aiven terminates TLS with its project CA. Without the CA certificate in the
  // environment the connection is still encrypted, just not certificate-verified.
  return { rejectUnauthorized: false };
}

function parsedUrl(): URL | undefined {
  const raw = connectionUrl();
  if (!raw) return undefined;
  const url = new URL(raw);
  if (url.protocol !== "mysql:") {
    throw new Error("AIVEN_MYSQL_URL must use the mysql:// scheme");
  }
  return url;
}

export function getPool(): Pool {
  if (!isDatabaseConfigured()) {
    throw new Error("Aiven MySQL environment variables are not set");
  }
  if (!pool) {
    const url = parsedUrl();
    const database = (url && decodeURIComponent(url.pathname.replace(/^\//, ""))) || process.env.AIVEN_MYSQL_DATABASE;
    const port = url?.port || process.env.AIVEN_MYSQL_PORT;
    pool = mysql.createPool({
      host: (url && decodeURIComponent(url.hostname)) || process.env.AIVEN_MYSQL_HOST,
      port: port ? Number(port) : 3306,
      database,
      user: (url && decodeURIComponent(url.username)) || process.env.AIVEN_MYSQL_USER,
      password: (url && decodeURIComponent(url.password)) || process.env.AIVEN_MYSQL_PASSWORD,
      ssl: sslConfig(url),
      waitForConnections: true,
      connectionLimit: 5,
      connectTimeout: 5000,
      charset: "utf8mb4",
    });
  }
  return pool;
}

export async function query<T extends RowDataPacket>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const [rows] = await getPool().query<T[]>(sql, params);
  return rows;
}

export async function execute(sql: string, params: (string | number | null)[] = []): Promise<ResultSetHeader> {
  const [result] = await getPool().execute<ResultSetHeader>(sql, params);
  return result;
}
