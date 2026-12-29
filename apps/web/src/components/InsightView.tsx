import Link from "next/link";
import type { getInsight } from "@/lib/queries";
import { TYPE_LABELS } from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { DecisionPanel } from "./DecisionPanel";
import { ReviewItem } from "./ReviewInbox";
import { ScoreParts } from "./ScoreParts";
import { Badge, Card, formatDate, ScoreBadge, StatusBadge } from "./ui";

type Data = NonNullable<Awaited<ReturnType<typeof getInsight>>>;

export function InsightView({ scope, data, tour }: { scope: Scope; data: Data; tour: boolean }) {
  const { insight: i, evidence, decisions } = data;
  const b = scope.base;
  return (
    <div className="space-y-5">
      <Link href={b} className="text-sm text-slate-600">
        ← Dashboard
      </Link>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{i.name}</h1>
          <ScoreBadge score={i.score} />
          <StatusBadge status={i.status} />
          <Badge>{TYPE_LABELS[i.type] ?? i.type}</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          <Link href={`${b}/products/${i.product_id}`}>{i.product_name}</Link>
        </p>
      </div>

      {i.status === "draft" && (
        <p className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-900">
          <strong>Draft.</strong> Written by AI and not yet reviewed. Drafts are left out of reports until approved.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            {tour && <Badge tone="blue">Step 1 · Top problem</Badge>}
            <h2 className="mt-1 text-sm font-medium uppercase tracking-wide text-slate-500">What customers report</h2>
            <p className="mt-1 text-lg">{i.problem}</p>
            {/* Counts are calculated by code from the topic, never written by the LLM. */}
            <p className="mt-2 text-sm text-slate-600">
              <Link href={`${b}/reviews?topic=${i.topic_id}`} className="font-medium text-indigo-700">
                {i.review_count} reviews from {i.customer_count} different customers
              </Link>{" "}
              are in this topic.
            </p>
            {tour && (
              <div className="mt-4">
                <Badge tone="blue">Step 3 · Suggested action</Badge>
              </div>
            )}
            <h2 className="mt-4 text-sm font-medium uppercase tracking-wide text-slate-500">Suggested action</h2>
            <p className="mt-1">{i.action}</p>
            {i.edited && (
              <details className="mt-3 text-sm text-slate-600">
                <summary className="cursor-pointer">Edited by the owner. Show the original AI text</summary>
                <p className="mt-2">{i.original_ai_text.problem}</p>
                <p className="mt-1">{i.original_ai_text.action}</p>
              </details>
            )}
          </Card>

          <Card>
            {tour && <Badge tone="blue">Step 2 · Evidence</Badge>}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">Supporting reviews ({evidence.length})</h2>
              <Link href={`${b}/reviews?insight=${i.insight_id}`} className="text-sm">
                Open in review list
              </Link>
            </div>
            <p className="text-sm text-slate-500">Original customer reviews. Every one is checked to belong to this store and topic.</p>
            <ul className="mt-2">
              {evidence.map((r) => (
                <ReviewItem key={r.id} r={r} base={b} />
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <h2 className="font-semibold">Priority {i.score}/100</h2>
            <div className="mt-3">
              <ScoreParts parts={i.score_parts} />
            </div>
          </Card>
          {!scope.readOnly && (
            <DecisionPanel id={i.insight_id!} status={i.status} problem={i.problem ?? ""} action={i.action ?? ""} />
          )}
          <Card>
            <h2 className="font-semibold">Decisions</h2>
            {decisions.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">No decisions yet.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {decisions.map((d, n) => (
                  <li key={n}>
                    <span className="font-medium capitalize">{d.decision}</span> by {d.who} on {formatDate(d.decided_at)}
                    {d.reason && <p className="text-slate-600">“{d.reason}”</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
