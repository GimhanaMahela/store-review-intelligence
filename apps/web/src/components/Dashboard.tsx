import {
  AlertTriangle, ArrowRight, ChevronRight, Inbox, ListOrdered, MessageSquareText, Package, Plug, TrendingDown, TrendingUp,
} from "lucide-react";
import Link from "next/link";
import {
  activeJobs, dashboardStats, listProducts, listStores, listTopics, type Range, type TopicRow,
} from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { JobProgress } from "./JobProgress";
import { ProductImage } from "./ProductImage";
import { LoadSampleData } from "./SampleData";
import { ScoreParts } from "./ScoreParts";
import { Alert, ButtonLink, Card, CardHeader, EmptyState, PageHeader, ScoreBadge, scoreColor, StatusBadge } from "./ui";

const RANGES: { value: Range; label: string }[] = [
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];

export function RangePicker({ href, range }: { href: string; range: Range }) {
  return (
    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-card" role="group" aria-label="Date range">
      {RANGES.map((r) => (
        <Link
          key={r.value}
          href={`${href}?range=${r.value}`}
          aria-current={r.value === range ? "true" : undefined}
          className={`rounded-lg px-3 py-1 font-medium no-underline transition-colors ${r.value === range ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
        >
          {r.label}
        </Link>
      ))}
    </div>
  );
}

function Stat({ label, value, href, sub, icon, tone = "indigo" }: { label: string; value: string; href: string; sub?: string; icon: React.ReactNode; tone?: "indigo" | "red" | "slate" | "amber" }) {
  const tones = { indigo: "bg-indigo-50 text-indigo-600", red: "bg-red-50 text-red-600", slate: "bg-slate-100 text-slate-600", amber: "bg-amber-50 text-amber-600" };
  return (
    <Link href={href} className="group block rounded-2xl border border-slate-200/80 bg-white p-5 no-underline shadow-card transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lift">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className={`grid size-8 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span>
      </div>
      <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </Link>
  );
}

export function TopicCard({ topic, base, rank, picture = true }: { topic: TopicRow; base: string; rank?: number; picture?: boolean }) {
  return (
    <li className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 pl-5 transition hover:border-slate-300 hover:shadow-card">
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${scoreColor(topic.score)}`} />
      <div className="flex items-start gap-3">
        {(rank !== undefined || picture) && (
          <div className="flex shrink-0 flex-col items-center gap-2 sm:flex-row sm:items-start sm:gap-3">
            {rank !== undefined && (
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 tabular-nums">
                #{rank}
              </span>
            )}
            {picture && <ProductImage src={topic.product_image} className="size-14 sm:size-20" />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {topic.insight_id ? (
              <Link href={`${base}/insights/${topic.insight_id}`} className="font-semibold text-slate-900 no-underline hover:text-indigo-700">
                {topic.name}
              </Link>
            ) : (
              <span className="font-semibold">{topic.name}</span>
            )}
            <ScoreBadge score={topic.score} />
            <StatusBadge status={topic.insight_status} />
          </div>
          <div className="mt-1 text-sm text-slate-500">
            <Link href={`${base}/products/${topic.product_id}`} className="text-slate-500 no-underline hover:text-slate-900">
              {topic.product_name}
            </Link>
            <span aria-hidden> · </span>
            <Link href={`${base}/reviews?topic=${topic.id}`} className="font-medium text-indigo-700">
              {topic.review_count} reviews from {topic.customer_count} customers
            </Link>
          </div>
          {topic.problem && <p className="mt-2 text-sm text-slate-700">{topic.problem}</p>}
          <div className="mt-3 border-t border-slate-100 pt-3">
            <ScoreParts parts={topic.score_parts} compact />
          </div>
        </div>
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
          <EmptyState icon={<Plug className="size-6" />} title="Connect your store" action={
              <div className="flex flex-wrap items-start justify-center gap-3">
                <ButtonLink href="/app/connect">Connect WooCommerce</ButtonLink>
                <LoadSampleData />
              </div>
            }
          >
            Connect your WooCommerce store with a read-only API key, or import a CSV of reviews. We show which
            problems customers keep reporting, with the reviews as proof. No store at hand? Load made-up sample data and try
            everything; you can remove it in one click.
          </EmptyState>
        ) : (
          <EmptyState icon={<Inbox className="size-6" />} title="No reviews yet">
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
      {stores.some((s) => s.platform === "demo") && (
        <Alert tone="amber">
          <strong>You are looking at sample data.</strong> The store and its reviews are made up.{" "}
          <Link href="/app/connect" className="font-medium underline">
            Remove it on the Store page
          </Link>{" "}
          before you add your own reviews.
        </Alert>
      )}
      {scope.readOnly && first?.insight_id && (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 p-6 text-white shadow-lift sm:p-8">
          <div aria-hidden className="absolute -top-24 -right-24 size-72 rounded-full bg-indigo-500/30 blur-3xl" />
          <div className="relative">
            <h2 className="text-lg font-semibold">Guided tour: three steps</h2>
            <ol className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              {[
                ["1. Top problem:", `${first.name} on ${first.product_name}, priority ${first.score}.`],
                ["2. Evidence:", `${first.review_count} original reviews from ${first.customer_count} customers.`],
                ["3. Suggested action:", "what the owner can change."],
              ].map(([h, t]) => (
                <li key={h} className="rounded-xl bg-white/10 p-3 ring-1 ring-white/10">
                  <span className="font-semibold text-white">{h}</span> <span className="text-indigo-100">{t}</span>
                </li>
              ))}
            </ol>
            <div className="mt-5">
              <Link
                href={`${b}/insights/${first.insight_id}?tour=1`}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-indigo-700 no-underline shadow-sm hover:bg-indigo-50"
              >
                Start with the top problem <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      )}

      <PageHeader title="Dashboard" description="What customers keep reporting, ranked by priority." actions={<RangePicker href={b} range={range} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<MessageSquareText className="size-4" />} label="Reviews this month" value={String(stats.this_month)} href={`${b}/reviews?from=${stats.month_start}`} sub={`since ${stats.month_start}`} />
        <Stat icon={<TrendingDown className="size-4" />} tone="red" label="Negative reviews" value={`${negShare}%`} href={`${b}/reviews?sentiment=negative${q}`} sub={`${stats.negative} of ${stats.analyzed} analysed`} />
        <Stat icon={<ListOrdered className="size-4" />} tone="slate" label="Reviews in range" value={String(stats.in_range)} href={`${b}/reviews?${q.slice(1)}`} sub={RANGES.find((r) => r.value === range)?.label} />
        <Stat icon={<AlertTriangle className="size-4" />} tone="amber" label="Needs review" value={String(stats.needs_review)} href={`${b}/reviews?needs=1`} sub="low-confidence AI labels" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader icon={<ListOrdered className="size-4" />} title="Top problems" description="Ranked by priority score (0–100). Drafts are not yet reviewed by you." />
          {top.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No recurring problems found yet. Topics need 3 or more reviews from 3 different customers.</p>
          ) : (
            <ol className="mt-5 space-y-3">
              {top.map((t, i) => (
                <TopicCard key={t.id} topic={t} base={b} rank={i + 1} />
              ))}
            </ol>
          )}
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader icon={<TrendingUp className="size-4" />} title="Growing problems" description="More reports in the last 30 days than the 30 before." />
            {growing.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">Nothing is growing right now.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 text-sm">
                {growing.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={t.insight_id ? `${b}/insights/${t.insight_id}` : `${b}/reviews?topic=${t.id}`}
                      className="-mx-2 flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-slate-800 no-underline hover:bg-slate-50"
                    >
                      <span className="truncate font-medium">{t.name}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 tabular-nums">
                        <TrendingUp className="size-3" aria-hidden />
                        {t.score_parts.inputs?.prev_30 ?? 0} → {t.score_parts.inputs?.last_30 ?? 0}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader icon={<Package className="size-4" />} title="Products" />
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {products.map((p) => (
                <li key={p.id}>
                  <Link href={`${b}/products/${p.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 font-medium text-slate-800 no-underline hover:bg-slate-50">
                    <ProductImage src={p.image_url} className="size-10" />
                    <span className="min-w-0 flex-1">{p.name}</span>
                    {p.price && <span className="text-slate-500 tabular-nums">{p.price}</span>}
                    <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
