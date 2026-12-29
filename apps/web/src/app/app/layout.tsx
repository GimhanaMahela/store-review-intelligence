import { AppShell } from "@/components/AppShell";
import { requireOwnerScope } from "@/lib/session";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const scope = await requireOwnerScope();
  return <AppShell scope={scope}>{children}</AppShell>;
}
