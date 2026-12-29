import "server-only";
import { Pool, type QueryResultRow } from "pg";

const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    ssl: process.env.DATABASE_URL?.includes("sslmode=require") ? { rejectUnauthorized: true } : undefined,
  });
if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;

/**
 * The only way application code reads workspace data. The workspace id is
 * always parameter $1 and the SQL must filter on it (AGENTS.md rule).
 */
export function assertWorkspaceFilter(sql: string): void {
  if (!/workspace_id\s*=\s*\$1\b/.test(sql)) {
    throw new Error("workspace query must filter by workspace_id = $1");
  }
}

export async function wsQuery<T extends QueryResultRow>(
  workspaceId: string,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  assertWorkspaceFilter(sql);
  const res = await pool.query<T>(sql, [workspaceId, ...params]);
  return res.rows;
}

export async function wsQueryOne<T extends QueryResultRow>(
  workspaceId: string,
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await wsQuery<T>(workspaceId, sql, params);
  return rows[0] ?? null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
