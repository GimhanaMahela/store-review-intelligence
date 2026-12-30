import Link from "next/link";
import type { getProduct } from "@/lib/queries";
import { TYPE_LABELS } from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { TopicCard } from "./Dashboard";
import { ProductImage } from "./ProductImage";
import { BarChart3, Layers, ListOrdered, Star } from "lucide-react";
import { Card, CardHeader, PageHeader } from "./ui";

type Data = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

export function ProductView({ scope, data }: { scope: Scope; data: Data }) {
  const { product, trend, types, topics } = data;
  const b = scope.base;
  const maxTypes = Math.max(1, ...types.map((t) => t.reviews));
  return (
    <div className="space-y-5">
      <PageHeader
        back={{ href: b, label: "Dashboard" }}
        media={<ProductImage src={product.image_url} alt={product.name} className="size-24 sm:size-32" />}
        title={product.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {product.price && <span className="text-base font-semibold text-slate-900 tabular-nums">{product.price}</span>}
            <Link href={`${b}/reviews?product=${product.id}`} className="font-medium text-indigo-700">
              {product.reviews} reviews
            </Link>
            {product.avg_rating !== null && (
              <span className="inline-flex items-center gap-1">
                <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden /> average rating {product.avg_rating}
              </span>
            )}
          </span>
        }
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader icon={<BarChart3 className="size-4" />} title="Rating trend" description="Average rating per month." />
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
                  <span className="w-full rounded-t-md bg-gradient-to-t from-indigo-500 to-violet-400 transition-opacity group-hover:opacity-80" style={{ height: `${(m.avg_rating / 5) * 100}px` }} />
                  <span className="text-[10px] text-slate-500">{m.month.slice(2)}</span>
                </Link>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader icon={<Layers className="size-4" />} title="Problem types" description="Reviews per type of problem." />
          <ul className="mt-4 space-y-2.5 text-sm">
            {types.map((t) => (
              <li key={t.type}>
                <Link href={`${b}/reviews?product=${product.id}&type=${t.type}`} className="group flex items-center gap-3 no-underline">
                  <span className="w-32 shrink-0 text-slate-700">{TYPE_LABELS[t.type] ?? t.type}</span>
                  <span className="h-2 rounded-full bg-indigo-200 transition-colors group-hover:bg-indigo-400" style={{ width: `${(t.reviews / maxTypes) * 60}%` }} />
                  <span className="tabular-nums text-slate-600">{t.reviews}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card>
        <CardHeader icon={<ListOrdered className="size-4" />} title="Insights for this product" />
        {topics.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No recurring problems found for this product.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {topics.map((t) => (
              <TopicCard key={t.id} topic={t} base={b} picture={false} />
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
