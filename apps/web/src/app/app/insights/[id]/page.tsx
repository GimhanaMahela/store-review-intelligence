import { notFound } from "next/navigation";
import { InsightView } from "@/components/InsightView";
import { getInsight } from "@/lib/queries";
import { requireOwnerScope } from "@/lib/session";

export default async function OwnerInsight({ params, searchParams }: PageProps<"/app/insights/[id]">) {
  const scope = await requireOwnerScope();
  const data = await getInsight(scope.workspaceId, (await params).id);
  if (!data) notFound();
  return <InsightView scope={scope} data={data} tour={(await searchParams).tour === "1"} />;
}
