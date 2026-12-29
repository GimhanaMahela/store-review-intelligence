import Link from "next/link";
import {
  activeJobs, dashboardStats, listProducts, listStores, listTopics, type Range, type TopicRow,
} from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { JobProgress } from "./JobProgress";
import { ScoreParts } from "./ScoreParts";
import { ButtonLink, Card, EmptyState, ScoreBadge, StatusBadge } from "./ui";

const RANGES: { value: Range; label: string }[] = [
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];

export function RangePicker({ href, range }: { href: string; range: Range }) {
  return (
    <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm" role="group" aria-label="Date range">
      {RANGES.map((r) => (
        <Link
          key={r.value}
          href={`${href}?range=${r.value}`}
          aria-current={r.value === range ? "true" : undefined}
          className={`rounded-md px-3 py-1 no-underline ${r.value === range ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}
        >
          {r.label}
        </Link>
      ))}
    </div>
  );
}

function Stat({ label, value, href, sub }: { label: string; value: string; href: string; sub?: string }) {
  return (
    <Link href={href} className="block rounded-xl border border-slate-200 bg-white p-4 no-underline hover:border-indigo-300">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </Link>
  );
}

export function TopicCard({ topic, base, rank }: { topic: TopicRow; base: string; rank?: number }) {
  return (
    <li className="rounded-lg border border-slate-200 p-3">
      <div className="flex flex-wrap items-start gap-2">
        {rank !== undefined && <span className="mt-0.5 text-sm font-semibold text-slate-400">#{rank}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {topic.insight_id ? (
              <Link href={`${base}/insights/${topic.insight_id}`} className="font-medium text-slate-900">
                {topic.name}
              </Link>
            ) : (
              <span className="font-medium">{topic.name}</span>
            )}
            <ScoreBadge score={topic.score} />
            <StatusBadge status={topic.insight_status} />
          </div>
          <div className="mt-0.5 text-sm text-slate-600">
            <Link href={`${base}/products/${topic.product_id}`} className="text-slate-600">
              {topic.product_name}
            </Link>
            {" · "}
            <Link href={`${base}/reviews?topic=${topic.id}`} className="text-indigo-700">
              {topic.review_count} reviews from {topic.customer_count} customers
            </Link>
          </div>
          {topic.problem && <p className="mt-1.5 text-sm text-slate-700">{topic.problem}</p>}
        </div>
      </div>
      <div className="mt-3">
        <ScoreParts parts={topic.score_parts} compact />
      </div>
    </li>
  );
}

export async function Dashboard({ scope, range }: { scope: Scope; range: Range }) {
  const ws = scope.workspaceId;
  const [stats, stores, jobs, top, growing, products] = await Promise.all([
    dashboardStats(ws, range),
    scope.readOnly ? Promise.resolve([]) : listStores(ws),
    scope.readOnly ? Promise.resolve([]) : activeJobs(ws),
    listTopics(ws, { limit: 5 }),
    listTopics(ws, { limit: 5, growing: true }),
    listProducts(ws),
  ]);
  const b = scope.base;

  if (stats.total === 0) {
    return (
      <div className="space-y-4">
        {jobs.map((j) => (
          <JobProgress key={j.id} job={j} />
        ))}
        {stores.length === 0 ? (
          <EmptyState title="Connect your store" action={<ButtonLink href="/app/connect">Connect WooCommerce</ButtonLink>}>
            Connect your WooCommerce store with a read-only API key, or import a CSV of reviews. We show which
            problems customers keep reporting, with the reviews as proof.
          </EmptyState>
        ) : (
          <EmptyState title="No reviews yet">
            {jobs.length ? "Your reviews are being imported." : "This store has no approved reviews yet. Try Sync now on the Store page."}
          </EmptyState>
        )}
      </div>
    );
  }

  const negShare = stats.analyzed ? Math.round((stats.negative / stats.analyzed) * 100) : 0;
  const q = range === "all" ? "" : `&range=${range}`;
  const first = top[0];

  return (
    <div className="space-y-6">
      {jobs.map((j) => (
        <JobProgress key={j.id} job={j} />
      ))}
      {scope.readOnly && first?.insight_id && (
        <Card className="border-indigo-200 bg-indigo-50">
          <h2 className="font-semibold">Guided tour: three steps</h2>
          <ol className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
            <li>
              <span className="font-medium">1. Top problem:</span> {first.name} on {first.product_name}, priority {first.score}.
            </li>
            <li>
              <span className="font-medium">2. Evidence:</span> {first.review_count} original reviews from {first.customer_count} customers.
            </li>
            <li>
              <span className="font-medium">3. Suggested action:</span> what the owner can change.
            </li>
          </ol>
          <div className="mt-3">
            <ButtonLink href={`${b}/insights/${first.insight_id}?tour=1`}>Start with the top problem</ButtonLink>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <RangePicker href={b} range={range} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Reviews this month" value={String(stats.this_month)} href={`${b}/reviews?from=${stats.month_start}`} sub={`since ${stats.month_start}`} />
        <Stat label="Negative reviews" value={`${negShare}%`} href={`${b}/reviews?sentiment=negative${q}`} sub={`${stats.negative} of ${stats.analyzed} analysed`} />
        <Stat label="Reviews in range" value={String(stats.in_range)} href={`${b}/reviews?${q.slice(1)}`} sub={RANGES.find((r) => r.value === range)?.label} />
        <Stat label="Needs review" value={String(stats.needs_review)} href={`${b}/reviews?needs=1`} sub="low-confidence AI labels" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">Top problems</h2>
          <p className="text-sm text-slate-500">Ranked by priority score (0–100). Drafts are not yet reviewed by you.</p>
          {top.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No recurring problems found yet. Topics need 3 or more reviews from 3 different customers.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {top.map((t, i) => (
                <TopicCard key={t.id} topic={t} base={b} rank={i + 1} />
              ))}
            </ol>
          )}
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="font-semibold">Growing problems</h2>
            <p className="text-sm text-slate-500">More reports in the last 30 days than the 30 before.</p>
            {growing.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">Nothing is growing right now.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {growing.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2">
                    <Link href={t.insight_id ? `${b}/insights/${t.insight_id}` : `${b}/reviews?topic=${t.id}`}>{t.name}</Link>
                    <span className="text-xs tabular-nums text-slate-500">
                      {t.score_parts.inputs?.prev_30 ?? 0} → {t.score_parts.inputs?.last_30 ?? 0}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="font-semibold">Products</h2>
            <ul className="mt-3 space-y-1.5 text-sm">
              {products.map((p) => (
                <li key={p.id}>
                  <Link href={`${b}/products/${p.id}`}>{p.name}</Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
