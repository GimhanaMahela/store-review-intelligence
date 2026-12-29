import { notFound } from "next/navigation";
import { InsightView } from "@/components/InsightView";
import { getInsight } from "@/lib/queries";
import { getDemoScope } from "@/lib/session";

export default async function DemoInsight({ params, searchParams }: PageProps<"/demo/insights/[id]">) {
  const scope = await getDemoScope();
  if (!scope) notFound();
  const data = await getInsight(scope.workspaceId, (await params).id);
  if (!data) notFound();
  return <InsightView scope={scope} data={data} tour={(await searchParams).tour === "1"} />;
}
