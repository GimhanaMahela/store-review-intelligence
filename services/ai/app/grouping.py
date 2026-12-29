"""F5: topic grouping. Similar negative or neutral reviews of one product are
grouped with HDBSCAN on local embeddings. The LLM only names the groups (see
pipeline.name_topics). Groups need 3+ reviews from 3+ different customers;
everything else stays ungrouped."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Any

import numpy as np
from sklearn.cluster import HDBSCAN

from .db import Conn

MIN_REVIEWS = 3
MIN_CUSTOMERS = 3
KEEP_ID_OVERLAP = 0.5  # an old topic keeps its id when most of its reviews are still in the group


@dataclass
class Cluster:
    product_id: Any
    type: str
    review_ids: list[Any]


def _as_array(v: Any) -> np.ndarray:
    return np.asarray(v.to_numpy() if hasattr(v, "to_numpy") else v, dtype=np.float32)


def cluster_vectors(vectors: np.ndarray) -> list[list[int]]:
    """Return clusters as lists of row indexes; noise is dropped."""
    n = len(vectors)
    if n < MIN_REVIEWS:
        return []
    # Short reviews repeat phrasings, which makes many tiny dense groups. Scaling the
    # minimum group size with the input (tuned on the sample set) keeps one topic per
    # problem while still separating clearly different problems.
    min_size = max(MIN_REVIEWS, n // 5)
    labels = HDBSCAN(
        min_cluster_size=min_size, min_samples=min(3, min_size), metric="euclidean",
        allow_single_cluster=True, copy=True,
    ).fit_predict(vectors)
    groups: dict[int, list[int]] = defaultdict(list)
    for i, label in enumerate(labels):
        if label >= 0:
            groups[int(label)].append(i)
    return attach_close_reviews(vectors, list(groups.values()))


# HDBSCAN alone is sensitive to small data changes: one changed review once left 30 of
# 37 "runs small" reviews ungrouped. Reviews it leaves out are added to the most similar
# group when clearly close. 0.75 was chosen on that case (35 of 37 recovered; 0.80 gave 22).
# Safe because grouping runs inside one product and one problem type.
ATTACH_SIMILARITY = 0.75


def attach_close_reviews(vectors: np.ndarray, groups: list[list[int]],
                         threshold: float = ATTACH_SIMILARITY) -> list[list[int]]:
    if not groups:
        return groups
    centroids = np.array([vectors[g].mean(axis=0) for g in groups])
    centroids /= np.linalg.norm(centroids, axis=1, keepdims=True)
    grouped = {i for g in groups for i in g}
    out = [list(g) for g in groups]
    for i in range(len(vectors)):
        if i in grouped:
            continue
        sims = centroids @ vectors[i]
        best = int(sims.argmax())
        if sims[best] >= threshold:
            out[best].append(i)
    return [sorted(g) for g in out]


def find_clusters(rows: list[dict[str, Any]]) -> list[Cluster]:
    """rows: review_id, product_id, type, customer_hash, vector (negative/neutral, non-praise)."""
    by_key: dict[tuple[Any, str], list[dict[str, Any]]] = defaultdict(list)
    for r in rows:
        by_key[(r["product_id"], r["type"])].append(r)
    clusters: list[Cluster] = []
    for (product_id, type_), items in sorted(by_key.items(), key=lambda kv: (str(kv[0][0]), kv[0][1])):
        items.sort(key=lambda r: str(r["review_id"]))  # stable input order, stable output
        vectors = np.array([_as_array(r["vector"]) for r in items])
        for idx in cluster_vectors(vectors):
            members = [items[i] for i in idx]
            if len({m["customer_hash"] for m in members}) >= MIN_CUSTOMERS:
                clusters.append(Cluster(product_id, type_, [m["review_id"] for m in members]))
    return clusters


def match_existing(clusters: list[Cluster], existing: dict[Any, dict[str, Any]]) -> list[tuple[Cluster, Any]]:
    """Pair each new cluster with an existing topic id (or None).

    existing: topic_id -> {"product_id", "review_ids": set}
    """
    pairs: list[tuple[float, int, Any]] = []
    for ci, c in enumerate(clusters):
        new = set(c.review_ids)
        for tid, t in existing.items():
            if t["product_id"] != c.product_id or not t["review_ids"]:
                continue
            kept = len(new & t["review_ids"]) / len(t["review_ids"])
            if kept > KEEP_ID_OVERLAP:
                pairs.append((kept, ci, tid))
    pairs.sort(key=lambda p: (-p[0], p[1], str(p[2])))
    chosen: dict[int, Any] = {}
    used: set[Any] = set()
    for _, ci, tid in pairs:
        if ci not in chosen and tid not in used:
            chosen[ci] = tid
            used.add(tid)
    return [(c, chosen.get(i)) for i, c in enumerate(clusters)]


def regroup_store(conn: Conn, workspace_id: Any, store_id: Any) -> dict[str, int]:
    rows = conn.execute(
        """select r.id as review_id, r.product_id, a.type, r.customer_hash, e.vector
           from reviews r
           join review_analysis a on a.review_id = r.id and a.workspace_id = r.workspace_id
           join review_embeddings e on e.review_id = r.id and e.workspace_id = r.workspace_id
           where r.workspace_id = %s and r.store_id = %s
             and a.sentiment in ('negative', 'neutral') and a.type <> 'praise'""",
        (workspace_id, store_id),
    ).fetchall()
    clusters = find_clusters(rows)

    existing: dict[Any, dict[str, Any]] = {}
    for t in conn.execute(
        """select t.id, t.product_id, coalesce(array_agg(tr.review_id) filter (where tr.review_id is not null),
                                                '{}') as review_ids
           from topics t left join topic_reviews tr on tr.topic_id = t.id and tr.workspace_id = t.workspace_id
           where t.workspace_id = %s and t.store_id = %s and t.status = 'active'
           group by t.id""",
        (workspace_id, store_id),
    ).fetchall():
        existing[t["id"]] = {"product_id": t["product_id"], "review_ids": set(t["review_ids"])}

    kept = created = 0
    matched: set[Any] = set()
    for cluster, topic_id in match_existing(clusters, existing):
        if topic_id is None:
            row = conn.execute(
                """insert into topics (workspace_id, store_id, product_id, name, type)
                   values (%s, %s, %s, '', %s) returning id""",
                (workspace_id, store_id, cluster.product_id, cluster.type),
            ).fetchone()
            assert row
            topic_id = row["id"]
            created += 1
        else:
            matched.add(topic_id)
            kept += 1
            conn.execute("delete from topic_reviews where topic_id = %s and workspace_id = %s",
                         (topic_id, workspace_id))
            # Evidence must stay inside the topic; drop evidence for reviews that left it.
            conn.execute(
                """delete from insight_evidence ie using insights i
                   where ie.insight_id = i.id and i.topic_id = %s and ie.workspace_id = %s
                     and not (ie.review_id = any(%s))""",
                (topic_id, workspace_id, cluster.review_ids),
            )
            conn.execute("update topics set updated_at = now() where id = %s and workspace_id = %s",
                         (topic_id, workspace_id))
        with conn.cursor() as cur:
            cur.executemany(
                "insert into topic_reviews (topic_id, review_id, workspace_id) values (%s, %s, %s)",
                [(topic_id, rid, workspace_id) for rid in cluster.review_ids],
            )
    retired = [tid for tid in existing if tid not in matched]
    if retired:
        conn.execute(
            "update topics set status = 'retired', updated_at = now() where workspace_id = %s and id = any(%s)",
            (workspace_id, retired),
        )
    # Draft insights left without evidence are rewritten in the insights step.
    conn.execute(
        """delete from insights i where i.workspace_id = %s and i.status = 'draft'
           and not exists (select 1 from insight_evidence ie where ie.insight_id = i.id)""",
        (workspace_id,),
    )
    return {"topics_kept": kept, "topics_created": created, "topics_retired": len(retired)}
