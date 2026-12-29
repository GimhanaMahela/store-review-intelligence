import { NextResponse } from "next/server";
import { assertWorkspaceFilter, isUuid, pool } from "@/lib/db";
import { decisionSchema, nextStatus, type InsightStatus } from "@/lib/decisions";
import { getInsight } from "@/lib/queries";
import { apiScope, notFound } from "@/lib/session";

/** GET /api/insights/:id : an insight and its evidence. */
export async function GET(_request: Request, ctx: RouteContext<"/api/insights/[id]">) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const { id } = await ctx.params;
  const data = await getInsight(scope.workspaceId, id);
  return data ? NextResponse.json(data) : notFound();
}

/** PATCH /api/insights/:id : approve, edit, reject or mark as fixed. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/insights/[id]">) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  const d = parsed.data;

  const client = await pool.connect();
  try {
    await client.query("begin");
    const lockSql = "select status from insights where workspace_id = $1 and id = $2 for update";
    assertWorkspaceFilter(lockSql);
    const current = await client.query<{ status: InsightStatus }>(lockSql, [scope.workspaceId, id]);
    if (!current.rows[0]) {
      await client.query("rollback");
      return notFound();
    }
    const status = nextStatus(current.rows[0].status, d.decision);
    if (typeof status === "object") {
      await client.query("rollback");
      return NextResponse.json({ error: status.error }, { status: 409 });
    }
    if (d.decision === "edit") {
      // original_ai_text is never changed, so the AI's version is kept after edits.
      await client.query(
        `update insights set problem = $3, action = $4, edited = true, updated_at = now()
         where workspace_id = $1 and id = $2`,
        [scope.workspaceId, id, d.problem, d.action],
      );
    } else {
      await client.query(
        "update insights set status = $3, updated_at = now() where workspace_id = $1 and id = $2",
        [scope.workspaceId, id, status],
      );
    }
    await client.query(
      `insert into insight_decisions (insight_id, workspace_id, user_id, decision, reason)
       values ($2, $1, $3, $4, $5)`,
      [scope.workspaceId, id, scope.userId, d.decision, d.reason || null],
    );
    await client.query("commit");
    return NextResponse.json({ ok: true, status });
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
