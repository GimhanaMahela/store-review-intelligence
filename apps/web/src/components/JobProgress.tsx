"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type JobView = {
  id: string;
  type: string;
  status: string;
  progress: Record<string, unknown>;
  error: string | null;
  run_after: string;
};

function describe(job: JobView): string {
  const p = job.progress ?? {};
  if (job.type === "sync") {
    return `Importing reviews: ${Number(p.imported ?? 0)} new so far (page ${Number(p.page ?? 0)}).`;
  }
  switch (p.step) {
    case "classify":
      return `Sorting reviews: ${Number(p.classified ?? 0)} of ${Number(p.total ?? 0)}.`;
    case "embed":
    case "group":
      return "Grouping similar reviews into topics.";
    case "name":
    case "score":
      return "Naming and ranking topics.";
    case "insights":
      return "Writing insights and checking their evidence.";
    default:
      return "Analysis queued.";
  }
}

/** Shows a job and keeps it moving: each tick lets the AI service work for a short while. */
export function JobProgress({ job: initial }: { job: JobView }) {
  const [job, setJob] = useState(initial);
  const router = useRouter();

  useEffect(() => {
    if (job.status !== "queued" && job.status !== "running") return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/jobs/${job.id}/tick`, { method: "POST" }).catch(() => null);
      const data = res?.ok ? await res.json() : null;
      if (cancelled || !data?.job) return;
      setJob(data.job);
      if (data.job.status === "done") router.refresh();
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [job, router]);

  if (job.status === "done") return null;
  const paused = job.status === "paused";
  const failed = job.status === "failed";
  return (
    <div
      role="status"
      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${failed ? "border-red-200 bg-red-50 text-red-800" : paused ? "border-amber-200 bg-amber-50 text-amber-900" : "border-sky-200 bg-sky-50 text-sky-900"}`}
    >
      {!failed && !paused && (
        <span className="relative flex size-2.5 shrink-0" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-sky-400 opacity-75" />
          <span className="relative inline-flex size-2.5 rounded-full bg-sky-500" />
        </span>
      )}
      <span>
        <span className="font-semibold">{job.type === "sync" ? "Sync" : "Analysis"}:</span>{" "}
        {failed ? `Failed. ${job.error ?? ""}` : paused ? `Paused. ${job.error ?? ""}` : describe(job)}
      </span>
    </div>
  );
}
