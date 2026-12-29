import { ConnectForm, StoreActions } from "@/components/ConnectStore";
import { JobProgress } from "@/components/JobProgress";
import { Card, formatDate } from "@/components/ui";
import { activeJobs, listStores } from "@/lib/queries";
import { requireOwnerScope } from "@/lib/session";

export default async function ConnectPage() {
  const scope = await requireOwnerScope();
  const [stores, jobs] = await Promise.all([listStores(scope.workspaceId), activeJobs(scope.workspaceId)]);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-xl font-semibold">Store</h1>
      {jobs.map((j) => (
        <JobProgress key={j.id} job={j} />
      ))}
      {stores.map((s) => (
        <Card key={s.id}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="break-all font-semibold">{s.url}</h2>
            <span className="text-sm text-slate-500">{s.platform === "woocommerce" ? "Connected" : "Disconnected"}</span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {s.reviews} reviews imported · {s.last_synced_at ? `last synced ${formatDate(s.last_synced_at)}` : "not synced yet"} ·
            checks for new reviews once a day
          </p>
          <div className="mt-3">
            <StoreActions storeId={s.id} connected={s.platform === "woocommerce"} />
          </div>
        </Card>
      ))}
      {!stores.some((s) => s.platform === "woocommerce") && <ConnectForm />}
    </div>
  );
}
