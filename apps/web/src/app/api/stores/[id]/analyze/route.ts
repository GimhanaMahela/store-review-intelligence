import { NextResponse } from "next/server";
import { isUuid, wsQueryOne } from "@/lib/db";
import { enqueueJob } from "@/lib/jobs";
import { apiScope, notFound } from "@/lib/session";

/** POST /api/stores/:id/analyze : start a analyze job (or return the one already running). */
export async function POST(_request: Request, ctx: RouteContext<"/api/stores/[id]/analyze">) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const store = await wsQueryOne(scope.workspaceId,
    "select id from stores where workspace_id = $1 and id = $2 and platform in ('woocommerce', 'csv')", [id]);
  if (!store) return notFound();
  const job = await enqueueJob(scope.workspaceId, id, "analyze");
  return NextResponse.json({ job }, { status: 202 });
}
