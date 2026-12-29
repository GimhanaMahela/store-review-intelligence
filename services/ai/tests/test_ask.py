import json

import numpy as np

from app.ask import answer_question, product_in_question, save_question
from app.llm import Completion

from .conftest import make_workspace
from .helpers import analyze, load_sample, review_rows

TOPICS = ["zip", "small", "leak"]


class TopicEmbedder:
    """Texts about the same topic word share a direction; others point elsewhere."""

    model = "topic-test"

    def embed(self, texts: list[str]) -> np.ndarray:
        out = np.zeros((len(texts), 384), dtype=np.float32)
        for i, t in enumerate(texts):
            out[i, 0] = 0.2
            for j, w in enumerate(TOPICS):
                if w in t.lower():
                    out[i, j + 1] = 1.0
        return out / np.linalg.norm(out, axis=1, keepdims=True)


class ScriptedLLM:
    model = "scripted"

    def __init__(self, *answers: dict) -> None:
        self.answers, self.calls = list(answers), []

    def complete_json(self, system, user, *, name):
        self.calls.append(json.loads(user))
        return Completion(json.dumps(self.answers.pop(0)), 0)


ZIP = [f"The zip broke, review {i}." for i in range(5)]
OTHER = ["Lovely colour.", "Arrived on time."]


def setup(conn, ws, texts=ZIP + OTHER):
    rows = review_rows(texts)
    load_sample(conn, ws, rows)
    analyze(conn, ws, TopicEmbedder(), rows)
    return rows


def good(n=3):
    return {"answer": "Customers say the zip breaks.", "citations": [f"rev_{i + 1}" for i in range(n)],
            "enough_evidence": True}


def test_answer_cites_only_retrieved_reviews(conn, workspace) -> None:
    setup(conn, workspace)
    llm = ScriptedLLM(good())
    out = answer_question(conn, llm, TopicEmbedder(), workspace["workspace_id"], "Why does the zip fail?")
    assert out["status"] == "answered" and len(out["citations"]) == 3
    sent = llm.calls[0]["reviews"]
    assert all("zip" in r["text"] for r in sent)  # only matching reviews are sent
    texts = {r["text"] for r in conn.execute("select text from reviews where id = any(%s)",
                                              (out["citations"],)).fetchall()}
    assert all("zip" in t for t in texts)


def test_fewer_than_three_matches_means_not_enough_evidence_without_llm(conn, workspace) -> None:
    setup(conn, workspace, ZIP[:2] + OTHER)
    llm = ScriptedLLM()
    out = answer_question(conn, llm, TopicEmbedder(), workspace["workspace_id"], "Why does the zip fail?")
    assert out["status"] == "not_enough_evidence" and llm.calls == []


def test_model_saying_not_enough_is_respected(conn, workspace) -> None:
    setup(conn, workspace)
    out = answer_question(conn, ScriptedLLM({"answer": "", "citations": [], "enough_evidence": False}),
                          TopicEmbedder(), workspace["workspace_id"], "Is the zip waterproof?")
    assert out["status"] == "not_enough_evidence"


def test_fake_citations_and_numbers_are_never_shown(conn, workspace) -> None:
    setup(conn, workspace)
    fake = {**good(), "citations": ["rev_1", "rev_2", "rev_3", "rev_99"]}
    numbers = {**good(), "answer": "12 customers say the zip breaks."}
    out = answer_question(conn, ScriptedLLM(fake, numbers), TopicEmbedder(), workspace["workspace_id"], "zip?")
    assert out["status"] == "unverified" and out["answer"] == "" and out["citations"] == []


def test_other_workspaces_reviews_are_never_retrieved(conn, workspace) -> None:
    setup(conn, workspace, OTHER)
    other = make_workspace(conn, "beta")
    setup(conn, other, ZIP)
    llm = ScriptedLLM()
    out = answer_question(conn, llm, TopicEmbedder(), workspace["workspace_id"], "zip?")
    assert out["status"] == "not_enough_evidence" and out["matched"] == 0 and llm.calls == []


def test_saved_citations_are_checked_against_the_workspace(conn, workspace) -> None:
    setup(conn, workspace)
    other = make_workspace(conn, "beta")
    setup(conn, other, ZIP)
    foreign = conn.execute("select id from reviews where workspace_id = %s limit 1",
                           (other["workspace_id"],)).fetchone()["id"]
    qid = save_question(conn, workspace["workspace_id"], None, "zip?", None,
                        {"status": "answered", "answer": "x", "citations": [foreign], "matched": 3})
    row = conn.execute("select result from questions where id = %s", (qid,)).fetchone()
    assert row["result"]["status"] == "unverified" and row["result"]["citations"] == []


def test_product_named_in_question() -> None:
    products = [{"id": 1, "name": "Everyday Cotton T-Shirt"}, {"id": 2, "name": "Trail Hoodie"},
                {"id": 3, "name": "Steel Water Bottle 750 ml"}]
    assert product_in_question(products, "Why do people return the shirt?") == 1
    assert product_in_question(products, "Problems with the hoodie zip") == 2
    assert product_in_question(products, "Is the 750 ml size right?") is None  # digits are not distinctive
    assert product_in_question(products, "Hoodie or shirt?") is None  # two products: no filter


def test_product_names_with_digits_are_allowed_in_answers(conn, workspace) -> None:
    rows = [{**r, "product_name": "Steel Water Bottle 750 ml"}
            for r in review_rows([f"The lid leaks, case {i}." for i in range(4)])]
    load_sample(conn, workspace, rows)
    analyze(conn, workspace, TopicEmbedder(), rows)
    ok = {**good(), "answer": "Customers say the Steel Water Bottle 750 ml lid leaks."}
    out = answer_question(conn, ScriptedLLM(ok), TopicEmbedder(), workspace["workspace_id"], "Does the lid leak?")
    assert out["status"] == "answered"


def test_demo_questions_are_precomputed(conn, fake_embedder) -> None:
    from app.demo import build_demo

    build_demo(conn, embedder=fake_embedder)
    n = conn.execute("select count(*) n from questions q join workspaces w on w.id = q.workspace_id "
                     "where w.is_demo").fetchone()["n"]
    assert n == 4
