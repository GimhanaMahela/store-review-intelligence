import { notFound } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { parseRange } from "@/lib/queries";
import { getDemoScope } from "@/lib/session";

export default async function DemoDashboard({ searchParams }: PageProps<"/demo">) {
  const scope = await getDemoScope();
  if (!scope) notFound();
  return <Dashboard scope={scope} range={parseRange((await searchParams).range)} />;
}
