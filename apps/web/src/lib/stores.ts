import "server-only";
import { z } from "zod";
import { encrypt } from "./crypto";
import { pool } from "./db";
import { checkStoreUrl, UnsafeUrlError } from "./store-url";
import { ConnectionError, testWooConnection } from "./woocommerce";

export const connectSchema = z.object({
  url: z.string().trim().min(1).max(300),
  key: z.string().trim().min(10).max(200),
  secret: z.string().trim().min(10).max(200),
});

export type ConnectResult = { ok: true; storeId: string } | { ok: false; error: string; status: number };

/** F2: test the connection first; save (encrypted) only if it works. */
export async function connectStore(
  workspaceId: string,
  input: unknown,
  test: typeof testWooConnection = testWooConnection,
): Promise<ConnectResult> {
  const parsed = connectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter the store URL, consumer key and consumer secret.", status: 400 };
  const { key, secret } = parsed.data;
  let url: string;
  try {
    url = await checkStoreUrl(parsed.data.url);
    await test(url, key, secret);
  } catch (e) {
    if (e instanceof UnsafeUrlError || e instanceof ConnectionError) return { ok: false, error: e.message, status: 400 };
    return { ok: false, error: "Could not test the connection.", status: 400 };
  }
  const res = await pool.query<{ id: string }>(
    `insert into stores (workspace_id, platform, url, encrypted_key, encrypted_secret)
     values ($1, 'woocommerce', $2, $3, $4)
     on conflict (workspace_id, url) do update set encrypted_key = excluded.encrypted_key,
       encrypted_secret = excluded.encrypted_secret
     returning id`,
    [workspaceId, url, encrypt(key), encrypt(secret)],
  );
  return { ok: true, storeId: res.rows[0].id };
}

/**
 * Disconnect a store. Keys are always removed. With deleteData every product,
 * review and AI result of the store is deleted (foreign keys cascade).
 */
export async function disconnectStore(workspaceId: string, storeId: string, deleteData: boolean): Promise<boolean> {
  if (deleteData) {
    const res = await pool.query("delete from stores where workspace_id = $1 and id = $2", [workspaceId, storeId]);
    return (res.rowCount ?? 0) > 0;
  }
  const res = await pool.query(
    `update stores set encrypted_key = null, encrypted_secret = null, platform = 'disconnected'
     where workspace_id = $1 and id = $2`,
    [workspaceId, storeId],
  );
  await pool.query(
    "delete from jobs where workspace_id = $1 and store_id = $2 and status in ('queued','running','paused')",
    [workspaceId, storeId],
  );
  return (res.rowCount ?? 0) > 0;
}
