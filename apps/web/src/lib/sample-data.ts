import "server-only";
import { pool } from "./db";

/** F14: the id a copied row gets. Same inputs, same id, so links between copied rows stay intact. */
const newId = (column: string) => `md5($2::uuid::text || ${column}::text)::uuid`;

/**
 * Copy the demo workspace ($1) into the owner's workspace ($2), parents first.
 * Insights become drafts, so the owner can try approving them.
 */
export const COPY_STEPS: string[] = [
  `insert into stores (id, workspace_id, platform, url, last_synced_at)
   select ${newId("id")}, $2::uuid, platform, url, now() from stores where workspace_id = $1 and platform = 'demo'`,
  `insert into products (id, workspace_id, store_id, external_id, name, image_url, price)
   select ${newId("id")}, $2::uuid, ${newId("store_id")}, external_id, name, image_url, price
   from products where workspace_id = $1`,
  `insert into reviews (id, workspace_id, store_id, product_id, external_id, text, rating, customer_hash, reviewed_at)
   select ${newId("id")}, $2::uuid, ${newId("store_id")}, ${newId("product_id")}, external_id, text, rating, customer_hash, reviewed_at
   from reviews where workspace_id = $1`,
  `insert into review_analysis (review_id, workspace_id, type, sentiment, severity, confidence, model, prompt_version, analyzed_at)
   select ${newId("review_id")}, $2::uuid, type, sentiment, severity, confidence, model, prompt_version, analyzed_at
   from review_analysis where workspace_id = $1`,
  `insert into review_embeddings (review_id, workspace_id, vector, model)
   select ${newId("review_id")}, $2::uuid, vector, model from review_embeddings where workspace_id = $1`,
  `insert into topics (id, workspace_id, store_id, product_id, name, type, score, score_parts, status)
   select ${newId("id")}, $2::uuid, ${newId("store_id")}, ${newId("product_id")}, name, type, score, score_parts, status
   from topics where workspace_id = $1`,
  `insert into topic_reviews (topic_id, review_id, workspace_id)
   select ${newId("topic_id")}, ${newId("review_id")}, $2::uuid from topic_reviews where workspace_id = $1`,
  `insert into insights (id, workspace_id, topic_id, problem, action, original_ai_text)
   select ${newId("id")}, $2::uuid, ${newId("topic_id")}, problem, action, original_ai_text
   from insights where workspace_id = $1`,
  `insert into insight_evidence (insight_id, review_id, workspace_id)
   select ${newId("insight_id")}, ${newId("review_id")}, $2::uuid from insight_evidence where workspace_id = $1`,
  `insert into questions (id, workspace_id, question, product_id, result, created_at)
   select ${newId("id")}, $2::uuid, question, ${newId("product_id")},
          jsonb_set(result, '{citations}', (
            select coalesce(jsonb_agg(${newId("c.id")} order by c.n), '[]'::jsonb)
            from jsonb_array_elements_text(result->'citations') with ordinality as c(id, n))),
          created_at
   from questions where workspace_id = $1`,
  `insert into question_citations (question_id, review_id, workspace_id)
   select ${newId("question_id")}, ${newId("review_id")}, $2::uuid from question_citations where workspace_id = $1`,
];

export type LoadResult = "loaded" | "not_empty" | "unavailable";

/** Fill an empty workspace with the demo's precomputed results. Makes no LLM requests. */
export async function loadSampleData(demoWorkspaceId: string, workspaceId: string): Promise<LoadResult> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    // The lock makes a double click wait here, then find the store already there.
    await client.query("select id from workspaces where id = $1 for update", [workspaceId]);
    const existing = await client.query("select 1 from stores where workspace_id = $1 limit 1", [workspaceId]);
    if (existing.rowCount) {
      await client.query("rollback");
      return "not_empty";
    }
    // Copied questions outlive their store if it was deleted another way; clear them so ids cannot clash.
    await client.query("delete from questions where workspace_id = $1 and user_id is null", [workspaceId]);
    for (const [i, sql] of COPY_STEPS.entries()) {
      const res = await client.query(sql, [demoWorkspaceId, workspaceId]);
      if (i === 0 && !res.rowCount) {
        await client.query("rollback");
        return "unavailable";
      }
    }
    await client.query("commit");
    return "loaded";
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

/** Delete the sample store with its results, and every question about it. False if there is none. */
export async function removeSampleData(workspaceId: string): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    // Questions belong to the workspace, not the store, so they do not cascade.
    // Copied questions have no user; the owner's own are matched by their citations.
    await client.query(
      `delete from questions q where q.workspace_id = $1
         and exists (select 1 from stores s where s.workspace_id = $1 and s.platform = 'demo')
         and (q.user_id is null or exists (
           select 1 from question_citations c
           join reviews r on r.id = c.review_id and r.workspace_id = $1
           join stores s on s.id = r.store_id and s.workspace_id = $1
           where c.question_id = q.id and c.workspace_id = $1 and s.platform = 'demo'))`,
      [workspaceId],
    );
    const res = await client.query("delete from stores where workspace_id = $1 and platform = 'demo'", [workspaceId]);
    await client.query("commit");
    return (res.rowCount ?? 0) > 0;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
