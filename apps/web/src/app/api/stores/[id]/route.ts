import { NextResponse } from "next/server";
import { isUuid } from "@/lib/db";
import { apiScope, notFound } from "@/lib/session";
import { disconnectStore } from "@/lib/stores";

/** DELETE /api/stores/:id?deleteData=1 : disconnect, optionally deleting all imported data. */
export async function DELETE(request: Request, ctx: RouteContext<"/api/stores/[id]">) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const deleteData = new URL(request.url).searchParams.get("deleteData") === "1";
  const ok = await disconnectStore(scope.workspaceId, id, deleteData);
  return ok ? NextResponse.json({ ok: true, deletedData: deleteData }) : notFound();
}
