import { NextResponse } from "next/server";
import { searchReviews, type ReviewFilters } from "@/lib/queries";
import { apiScope } from "@/lib/session";

/** GET /api/reviews : search and filter reviews. */
export async function GET(request: Request) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const filters = Object.fromEntries(new URL(request.url).searchParams) as ReviewFilters;
  return NextResponse.json(await searchReviews(scope.workspaceId, filters));
}
