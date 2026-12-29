import Link from "next/link";
import { listProducts, listQuestions } from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { AskForm } from "./AskForm";
import { ReviewItem } from "./ReviewInbox";
import { Badge, Card, EmptyState } from "./ui";

export async function AskView({ scope }: { scope: Scope }) {
  const [questions, products] = await Promise.all([listQuestions(scope.workspaceId), listProducts(scope.workspaceId)]);
  const b = scope.base;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Ask your reviews</h1>
        <p className="mt-1 text-sm text-slate-600">
          Answers use only your customers&apos; reviews and cite them. With fewer than 3 matching reviews you get
          &ldquo;not enough evidence&rdquo; instead of a guess.
        </p>
      </div>
      {scope.readOnly ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          Example questions, answered in advance so the demo uses no AI requests. Sign up to ask your own.
        </p>
      ) : (
        <AskForm products={products} />
      )}
      {questions.length === 0 && !scope.readOnly && (
        <EmptyState title="No questions yet">Try: &ldquo;Why are customers returning this product?&rdquo;</EmptyState>
      )}
      {questions.map((q) => (
        <Card key={q.id}>
          <h2 className="font-semibold">{q.question}</h2>
          {q.product_name && <p className="text-xs text-slate-500">About {q.product_name}</p>}
          {q.result.status === "answered" ? (
            <>
              <p className="mt-2 text-slate-800">{q.result.answer}</p>
              {/* The count is calculated by code from the verified citations. */}
              <p className="mt-2 text-sm">
                <Badge tone="green">Verified</Badge>{" "}
                <Link href={`${b}/reviews?question=${q.id}`} className="text-indigo-700">
                  Based on {q.cited.length} cited reviews
                </Link>
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-slate-600">Show the reviews</summary>
                <ul className="mt-1">
                  {q.cited.map((r) => (
                    <ReviewItem key={r.id} r={r} base={b} />
                  ))}
                </ul>
              </details>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-700">
              <Badge tone="amber">{q.result.status === "unverified" ? "No verified answer" : "Not enough evidence"}</Badge>{" "}
              {q.result.status === "unverified"
                ? "The answer could not be checked against your reviews, so it is not shown."
                : `Fewer than 3 reviews talk about this${q.result.matched ? ` (${q.result.matched} came close)` : ""}.`}
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}
