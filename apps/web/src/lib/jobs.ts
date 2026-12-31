import "server-only";
import { aiServiceUrl } from "./ai-service";
import { wsQueryOne } from "./db";

export type Job = {
  id: string;
  type: "sync" | "analyze";
  status: "queued" | "running" | "paused" | "failed" | "done";
  progress: Record<string, unknown>;
  error: string | null;
  run_after: string;
  updated_at: string;
};

/** Queue a job, or return the store's job of that type that is already active. */
export async function enqueueJob(workspaceId: string, storeId: string, type: "sync" | "analyze"): Promise<Job> {
  const inserted = await wsQueryOne<Job>(
    workspaceId,
    `insert into jobs (workspace_id, store_id, type)
     select $1, s.id, $3 from stores s where s.workspace_id = $1 and s.id = $2
     on conflict do nothing
     returning id, type, status, progress, error, run_after, updated_at`,
    [storeId, type],
  );
  if (inserted) return inserted;
  const active = await wsQueryOne<Job>(
    workspaceId,
    `select id, type, status, progress, error, run_after, updated_at from jobs
     where workspace_id = $1 and store_id = $2 and type = $3 and status in ('queued','running','paused')`,
    [storeId, type],
  );
  if (!active) throw new Error("store not found");
  return active;
}

/**
 * Ask the AI service to work on one job for a short while. The page that shows
 * progress calls this repeatedly, so jobs move forward in small saved steps.
 */
export async function tickJob(jobId: string, budgetSeconds = 50): Promise<boolean> {
  const url = aiServiceUrl("jobs/run");
  if (!url) return false;
  url.search = new URLSearchParams({ job_id: jobId, budget_seconds: String(budgetSeconds) }).toString();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.AI_SERVICE_TOKEN}` },
      signal: AbortSignal.timeout((budgetSeconds + 20) * 1000),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}
