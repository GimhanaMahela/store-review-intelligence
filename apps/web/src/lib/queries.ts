import "server-only";
import { isUuid, wsQuery, wsQueryOne } from "./db";

export const PROBLEM_TYPES = [
  "quality", "sizing", "wrong_description", "delivery", "packaging", "price", "service", "praise", "other",
] as const;
export const TYPE_LABELS: Record<string, string> = {
  quality: "Quality", sizing: "Sizing", wrong_description: "Not as described", delivery: "Delivery",
  packaging: "Packaging", price: "Price", service: "Service", praise: "Praise", other: "Other",
};
export const LOW_CONFIDENCE = 0.6;

export type Range = "30d" | "90d" | "all";
export const parseRange = (v: unknown): Range => (v === "30d" || v === "90d" ? v : "all");
const rangeDays = (r: Range) => (r === "30d" ? 30 : r === "90d" ? 90 : null);

/** Date ranges are measured back from the newest review, so sample data stays meaningful. */
async function rangeStart(ws: string, range: Range): Promise<string | null> {
  const days = rangeDays(range);
  if (!days) return null;
  const row = await wsQueryOne<{ start: string | null }>(
    ws,
    `select (coalesce(max(reviewed_at), now()) - make_interval(days => $2))::text as start
     from reviews where workspace_id = $1`,
    [days],
  );
  return row?.start ?? null;
}

export type Store = { id: string; platform: string; url: string; last_synced_at: string | null; reviews: number };

export function listStores(ws: string) {
  return wsQuery<Store>(
    ws,
    `select s.id, s.platform, s.url, s.last_synced_at,
            (select count(*)::int from reviews r where r.workspace_id = $1 and r.store_id = s.id) as reviews
     from stores s where s.workspace_id = $1 order by s.created_at`,
  );
}

export type ActiveJob = { id: string; type: string; status: string; progress: Record<string, unknown>;
  error: string | null; run_after: string; store_id: string };

export function activeJobs(ws: string) {
  return wsQuery<ActiveJob>(
    ws,
    `select id, type, status, progress, error, run_after, store_id from jobs
     where workspace_id = $1 and (status in ('queued','running','paused')
       or (status = 'failed' and updated_at > now() - interval '1 day'))
     order by created_at desc`,
  );
}

export type ScorePart = { value: number; points: number; weight: number };
export type TopicRow = {
  id: string; name: string; type: string; score: number; product_id: string; product_name: string; product_image: string | null;
  score_parts: Record<"severity" | "reach" | "growth" | "sentiment", ScorePart> & { inputs?: Record<string, number> };
  review_count: number; customer_count: number; insight_id: string | null; insight_status: string | null;
  problem: string | null; action: string | null;
};

const TOPIC_SELECT = `
  select t.id, t.name, t.type, t.score, t.score_parts, t.product_id, p.name as product_name, p.image_url as product_image,
         (select count(*)::int from topic_reviews tr where tr.topic_id = t.id and tr.workspace_id = $1) as review_count,
         (select count(distinct r.customer_hash)::int from topic_reviews tr join reviews r on r.id = tr.review_id
            where tr.topic_id = t.id and tr.workspace_id = $1) as customer_count,
         i.id as insight_id, i.status as insight_status, i.problem, i.action
  from topics t
  join products p on p.id = t.product_id
  left join insights i on i.topic_id = t.id and i.workspace_id = $1`;

export function listTopics(ws: string, opts: { productId?: string; limit?: number; growing?: boolean } = {}) {
  const params: unknown[] = [];
  let where = "where t.workspace_id = $1 and t.status = 'active'";
  if (opts.productId && isUuid(opts.productId)) {
    params.push(opts.productId);
    where += ` and t.product_id = $${params.length + 1}`;
  }
  if (opts.growing) where += " and (t.score_parts->'growth'->>'value')::float > 0";
  const order = opts.growing
    ? "order by (t.score_parts->'growth'->>'value')::float desc, t.score desc"
    : "order by t.score desc, t.id";
  params.push(opts.limit ?? 50);
  return wsQuery<TopicRow>(ws, `${TOPIC_SELECT} ${where} ${order} limit $${params.length + 1}`, params);
}

export type DashboardStats = {
  total: number; in_range: number; this_month: number; negative: number; needs_review: number;
  analyzed: number; month_start: string;
};

