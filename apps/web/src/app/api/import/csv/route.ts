import { NextResponse } from "next/server";
import { pool, wsQueryOne } from "@/lib/db";
import {
  customerHash, MAX_IMPORTS_PER_DAY, MAX_ROWS, productExternalId, rowExternalId, validateRows,
} from "@/lib/csv-import";
import { enqueueJob, tickJob } from "@/lib/jobs";
import { apiScope } from "@/lib/session";

export const maxDuration = 60;
const CSV_URL = "csv:uploads";

/**
 * POST /api/import/csv  body: { records: object[], dryRun?: boolean }
 * F13: dryRun validates and returns row errors; otherwise valid rows are saved
 * and an analysis job is started. Reviewer emails are hashed, never stored.
 */
export async function POST(request: Request) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.records)) return NextResponse.json({ error: "Send the parsed CSV rows." }, { status: 400 });
  if (body.records.length > MAX_ROWS + 1000) return NextResponse.json({ error: `At most ${MAX_ROWS} rows.` }, { status: 413 });

  const { rows, errors, missingColumns } = validateRows(body.records);
  const summary = { total: Math.min(body.records.length, MAX_ROWS), valid: rows.length, errors: errors.slice(0, 50), errorCount: errors.length, missingColumns };
  if (body.dryRun || missingColumns.length || rows.length === 0) return NextResponse.json(summary);

  const today = await wsQueryOne<{ n: number }>(
    scope.workspaceId,
    "select count(*)::int as n from csv_imports where workspace_id = $1 and created_at > now() - interval '1 day'",
  );
  if ((today?.n ?? 0) >= MAX_IMPORTS_PER_DAY) {
    return NextResponse.json({ error: `You can import ${MAX_IMPORTS_PER_DAY} files a day.` }, { status: 429 });
  }

  const client = await pool.connect();
  let storeId: string;
  let imported = 0;
  try {
    await client.query("begin");
    storeId = (
      await client.query<{ id: string }>(
        `insert into stores (workspace_id, platform, url, last_synced_at) values ($1, 'csv', $2, now())
         on conflict (workspace_id, url) do update set last_synced_at = now() returning id`,
        [scope.workspaceId, CSV_URL],
      )
    ).rows[0].id;
    const productIds = new Map<string, string>();
    for (const name of new Set(rows.map((r) => r.product))) {
      const res = await client.query<{ id: string }>(
        `insert into products (workspace_id, store_id, external_id, name) values ($1, $2, $3, $4)
         on conflict (store_id, external_id) do update set name = excluded.name returning id`,
        [scope.workspaceId, storeId, productExternalId(name), name],
      );
      productIds.set(name, res.rows[0].id);
    }
    for (const r of rows) {
      const ext = rowExternalId(r);
      const res = await client.query(
        `insert into reviews (workspace_id, store_id, product_id, external_id, text, rating, customer_hash, reviewed_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (store_id, external_id) do nothing`,
        [scope.workspaceId, storeId, productIds.get(r.product), ext, r.text, r.rating, customerHash(r.customer, `${storeId}:${ext}`), r.date],
      );
      imported += res.rowCount ?? 0;
    }
    await client.query(
      "insert into csv_imports (workspace_id, store_id, rows_total, rows_imported) values ($1, $2, $3, $4)",
      [scope.workspaceId, storeId, summary.total, imported],
    );
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
  const job = imported > 0 ? await enqueueJob(scope.workspaceId, storeId, "analyze") : null;
  if (job) void tickJob(job.id, 5);
  return NextResponse.json({ ...summary, imported, skippedDuplicates: rows.length - imported, jobId: job?.id ?? null });
}
