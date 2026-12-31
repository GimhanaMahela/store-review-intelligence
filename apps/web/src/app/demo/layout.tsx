import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/ui";
import { getDemoScope } from "@/lib/session";

// Read the demo from Postgres on each request, never at build time: a build must
// not need a database, and the last-30-days numbers must stay current.
export const dynamic = "force-dynamic";

export default async function DemoLayout({ children }: { children: React.ReactNode }) {
  const scope = await getDemoScope();
  if (!scope) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <EmptyState title="The demo is not set up yet">
          Run <code>make demo</code> to build the sample workspace.
        </EmptyState>
      </main>
    );
  }
  return <AppShell scope={scope}>{children}</AppShell>;
}
