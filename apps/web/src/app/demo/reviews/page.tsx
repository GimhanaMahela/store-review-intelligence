import { notFound } from "next/navigation";
import { ReviewInbox } from "@/components/ReviewInbox";
import type { ReviewFilters } from "@/lib/queries";
import { getDemoScope } from "@/lib/session";

export default async function DemoReviews({ searchParams }: PageProps<"/demo/reviews">) {
  const scope = await getDemoScope();
  if (!scope) notFound();
  return <ReviewInbox scope={scope} filters={(await searchParams) as ReviewFilters} />;
}
