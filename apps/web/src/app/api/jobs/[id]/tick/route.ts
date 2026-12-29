import { NextResponse } from "next/server";
import { isUuid, wsQueryOne } from "@/lib/db";
import { tickJob, type Job } from "@/lib/jobs";
import { apiScope, notFound } from "@/lib/session";

export const maxDuration = 90;

/** POST /api/jobs/:id/tick : let the AI service work on this job for a short while. */
export async function POST(_request: Request, ctx: RouteContext<"/api/jobs/[id]/tick">) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const sql = "select id, type, status, progress, error, run_after, updated_at from jobs where workspace_id = $1 and id = $2";
  const before = await wsQueryOne<Job>(scope.workspaceId, sql, [id]);
  if (!before) return notFound();
  if (before.status === "queued" || before.status === "running") await tickJob(id, 50);
  const job = await wsQueryOne<Job>(scope.workspaceId, sql, [id]);
  return NextResponse.json({ job });
}
