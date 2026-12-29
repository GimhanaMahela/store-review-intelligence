import Link from "next/link";
import type { getProduct } from "@/lib/queries";
import { TYPE_LABELS } from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { TopicCard } from "./Dashboard";
import { Card } from "./ui";

type Data = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

export function ProductView({ scope, data }: { scope: Scope; data: Data }) {
  const { product, trend, types, topics } = data;
  const b = scope.base;
  const maxTypes = Math.max(1, ...types.map((t) => t.reviews));
  return (
    <div className="space-y-5">
      <Link href={b} className="text-sm text-slate-600">
        ← Dashboard
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{product.name}</h1>
        <p className="text-sm text-slate-600">
          <Link href={`${b}/reviews?product=${product.id}`}>{product.reviews} reviews</Link>
          {product.avg_rating !== null && <> · average rating {product.avg_rating}</>}
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Rating trend</h2>
          <p className="text-sm text-slate-500">Average rating per month.</p>
          {trend.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No reviews yet.</p>
          ) : (
            <div className="mt-4 flex h-40 items-end gap-1.5" role="img" aria-label="Average rating per month">
              {trend.map((m) => (
                <Link
                  key={m.month}
                  href={`${b}/reviews?product=${product.id}&from=${m.month}-01`}
                  className="group flex flex-1 flex-col items-center justify-end gap-1 no-underline"
                  title={`${m.month}: ${m.avg_rating} average from ${m.reviews} reviews`}
                >
                  <span className="text-xs tabular-nums text-slate-600">{m.avg_rating.toFixed(1)}</span>
                  <span className="w-full rounded-t bg-indigo-500 group-hover:bg-indigo-600" style={{ height: `${(m.avg_rating / 5) * 100}px` }} />
                  <span className="text-[10px] text-slate-500">{m.month.slice(2)}</span>
                </Link>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Problem types</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {types.map((t) => (
              <li key={t.type}>
                <Link href={`${b}/reviews?product=${product.id}&type=${t.type}`} className="flex items-center gap-3 no-underline">
                  <span className="w-32 shrink-0 text-slate-700">{TYPE_LABELS[t.type] ?? t.type}</span>
                  <span className="h-2 rounded bg-slate-300" style={{ width: `${(t.reviews / maxTypes) * 60}%` }} />
                  <span className="tabular-nums text-slate-600">{t.reviews}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card>
        <h2 className="font-semibold">Insights for this product</h2>
        {topics.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No recurring problems found for this product.</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {topics.map((t) => (
              <TopicCard key={t.id} topic={t} base={b} />
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
