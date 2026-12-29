import Link from "next/link";
import {
  LOW_CONFIDENCE, listProducts, PROBLEM_TYPES, searchReviews, TYPE_LABELS, type ReviewFilters, type ReviewRow,
} from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { Badge, Card, EmptyState, formatDate, Stars, typeTone } from "./ui";

export function ReviewItem({ r, base }: { r: ReviewRow; base: string }) {
  return (
    <li className="border-b border-slate-100 py-3 last:border-0">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Stars rating={r.rating} />
        <Link href={`${base}/products/${r.product_id}`} className="text-slate-600">
          {r.product_name}
        </Link>
        <span className="text-slate-400">{formatDate(r.reviewed_at)}</span>
      </div>
      {/* Original review text, exactly as imported. AI labels are shown beside it, never mixed in. */}
      <p className="mt-1 whitespace-pre-line text-slate-800">{r.text}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {r.type ? (
          <>
            <Badge tone={typeTone(r.type)}>{TYPE_LABELS[r.type] ?? r.type}</Badge>
            <Badge tone={r.sentiment === "negative" ? "red" : r.sentiment === "positive" ? "green" : "slate"}>{r.sentiment}</Badge>
            <Badge>severity {r.severity}</Badge>
            {r.confidence !== null && r.confidence < LOW_CONFIDENCE && <Badge tone="amber">needs review</Badge>}
          </>
        ) : (
          <Badge>not analysed yet</Badge>
        )}
      </div>
    </li>
  );
}

function Select({ name, value, options, label }: { name: string; value?: string; options: [string, string][]; label: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-600">
      {label}
      <select name={name} defaultValue={value ?? ""} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900">
        <option value="">All</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export async function ReviewInbox({ scope, filters }: { scope: Scope; filters: ReviewFilters }) {
  const [{ rows, total, page, pageSize }, products] = await Promise.all([
    searchReviews(scope.workspaceId, filters),
    listProducts(scope.workspaceId),
  ]);
  const b = scope.base;
  const keep = Object.entries(filters).filter(([k, v]) => v && k !== "page");
  const pageHref = (p: number) => `${b}/reviews?${new URLSearchParams([...keep, ["page", String(p)]] as [string, string][])}`;
  const pinned = (["topic", "insight", "question", "from", "range"] as const).filter((k) => filters[k]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Reviews</h1>
      <Card>
        <form className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7" action={`${b}/reviews`}>
          <label className="col-span-2 flex flex-col gap-1 text-xs text-slate-600 sm:col-span-3 lg:col-span-2">
            Search text
            <input name="q" defaultValue={filters.q} placeholder="for example: zip" className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900" />
          </label>
          <Select name="product" label="Product" value={filters.product} options={products.map((p) => [p.id, p.name])} />
          <Select name="rating" label="Rating" value={filters.rating} options={["5", "4", "3", "2", "1"].map((r) => [r, `${r} stars`])} />
          <Select name="type" label="Problem type" value={filters.type} options={PROBLEM_TYPES.map((t) => [t, TYPE_LABELS[t]])} />
          <Select name="sentiment" label="Sentiment" value={filters.sentiment} options={[["negative", "Negative"], ["neutral", "Neutral"], ["positive", "Positive"]]} />
          <Select name="range" label="Date" value={filters.range} options={[["30d", "Last 30 days"], ["90d", "Last 90 days"]]} />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="needs" value="1" defaultChecked={filters.needs === "1"} /> Needs review
          </label>
          {pinned.map((k) => (
            <input key={k} type="hidden" name={k} value={filters[k]} />
          ))}
          <div className="col-span-2 flex items-end gap-2 sm:col-span-1">
            <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white">Filter</button>
            <Link href={`${b}/reviews`} className="text-sm text-slate-600">
              Clear
            </Link>
          </div>
        </form>
        {pinned.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Showing reviews for: {pinned.map((k) => (k === "topic" ? "one topic" : k === "insight" ? "one insight's evidence" : k === "question" ? "one answer's citations" : `${k} ${filters[k]}`)).join(", ")}.{" "}
            <Link href={`${b}/reviews`}>Show all</Link>
          </p>
        )}
      </Card>

      {rows.length === 0 ? (
        <EmptyState title="No reviews match">Try fewer filters.</EmptyState>
      ) : (
        <Card>
          <p className="text-sm text-slate-500">
            {total} review{total === 1 ? "" : "s"}
          </p>
          <ul>
            {rows.map((r) => (
              <ReviewItem key={r.id} r={r} base={b} />
            ))}
          </ul>
          {total > pageSize && (
            <nav className="mt-3 flex items-center justify-between text-sm">
              {page > 1 ? <Link href={pageHref(page - 1)}>← Newer</Link> : <span />}
              <span className="text-slate-500">
                Page {page} of {Math.ceil(total / pageSize)}
              </span>
              {page * pageSize < total ? <Link href={pageHref(page + 1)}>Older →</Link> : <span />}
            </nav>
          )}
        </Card>
      )}
    </div>
  );
}
