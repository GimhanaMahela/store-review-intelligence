import { Dashboard } from "@/components/Dashboard";
import { parseRange } from "@/lib/queries";
import { requireOwnerScope } from "@/lib/session";

export default async function OwnerDashboard({ searchParams }: PageProps<"/app">) {
  const scope = await requireOwnerScope();
  const { range } = await searchParams;
  return <Dashboard scope={scope} range={parseRange(range)} />;
}
