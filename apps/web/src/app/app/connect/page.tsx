import { ConnectForm, StoreActions } from "@/components/ConnectStore";
import { CsvImport } from "@/components/CsvImport";
import { JobProgress } from "@/components/JobProgress";
import { McpCard } from "@/components/McpCard";
import { activeMcpToken } from "@/lib/mcp-tokens";
import { Card, formatDate } from "@/components/ui";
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
      <h1 className="text-xl font-semibold">Store</h1>
      {jobs.map((j) => (
        <JobProgress key={j.id} job={j} />
      ))}
      {stores.map((s) => (
        <Card key={s.id}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="break-all font-semibold">{s.platform === "csv" ? "CSV imports" : s.url}</h2>
            <span className="text-sm text-slate-500">
              {s.platform === "woocommerce" ? "Connected" : s.platform === "csv" ? "Uploaded files" : "Disconnected"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {s.reviews} reviews imported ·{" "}
            {s.platform === "csv"
              ? `last import ${s.last_synced_at ? formatDate(s.last_synced_at) : "never"}`
              : `${s.last_synced_at ? `last synced ${formatDate(s.last_synced_at)}` : "not synced yet"} · checks for new reviews once a day`}
          </p>
          <div className="mt-3">
            <StoreActions storeId={s.id} connected={s.platform === "woocommerce"} canAnalyse={s.platform === "woocommerce" || s.platform === "csv"} />
          </div>
        </Card>
      ))}
      {!stores.some((s) => s.platform === "woocommerce") && <ConnectForm />}
      <CsvImport />
      {stores.length > 0 && <McpCard active={token} mcpUrl={mcpUrl} />}
    </div>
  );
}
