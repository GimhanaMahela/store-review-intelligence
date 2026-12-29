import { ReviewInbox } from "@/components/ReviewInbox";
import type { ReviewFilters } from "@/lib/queries";
import { requireOwnerScope } from "@/lib/session";

export default async function OwnerReviews({ searchParams }: PageProps<"/app/reviews">) {
  const scope = await requireOwnerScope();
  return <ReviewInbox scope={scope} filters={(await searchParams) as ReviewFilters} />;
}
