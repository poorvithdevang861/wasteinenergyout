import { Pool, type PoolClient, type QueryResultRow } from 'pg';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://biosetu:biosetu_dev_pw@localhost:5432/biosetu';

export const pool = new Pool({
  connectionString,
  max: 20,
});

let postgisSupported: boolean | null = null;

export async function isPostgisAvailable(): Promise<boolean> {
  if (postgisSupported !== null) return postgisSupported;
  const res = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') AS exists`,
  );
  postgisSupported = Boolean(res.rows[0]?.exists);
  return postgisSupported;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function queryOne<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = [],
  client?: PoolClient,
): Promise<T | null> {
  const executor = client ?? pool;
  const res = await executor.query<T>(sql, params);
  return res.rows[0] ?? null;
}

export async function queryMany<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = [],
  client?: PoolClient,
): Promise<T[]> {
  const executor = client ?? pool;
  const res = await executor.query<T>(sql, params);
  return res.rows;
}
