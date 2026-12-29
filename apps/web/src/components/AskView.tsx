import Link from "next/link";
import { listProducts, listQuestions } from "@/lib/queries";
import type { Scope } from "@/lib/session";
import { AskForm } from "./AskForm";
import { ReviewItem } from "./ReviewInbox";
import { BadgeCheck, CircleHelp, MessagesSquare, SearchX } from "lucide-react";
import { Alert, Badge, Card, EmptyState, PageHeader } from "./ui";

export async function AskView({ scope }: { scope: Scope }) {
  const [questions, products] = await Promise.all([listQuestions(scope.workspaceId), listProducts(scope.workspaceId)]);
  const b = scope.base;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Ask your reviews"
        description={
          <>
            Answers use only your customers&apos; reviews and cite them. With fewer than 3 matching reviews you get
            &ldquo;not enough evidence&rdquo; instead of a guess.
          </>
        }
      />
      {scope.readOnly ? (
        <Alert tone="amber">Example questions, answered in advance so the demo uses no AI requests. Sign up to ask your own.</Alert>
      ) : (
        <AskForm products={products} />
      )}
      {questions.length === 0 && !scope.readOnly && (
        <EmptyState icon={<MessagesSquare className="size-6" />} title="No questions yet">Try: &ldquo;Why are customers returning this product?&rdquo;</EmptyState>
      )}
      {questions.map((q) => (
        <Card key={q.id}>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500">
              <CircleHelp className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-900">{q.question}</h2>
              {q.product_name && <p className="text-xs text-slate-500">About {q.product_name}</p>}
            </div>
          </div>
          {q.result.status === "answered" ? (
            <div className="mt-4 rounded-xl bg-slate-50 p-4">
              <p className="text-slate-800">{q.result.answer}</p>
              {/* The count is calculated by code from the verified citations. */}
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Badge tone="green">
                  <BadgeCheck className="size-3.5" aria-hidden />
                  Verified
                </Badge>
                <Link href={`${b}/reviews?question=${q.id}`} className="font-medium text-indigo-700">
                  Based on {q.cited.length} cited reviews
                </Link>
              </p>
              <details className="group mt-3">
                <summary className="cursor-pointer text-sm font-medium text-slate-600 hover:text-slate-900">Show the reviews</summary>
                <ul className="mt-2 rounded-lg bg-white px-4 py-1 ring-1 ring-slate-200">
                  {q.cited.map((r) => (
                    <ReviewItem key={r.id} r={r} base={b} />
                  ))}
                </ul>
              </details>
            </div>
          ) : (
            <p className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50/60 p-4 text-sm text-slate-700">
              <SearchX className="size-4 text-amber-600" aria-hidden />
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
