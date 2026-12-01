import pg from "pg";

// DATE ustunlarini vaqt zonasi siljishisiz "YYYY-MM-DD" satr ko'rinishida qaytarish
pg.types.setTypeParser(1082, (v: string) => v);
// BIGINT (count) ni songa aylantirish
pg.types.setTypeParser(20, (v: string) => Number.parseInt(v, 10));

let pool: pg.Pool | null = null;

function buildConfig(): pg.PoolConfig {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not configured");
  const url = new URL(raw);
  const sslParam = url.searchParams.get("sslmode");
  for (const k of ["sslmode", "channel_binding", "sslrootcert", "sslcert", "sslkey"]) url.searchParams.delete(k);
  const sslEnv = (process.env.DATABASE_SSL ?? "").toLowerCase();
  const useSsl = sslEnv ? sslEnv === "true" : Boolean(sslParam && sslParam !== "disable");
  return {
    connectionString: url.toString(),
    ssl: useSsl
      ? { rejectUnauthorized: (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED ?? "true").toLowerCase() !== "false" }
      : false,
    max: 3, // serverless: har bir instance uchun kichik pool
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
  };
}

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool(buildConfig());
    pool.on("error", (err) => {
      console.error("[db] idle client error:", err.message);
    });
  }
  return pool;
}

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const res = await getPool().query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
