import pytest

from app.grouping import Cluster, match_existing, regroup_store

from .helpers import analyze, load_sample, review_rows

# Near-identical wording so the bag-of-words test embedder groups them reliably.
BASE = "This shirt runs small, order a size up. "
SIZING = [BASE + w for w in ("Sad.", "Annoying.", "Meh.", "Ugh.", "Bad.")]


def topics(conn, ws):
    return conn.execute(
        """select t.id, t.name, array_agg(tr.review_id) ids from topics t
           join topic_reviews tr on tr.topic_id = t.id
           where t.workspace_id = %s and t.status = 'active' group by t.id""", (ws["workspace_id"],)).fetchall()


def test_match_keeps_id_when_most_reviews_unchanged() -> None:
    existing = {"old": {"product_id": "p", "review_ids": {1, 2, 3, 4}}}
    pairs = match_existing([Cluster("p", "sizing", [1, 2, 3, 9, 10])], existing)
    assert pairs[0][1] == "old"
    pairs = match_existing([Cluster("p", "sizing", [1, 9, 10])], existing)
    assert pairs[0][1] is None  # only 1 of 4 old reviews left
    pairs = match_existing([Cluster("q", "sizing", [1, 2, 3])], existing)
    assert pairs[0][1] is None  # other product


def test_groups_need_three_different_customers(conn, workspace, fake_embedder) -> None:
    rows = review_rows(SIZING[:4], customers=["a@x.com", "a@x.com", "b@x.com", "b@x.com"])
    load_sample(conn, workspace, rows)
    analyze(conn, workspace, fake_embedder, rows)
    assert topics(conn, workspace) == []


def test_small_groups_are_not_topics(conn, workspace, fake_embedder) -> None:
    rows = review_rows(SIZING[:2])
    load_sample(conn, workspace, rows)
    analyze(conn, workspace, fake_embedder, rows)
    assert topics(conn, workspace) == []


def test_topic_keeps_id_after_new_sync(conn, workspace, fake_embedder) -> None:
    rows = review_rows(SIZING)
    load_sample(conn, workspace, rows)
    analyze(conn, workspace, fake_embedder, rows)
    [before] = topics(conn, workspace)

    more = review_rows([BASE + "Hmm.", BASE + "Oops."], start=100)
    load_sample(conn, workspace, more)
    analyze(conn, workspace, fake_embedder, rows + more)
    [after] = topics(conn, workspace)
    assert after["id"] == before["id"]
    assert set(before["ids"]) < set(after["ids"])

    # Regrouping again with no new data changes nothing.
    regroup_store(conn, workspace["workspace_id"], workspace["store"]["id"])
    assert topics(conn, workspace)[0]["id"] == before["id"]


@pytest.mark.model
def test_runs_small_and_size_up_share_a_topic(conn, workspace) -> None:
    from app.embed import default_embedder

    rows = load_sample(conn, workspace)
    analyze(conn, workspace, default_embedder(), rows)
    by_text = {r["text"]: r for r in conn.execute(
        "select r.text, tr.topic_id from reviews r left join topic_reviews tr on tr.review_id = r.id "
        "where r.workspace_id = %s", (workspace["workspace_id"],)).fetchall()}
    a = by_text["Runs small. I normally wear a medium and it is tight across the chest."]["topic_id"]
    b = by_text["Had to order a size up, the first one was way too snug."]["topic_id"]
    assert a is not None and a == b


def test_close_reviews_left_out_by_hdbscan_are_attached() -> None:
    import numpy as np

    from app.grouping import attach_close_reviews

    v = np.array([[1, 0], [0.99, 0.14], [0.8, 0.6], [0, 1]], dtype=np.float32)
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    # Row 2 is close to the group (similarity 0.8); row 3 is not (similarity 0.07).
    assert attach_close_reviews(v, [[0, 1]]) == [[0, 1, 2]]
    assert attach_close_reviews(v, []) == []


@pytest.mark.model
def test_one_changed_review_does_not_break_a_topic() -> None:
    """Regression: on the real WooCommerce test store, replacing one sizing review
    with a new one left 30 of 37 sizing reviews ungrouped."""
    import json

    from app.demo import DATA
    from app.embed import default_embedder
    from app.grouping import cluster_vectors

    sizing = [r["text"] for r in map(json.loads, DATA.read_text().splitlines())
              if r["product_id"] == "101" and r["label"]["type"] == "sizing"]
    texts = sizing[1:] + ["Just arrived and it runs small, had to swap for a large."]
    for start in (0, 7, 19):  # input order must not matter either
        order = texts[start:] + texts[:start]
        groups = cluster_vectors(default_embedder().embed(order))
        assert max(len(g) for g in groups) >= 33
