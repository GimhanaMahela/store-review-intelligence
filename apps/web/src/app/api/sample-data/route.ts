import { NextResponse } from "next/server";
import { loadSampleData, removeSampleData } from "@/lib/sample-data";
import { apiScope, getDemoScope, notFound } from "@/lib/session";

/** POST /api/sample-data : F14, fill an empty workspace with made-up sample data. */
export async function POST() {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const demo = await getDemoScope();
  const result = demo ? await loadSampleData(demo.workspaceId, scope.workspaceId) : "unavailable";
  if (result === "not_empty") {
    return NextResponse.json({ error: "Sample data can only be loaded into an empty workspace." }, { status: 409 });
  }
  if (result === "unavailable") return NextResponse.json({ error: "Sample data is not available right now." }, { status: 503 });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** DELETE /api/sample-data : remove the sample store, its results and its questions. */
export async function DELETE() {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  return (await removeSampleData(scope.workspaceId)) ? NextResponse.json({ ok: true }) : notFound();
}
