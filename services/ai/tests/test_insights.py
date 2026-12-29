import json
import uuid

import pytest

from app.insights import EvidenceError, InsightOut, save_insight, write_insight
from app.llm import Completion

from .conftest import make_workspace
from .helpers import analyze, load_sample, review_rows

ROWS = review_rows(["Runs small, tight on the chest.", "Runs small. Go up a size.", "This shirt runs small.",
                    "Really runs small on me."])


class InsightLLM:
    model = "scripted"

    def __init__(self, *answers: dict) -> None:
        self.answers = list(answers)

    def complete_json(self, system, user, *, name):
        return Completion(json.dumps(self.answers.pop(0)), 0)


def setup_topic(conn, ws, fake_embedder) -> dict:
    load_sample(conn, ws, ROWS)
    analyze(conn, ws, fake_embedder, ROWS)
    conn.execute("delete from insights where workspace_id = %s", (ws["workspace_id"],))
    conn.commit()
    return conn.execute(
        """select t.*, p.name as product_name from topics t join products p on p.id = t.product_id
           where t.workspace_id = %s""", (ws["workspace_id"],)).fetchone()


GOOD = {"problem": "Customers report that the shirt runs small.", "action": "Update the size guide.",
        "evidence_ids": ["rev_1", "rev_2", "rev_3"]}


def blocks(conn, ws) -> list:
    return conn.execute("select * from insight_blocks where workspace_id = %s", (ws["workspace_id"],)).fetchall()


def test_valid_insight_is_saved_as_draft_with_evidence(conn, workspace, fake_embedder) -> None:
    topic = setup_topic(conn, workspace, fake_embedder)
    iid = write_insight(conn, InsightLLM(GOOD), topic)
    row = conn.execute("select * from insights where id = %s", (iid,)).fetchone()
    assert row["status"] == "draft" and row["original_ai_text"]["problem"] == GOOD["problem"]
    n = conn.execute("select count(*) n from insight_evidence where insight_id = %s", (iid,)).fetchone()["n"]
    assert n == 3


def test_fake_review_id_is_blocked_and_logged(conn, workspace, fake_embedder) -> None:
    topic = setup_topic(conn, workspace, fake_embedder)
    fake = {**GOOD, "evidence_ids": ["rev_1", "rev_999"]}
    assert write_insight(conn, InsightLLM(fake, fake), topic) is None
    assert conn.execute("select count(*) n from insights where topic_id = %s", (topic["id"],)).fetchone()["n"] == 0
    logged = blocks(conn, workspace)
    assert len(logged) == 2 and logged[0]["bad_ids"] == ["rev_999"]


def test_foreign_review_id_is_blocked(conn, workspace, fake_embedder) -> None:
    topic = setup_topic(conn, workspace, fake_embedder)
    other = make_workspace(conn, "beta")
    load_sample(conn, other, ROWS)
    foreign = conn.execute("select id from reviews where workspace_id = %s limit 1",
                           (other["workspace_id"],)).fetchone()["id"]
    own = conn.execute("select review_id from topic_reviews where topic_id = %s limit 1",
                       (topic["id"],)).fetchone()["review_id"]
    with pytest.raises(EvidenceError):
        save_insight(conn, workspace["workspace_id"], workspace["store"]["id"], topic["id"],
                     InsightOut(**GOOD), [own, foreign], "m")
    with pytest.raises(EvidenceError):
        save_insight(conn, workspace["workspace_id"], workspace["store"]["id"], topic["id"],
                     InsightOut(**GOOD), [uuid.uuid4()], "m")
    assert len(blocks(conn, workspace)) == 2


def test_numbers_written_by_llm_are_blocked(conn, workspace, fake_embedder) -> None:
    topic = setup_topic(conn, workspace, fake_embedder)
    numeric = {**GOOD, "problem": "Customers report 12 times that the shirt runs small."}
    assert write_insight(conn, InsightLLM(numeric, GOOD), topic) is not None
    assert blocks(conn, workspace)[0]["reason"] == "insight text contains numbers"
