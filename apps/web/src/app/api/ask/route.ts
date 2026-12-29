import { NextResponse } from "next/server";
import { z } from "zod";
import { isUuid } from "@/lib/db";
import { questionsToday } from "@/lib/queries";
import { apiScope } from "@/lib/session";

export const maxDuration = 60;
const LIMIT = 20;
const schema = z.object({ question: z.string().trim().min(3).max(300), productId: z.string().optional() });

/** POST /api/ask : F12, answer a question from this workspace's reviews. */
export async function POST(request: Request) {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ask a question of 3 to 300 characters." }, { status: 400 });
  if ((await questionsToday(scope.workspaceId)) >= LIMIT) {
    return NextResponse.json({ error: `You can ask ${LIMIT} questions a day. Try again tomorrow.` }, { status: 429 });
  }
  const url = process.env.AI_SERVICE_URL;
  if (!url || !process.env.AI_SERVICE_TOKEN) return NextResponse.json({ error: "The AI service is not configured." }, { status: 503 });
  const res = await fetch(`${url}/ask`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.AI_SERVICE_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      workspace_id: scope.workspaceId,
      user_id: scope.userId,
      question: parsed.data.question,
      product_id: isUuid(parsed.data.productId) ? parsed.data.productId : null,
    }),
    signal: AbortSignal.timeout(55_000),
    cache: "no-store",
  }).catch(() => null);
  const data = res?.ok ? await res.json() : null;
  if (!data) return NextResponse.json({ error: "Could not reach the AI service. Try again." }, { status: 502 });
  if (data.error) return NextResponse.json({ error: data.error }, { status: 429 });
  return NextResponse.json({ id: data.id, status: data.status });
}
