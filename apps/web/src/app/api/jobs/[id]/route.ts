import { NextResponse } from "next/server";
import { isUuid, wsQueryOne } from "@/lib/db";
import type { Job } from "@/lib/jobs";
import { apiScope, notFound } from "@/lib/session";

/** GET /api/jobs/:id : show progress. */
export async function GET(_request: Request, ctx: RouteContext<"/api/jobs/[id]">) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const job = await wsQueryOne<Job>(
    scope.workspaceId,
    "select id, type, status, progress, error, run_after, updated_at from jobs where workspace_id = $1 and id = $2",
    [id],
  );
  return job ? NextResponse.json({ job }) : notFound();
}
