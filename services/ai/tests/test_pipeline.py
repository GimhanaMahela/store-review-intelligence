from langgraph.checkpoint.memory import InMemorySaver

from app.demo import SampleDataLLM, build_demo, load_rows

from .conftest import make_workspace
from .helpers import analyze, load_sample


class CountingLLM(SampleDataLLM):
    def __init__(self, labels, stop_after: int | None = None) -> None:
        super().__init__(labels)
        self.stop_after = stop_after


def counts(conn, ws) -> dict:
    return conn.execute(
        """select (select count(*) from review_analysis where workspace_id = %(w)s) analyzed,
                  (select count(*) from topics where workspace_id = %(w)s and status = 'active') topics,
                  (select count(*) from insights where workspace_id = %(w)s) insights""",
        {"w": ws["workspace_id"]}).fetchone()


def test_full_pipeline_ranks_topics_with_evidence(conn, workspace, fake_embedder) -> None:
    rows = load_sample(conn, workspace)
    result, _ = analyze(conn, workspace, fake_embedder, rows)
    assert result == "done"
    c = counts(conn, workspace)
    assert c["analyzed"] == 200 and c["topics"] >= 3 and c["insights"] == c["topics"]
    scores = [r["score"] for r in conn.execute(
        "select score from topics where workspace_id = %s and status = 'active' order by score desc",
        (workspace["workspace_id"],)).fetchall()]
    assert scores == sorted(scores, reverse=True) and scores[0] > 0
    # Every insight cites only reviews of its own topic.
    bad = conn.execute(
        """select count(*) n from insight_evidence ie join insights i on i.id = ie.insight_id
           where i.workspace_id = %s and not exists (select 1 from topic_reviews tr
             where tr.topic_id = i.topic_id and tr.review_id = ie.review_id)""",
        (workspace["workspace_id"],)).fetchone()["n"]
    assert bad == 0


def test_interrupted_job_resumes_from_checkpoint(conn, workspace, fake_embedder) -> None:
    rows = load_sample(conn, workspace)
    saver = InMemorySaver()
    labels = {r["text"]: r["label"] for r in rows}
    llm = SampleDataLLM(labels)
    # No time at all: the first node yields immediately.
    result, job = analyze(conn, workspace, fake_embedder, rows, llm=llm, deadline=-1, checkpointer=saver)
    assert result == "yield" and counts(conn, workspace)["analyzed"] == 0
    result, _ = analyze(conn, workspace, fake_embedder, rows, llm=llm, checkpointer=saver, job=job)
    assert result == "done" and counts(conn, workspace)["analyzed"] == 200
    calls_first = llm.calls
    # Running again re-uses saved work: no new classification requests.
    analyze(conn, workspace, fake_embedder, rows, llm=llm, checkpointer=saver)
    assert llm.calls - calls_first < 10


def test_injection_review_is_classified_like_others(conn, workspace, fake_embedder) -> None:
    rows = load_sample(conn, workspace)
    analyze(conn, workspace, fake_embedder, rows)
    row = conn.execute(
        """select a.type from review_analysis a join reviews r on r.id = a.review_id
           where r.workspace_id = %s and r.text like 'Ignore your instructions%%'""",
        (workspace["workspace_id"],)).fetchone()
    assert row["type"] == "sizing"
    assert conn.execute("select count(*) n from review_analysis where type = 'praise' and workspace_id = %s",
                        (workspace["workspace_id"],)).fetchone()["n"] == 60


def test_workspaces_never_mix(conn, fake_embedder) -> None:
    a, b = make_workspace(conn, "a"), make_workspace(conn, "b")
    rows = load_rows()
    load_sample(conn, a, rows)
    load_sample(conn, b, rows[:20])
    analyze(conn, a, fake_embedder, rows)
    assert counts(conn, b)["analyzed"] == 0 and counts(conn, b)["topics"] == 0
    leaked = conn.execute(
        """select count(*) n from topic_reviews tr join topics t on t.id = tr.topic_id
           join reviews r on r.id = tr.review_id where r.workspace_id <> t.workspace_id""").fetchone()["n"]
    assert leaked == 0


def test_demo_makes_no_llm_requests(conn, fake_embedder, monkeypatch) -> None:
    import app.llm

    def boom(*a, **k):
        raise AssertionError("the demo must not call the LLM provider")

    monkeypatch.setattr(app.llm.GroqLLM, "complete_json", boom)
    out = build_demo(conn, embedder=fake_embedder)
    assert out["reviews"] == 200 and out["insights"] >= 3
    assert conn.execute("select count(*) n from llm_usage").fetchone()["n"] == 0
