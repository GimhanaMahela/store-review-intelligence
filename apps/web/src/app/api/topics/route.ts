import { NextResponse } from "next/server";
import { listTopics } from "@/lib/queries";
import { apiScope } from "@/lib/session";

/** GET /api/topics : ranked topics. */
export async function GET(request: Request) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const product = new URL(request.url).searchParams.get("product") ?? undefined;
  return NextResponse.json({ topics: await listTopics(scope.workspaceId, { productId: product }) });
}
