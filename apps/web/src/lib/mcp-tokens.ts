import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { pool, wsQuery, wsQueryOne } from "./db";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Create a new token for the workspace, revoking any earlier one. The token is returned once. */
export async function createMcpToken(workspaceId: string): Promise<string> {
  const token = "sri_" + randomBytes(32).toString("base64url");
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("update mcp_tokens set revoked_at = now() where workspace_id = $1 and revoked_at is null", [workspaceId]);
    await client.query("insert into mcp_tokens (workspace_id, token_hash, token_hint) values ($1, $2, $3)", [
      workspaceId,
      hash(token),
      token.slice(-4),
    ]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
  return token;
}

export async function revokeMcpToken(workspaceId: string): Promise<void> {
  await wsQuery(workspaceId, "update mcp_tokens set revoked_at = now() where workspace_id = $1 and revoked_at is null returning id");
}

export function activeMcpToken(workspaceId: string) {
  return wsQueryOne<{ token_hint: string; created_at: string; last_used_at: string | null }>(
    workspaceId,
    "select token_hint, created_at, last_used_at from mcp_tokens where workspace_id = $1 and revoked_at is null",
  );
}

/** Workspace id for a bearer token, or null. Demo workspaces never get tokens. */
export async function workspaceForToken(token: string | null): Promise<string | null> {
  if (!token || !token.startsWith("sri_") || token.length > 100) return null;
  const res = await pool.query<{ workspace_id: string }>(
    `update mcp_tokens set last_used_at = now()
     where token_hash = $1 and revoked_at is null returning workspace_id`,
    [hash(token)],
  );
  return res.rows[0]?.workspace_id ?? null;
}