export async function dashboardStats(ws: string, range: Range): Promise<DashboardStats> {
  const start = await rangeStart(ws, range);
  const row = await wsQueryOne<DashboardStats>(
    ws,
    `select count(*)::int as total,
            count(*) filter (where $2::timestamptz is null or r.reviewed_at >= $2)::int as in_range,
            count(*) filter (where r.reviewed_at >= date_trunc('month', m.latest))::int as this_month,
            count(*) filter (where a.sentiment = 'negative' and ($2::timestamptz is null or r.reviewed_at >= $2))::int
              as negative,
            count(*) filter (where a.confidence < ${LOW_CONFIDENCE})::int as needs_review,
            count(a.review_id) filter (where $2::timestamptz is null or r.reviewed_at >= $2)::int as analyzed,
            date_trunc('month', m.latest)::date::text as month_start
     from reviews r
     left join review_analysis a on a.review_id = r.id and a.workspace_id = $1
     cross join (select coalesce(max(reviewed_at), now()) as latest from reviews where workspace_id = $1) m
     where r.workspace_id = $1
     group by m.latest`,
    [start],
  );
  return row ?? { total: 0, in_range: 0, this_month: 0, negative: 0, needs_review: 0, analyzed: 0, month_start: "" };
}

export { rangeStart };

export type ReviewFilters = {
  q?: string; product?: string; rating?: string; type?: string; sentiment?: string; needs?: string;
  topic?: string; insight?: string; question?: string; from?: string; range?: string; page?: string;
};

export type ReviewRow = {
  id: string; text: string; rating: number; reviewed_at: string; product_id: string; product_name: string;
  type: string | null; sentiment: string | null; severity: number | null; confidence: number | null;
};

export async function searchReviews(ws: string, f: ReviewFilters) {
  const params: unknown[] = [];
  const add = (v: unknown) => {
    params.push(v);
    return `$${params.length + 1}`;
  };
  const where = ["r.workspace_id = $1"];
  if (f.q?.trim()) where.push(`r.text ilike ${add(`%${f.q.trim().replace(/[\\%_]/g, (c) => "\\" + c)}%`)}`);
  if (isUuid(f.product)) where.push(`r.product_id = ${add(f.product)}`);
  if (f.rating && /^[1-5]$/.test(f.rating)) where.push(`r.rating = ${add(Number(f.rating))}`);
  if (f.type && (PROBLEM_TYPES as readonly string[]).includes(f.type)) where.push(`a.type = ${add(f.type)}`);
  if (f.sentiment && ["positive", "neutral", "negative"].includes(f.sentiment)) where.push(`a.sentiment = ${add(f.sentiment)}`);
  if (f.needs === "1") where.push(`a.confidence < ${LOW_CONFIDENCE}`);
  if (isUuid(f.topic)) {
    where.push(`exists (select 1 from topic_reviews tr where tr.workspace_id = $1 and tr.review_id = r.id and tr.topic_id = ${add(f.topic)})`);
  }
  if (isUuid(f.insight)) {
    where.push(`exists (select 1 from insight_evidence ie where ie.workspace_id = $1 and ie.review_id = r.id and ie.insight_id = ${add(f.insight)})`);
  }
  if (isUuid(f.question)) {
    where.push(`exists (select 1 from question_citations qc where qc.workspace_id = $1 and qc.review_id = r.id and qc.question_id = ${add(f.question)})`);
  }
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) where.push(`r.reviewed_at >= ${add(f.from)}`);
  const start = await rangeStart(ws, parseRange(f.range));
  if (start) where.push(`r.reviewed_at >= ${add(start)}`);
  const page = Math.max(1, Number(f.page) || 1);
  const pageSize = 25;
  const sqlWhere = where.join(" and ");
  const from = `from reviews r join products p on p.id = r.product_id
                left join review_analysis a on a.review_id = r.id and a.workspace_id = $1`;
  const [rows, total] = await Promise.all([
    wsQuery<ReviewRow>(
      ws,
      `select r.id, r.text, r.rating, r.reviewed_at, r.product_id, p.name as product_name,
              a.type, a.sentiment, a.severity, a.confidence
       ${from} where ${sqlWhere} order by r.reviewed_at desc, r.id
       limit ${pageSize} offset ${(page - 1) * pageSize}`,
      params,
    ),
    wsQueryOne<{ n: number }>(ws, `select count(*)::int as n ${from} where ${sqlWhere}`, params),
  ]);
  return { rows, total: total?.n ?? 0, page, pageSize };
}

export function listProducts(ws: string) {
  return wsQuery<{ id: string; name: string; image_url: string | null; price: string | null }>(
    ws,
    "select id, name, image_url, price from products where workspace_id = $1 order by name",
  );
}

export type InsightDetail = TopicRow & {
  topic_id: string; status: string; original_ai_text: { problem: string; action: string; model?: string };
  edited: boolean; insight_created_at: string;
};

