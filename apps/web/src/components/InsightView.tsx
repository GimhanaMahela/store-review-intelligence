import Link from "next/link";
import type { getInsight } from "@/lib/queries";
import { TYPE_LABELS } from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { DecisionPanel } from "./DecisionPanel";
import { ProductImage } from "./ProductImage";
import { ReviewItem } from "./ReviewInbox";
import { ScoreParts } from "./ScoreParts";
import { History, Lightbulb, MessageSquareQuote, Quote } from "lucide-react";
import { Alert, Badge, Card, CardHeader, formatDate, PageHeader, ScoreBadge, scoreLevel, StatusBadge } from "./ui";

type Data = NonNullable<Awaited<ReturnType<typeof getInsight>>>;

export function InsightView({ scope, data, tour }: { scope: Scope; data: Data; tour: boolean }) {
  const { insight: i, evidence, decisions } = data;
  const b = scope.base;
  return (
    <div className="space-y-5">
      <PageHeader
        back={{ href: b, label: "Dashboard" }}
        media={<ProductImage src={i.product_image} className="size-16 sm:size-20" />}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {i.name}
            <ScoreBadge score={i.score} />
            <StatusBadge status={i.status} />
            <Badge>{TYPE_LABELS[i.type] ?? i.type}</Badge>
          </span>
        }
        description={<Link href={`${b}/products/${i.product_id}`} className="font-medium text-slate-600">{i.product_name}</Link>}
      />

      {i.status === "draft" && (
        <Alert tone="violet">
          <strong>Draft.</strong> Written by AI and not yet reviewed. Drafts are left out of reports until approved.
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            {tour && <Badge tone="blue">Step 1 · Top problem</Badge>}
            <h2 className="mt-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <MessageSquareQuote className="size-4" aria-hidden /> What customers report
            </h2>
            <p className="mt-2 text-xl leading-snug font-medium text-slate-900">{i.problem}</p>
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
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-800 uppercase">
                <Lightbulb className="size-4" aria-hidden /> Suggested action
              </h2>
              <p className="mt-1.5 text-slate-900">{i.action}</p>
            </div>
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
            <div className="mt-2">
              <CardHeader
                icon={<Quote className="size-4" />}
                title={`Supporting reviews (${evidence.length})`}
                description="Original customer reviews. Every one is checked to belong to this store and topic."
                aside={
                  <Link href={`${b}/reviews?insight=${i.insight_id}`} className="text-sm font-medium text-indigo-700">
                    Open in review list
                  </Link>
                }
              />
            </div>
            <ul className="mt-3">
              {evidence.map((r) => (
                <ReviewItem key={r.id} r={r} base={b} />
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <h2 className="text-sm font-medium text-slate-500">Priority</h2>
            <p className="mt-1 flex items-baseline gap-1">
              <span className="text-4xl font-semibold tracking-tight tabular-nums">{i.score}</span>
              <span className="text-slate-400">/100</span>
              <span className="ml-2 text-sm font-medium text-slate-500 capitalize">{scoreLevel(i.score)}</span>
            </p>
            <div className="mt-5">
              <ScoreParts parts={i.score_parts} />
            </div>
          </Card>
          {!scope.readOnly && (
            <DecisionPanel id={i.insight_id!} status={i.status} problem={i.problem ?? ""} action={i.action ?? ""} />
          )}
          <Card>
            <CardHeader icon={<History className="size-4" />} title="Decisions" />
            {decisions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">No decisions yet.</p>
            ) : (
              <ul className="mt-4 space-y-3 border-l border-slate-200 pl-4 text-sm">
                {decisions.map((d, n) => (
                  <li key={n} className="relative">
                    <span aria-hidden className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-white bg-indigo-500" />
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
