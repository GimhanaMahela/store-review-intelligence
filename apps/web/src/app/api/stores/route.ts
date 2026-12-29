import { NextResponse } from "next/server";
import { apiScope } from "@/lib/session";
import { enqueueJob, tickJob } from "@/lib/jobs";
import { connectStore } from "@/lib/stores";

/** POST /api/stores: test and save a connection, then start the first sync. */
export async function POST(request: Request) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const body = await request.json().catch(() => null);
  const result = await connectStore(scope.workspaceId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  const job = await enqueueJob(scope.workspaceId, result.storeId, "sync");
  void tickJob(job.id, 5);
  // The response never includes the key or secret.
  return NextResponse.json({ store: { id: result.storeId }, job: { id: job.id } }, { status: 201 });
}
