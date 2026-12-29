import { notFound } from "next/navigation";
import { AskView } from "@/components/AskView";
import { getDemoScope } from "@/lib/session";

export default async function DemoAsk() {
  const scope = await getDemoScope();
  if (!scope) notFound();
  return <AskView scope={scope} />;
}
