import { AskView } from "@/components/AskView";
import { requireOwnerScope } from "@/lib/session";

export default async function OwnerAsk() {
  return <AskView scope={await requireOwnerScope()} />;
}