export async function getInsight(ws: string, id: string) {
  if (!isUuid(id)) return null;
  const insight = await wsQueryOne<InsightDetail>(
    ws,
    `select i.id as insight_id, i.status, i.problem, i.action, i.original_ai_text, i.edited,
            i.created_at as insight_created_at, i.status as insight_status,
            t.id as topic_id, t.id, t.name, t.type, t.score, t.score_parts, t.product_id, p.name as product_name, p.image_url as product_image,
            (select count(*)::int from topic_reviews tr where tr.topic_id = t.id and tr.workspace_id = $1) as review_count,
            (select count(distinct r.customer_hash)::int from topic_reviews tr join reviews r on r.id = tr.review_id
               where tr.topic_id = t.id and tr.workspace_id = $1) as customer_count
     from insights i join topics t on t.id = i.topic_id join products p on p.id = t.product_id
     where i.workspace_id = $1 and i.id = $2`,
    [id],
  );
  if (!insight) return null;
  const [evidence, decisions] = await Promise.all([
    wsQuery<ReviewRow>(
      ws,
      `select r.id, r.text, r.rating, r.reviewed_at, r.product_id, p.name as product_name,
              a.type, a.sentiment, a.severity, a.confidence
       from insight_evidence ie join reviews r on r.id = ie.review_id join products p on p.id = r.product_id
       left join review_analysis a on a.review_id = r.id
       where ie.workspace_id = $1 and ie.insight_id = $2 order by r.reviewed_at desc`,
      [id],
    ),
    wsQuery<{ decision: string; reason: string | null; decided_at: string; who: string }>(
      ws,
      `select d.decision, d.reason, d.decided_at,
              coalesce((select u.name from "user" u where u.id = d.user_id), d.user_id) as who
       from insight_decisions d where d.workspace_id = $1 and d.insight_id = $2 order by d.decided_at desc`,
      [id],
    ),
  ]);
  return { insight, evidence, decisions };
}

export async function getProduct(ws: string, id: string) {
  if (!isUuid(id)) return null;
  const product = await wsQueryOne<{
    id: string; name: string; image_url: string | null; price: string | null; reviews: number; avg_rating: number | null;
  }>(
    ws,
    `select p.id, p.name, p.image_url, p.price, count(r.id)::int as reviews, round(avg(r.rating)::numeric, 2)::float as avg_rating
     from products p left join reviews r on r.product_id = p.id and r.workspace_id = $1
     where p.workspace_id = $1 and p.id = $2 group by p.id`,
    [id],
  );
  if (!product) return null;
  const [trend, types, topics] = await Promise.all([
    wsQuery<{ month: string; avg_rating: number; reviews: number }>(
      ws,
      `select to_char(date_trunc('month', reviewed_at), 'YYYY-MM') as month,
              round(avg(rating)::numeric, 2)::float as avg_rating, count(*)::int as reviews
       from reviews where workspace_id = $1 and product_id = $2 group by 1 order by 1`,
      [id],
    ),
    wsQuery<{ type: string; reviews: number }>(
      ws,
      `select a.type, count(*)::int as reviews from reviews r join review_analysis a on a.review_id = r.id
       where r.workspace_id = $1 and r.product_id = $2 group by a.type order by 2 desc`,
      [id],
    ),
    listTopics(ws, { productId: id }),
  ]);
  return { product, trend, types, topics };
}

export type QuestionRow = {
  id: string; question: string; created_at: string; product_name: string | null;
  result: { status: "answered" | "not_enough_evidence" | "unverified"; answer: string; citations: string[]; matched: number };
};

export async function listQuestions(ws: string, limit = 20) {
  const questions = await wsQuery<QuestionRow>(
    ws,
    `select q.id, q.question, q.created_at, q.result, p.name as product_name
     from questions q left join products p on p.id = q.product_id
     where q.workspace_id = $1 order by q.created_at desc limit $2`,
    [limit],
  );
  const ids = questions.flatMap((q) => q.result.citations);
  const reviews = ids.length
    ? await wsQuery<ReviewRow>(
        ws,
        `select r.id, r.text, r.rating, r.reviewed_at, r.product_id, p.name as product_name,
                a.type, a.sentiment, a.severity, a.confidence
         from reviews r join products p on p.id = r.product_id
         left join review_analysis a on a.review_id = r.id
         where r.workspace_id = $1 and r.id = any($2::uuid[])`,
        [ids],
      )
    : [];
  const byId = new Map(reviews.map((r) => [r.id, r]));
  return questions.map((q) => ({ ...q, cited: q.result.citations.map((id) => byId.get(id)).filter((r): r is ReviewRow => !!r) }));
}

export async function questionsToday(ws: string) {
  const row = await wsQueryOne<{ n: number }>(
    ws,
    "select count(*)::int as n from questions where workspace_id = $1 and created_at > now() - interval '1 day'",
  );
  return row?.n ?? 0;
}
