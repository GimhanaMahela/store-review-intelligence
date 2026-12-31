import { ConnectForm, StoreActions } from "@/components/ConnectStore";
import { CsvImport } from "@/components/CsvImport";
import { JobProgress } from "@/components/JobProgress";
import { McpCard } from "@/components/McpCard";
import { RemoveSampleData } from "@/components/SampleData";
import { activeMcpToken } from "@/lib/mcp-tokens";
import { FileSpreadsheet, Store } from "lucide-react";
import { Badge, Card, formatDate, PageHeader } from "@/components/ui";
import { activeJobs, listStores } from "@/lib/queries";
import { requireOwnerScope } from "@/lib/session";

export default async function ConnectPage() {
  const scope = await requireOwnerScope();
  const [stores, jobs, token] = await Promise.all([
    listStores(scope.workspaceId),
    activeJobs(scope.workspaceId),
    activeMcpToken(scope.workspaceId),
  ]);
  const mcpUrl = `${(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "")}/api/mcp`;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Store" description="Where your reviews come from, and who can read them." />
      {jobs.map((j) => (
        <JobProgress key={j.id} job={j} />
      ))}
      {stores.map((s) => (
        <Card key={s.id}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                {s.platform === "csv" ? <FileSpreadsheet className="size-4" /> : <Store className="size-4" />}
              </span>
              <h2 className="font-semibold break-all">{s.platform === "csv" ? "CSV imports" : s.platform === "demo" ? "Sample Outdoor Store" : s.url}</h2>
            </div>
            <Badge tone={s.platform === "woocommerce" ? "green" : s.platform === "csv" ? "blue" : s.platform === "demo" ? "amber" : "slate"}>
              {s.platform === "woocommerce" ? "Connected" : s.platform === "csv" ? "Uploaded files" : s.platform === "demo" ? "Sample data" : "Disconnected"}
            </Badge>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            {s.reviews} reviews imported ·{" "}
            {s.platform === "csv"
              ? `last import ${s.last_synced_at ? formatDate(s.last_synced_at) : "never"}`
              : s.platform === "demo"
                ? "made up, so you can try every feature. Remove it before adding your own reviews"
                : `${s.last_synced_at ? `last synced ${formatDate(s.last_synced_at)}` : "not synced yet"} · checks for new reviews once a day`}
          </p>
          <div className="mt-4 border-t border-slate-100 pt-4">
            {s.platform === "demo" ? (
              <RemoveSampleData />
            ) : (
              <StoreActions storeId={s.id} connected={s.platform === "woocommerce"} canAnalyse={s.platform === "woocommerce" || s.platform === "csv"} />
            )}
          </div>
        </Card>
      ))}
      {!stores.some((s) => s.platform === "woocommerce") && <ConnectForm />}
      <CsvImport />
      {stores.length > 0 && <McpCard active={token} mcpUrl={mcpUrl} />}
    </div>
  );
}
