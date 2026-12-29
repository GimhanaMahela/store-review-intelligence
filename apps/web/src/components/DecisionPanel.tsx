"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, Card } from "./ui";

export function DecisionPanel({ id, status, problem, action }: { id: string; status: string; problem: string; action: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ problem, action });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(body: Record<string, string>) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/insights/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, reason: reason || undefined }),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => null))?.error ?? "Could not save the decision.");
      return;
    }
    setReason("");
    setEditing(false);
    router.refresh();
  }

  return (
    <Card>
      <h2 className="font-semibold">Your decision</h2>
      {editing ? (
        <div className="mt-3 space-y-3">
          <label className="block text-sm">
            Problem
            <textarea value={draft.problem} onChange={(e) => setDraft({ ...draft, problem: e.target.value })} rows={3} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            Action
            <textarea value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value })} rows={3} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
        </div>
      ) : null}
      {status !== "fixed" && (
        <label className="mt-3 block text-sm">
          Reason (optional)
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5" />
        </label>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {editing ? (
          <>
            <button disabled={busy} className={buttonClass()} onClick={() => send({ decision: "edit", ...draft })}>
              Save edit
            </button>
            <button disabled={busy} className={buttonClass("secondary")} onClick={() => setEditing(false)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            {(status === "draft" || status === "rejected") && (
              <button disabled={busy} className={buttonClass()} onClick={() => send({ decision: "approve" })}>
                Approve
              </button>
            )}
            {status !== "fixed" && (
              <button disabled={busy} className={buttonClass("secondary")} onClick={() => setEditing(true)}>
                Edit
              </button>
            )}
            {(status === "draft" || status === "approved") && (
              <button disabled={busy} className={buttonClass("danger")} onClick={() => send({ decision: "reject" })}>
                Reject
              </button>
            )}
            {status === "approved" && (
              <button disabled={busy} className={buttonClass("secondary")} onClick={() => send({ decision: "fixed" })}>
                Mark as fixed
              </button>
            )}
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </Card>
  );
}
