import time
from datetime import UTC, datetime

import pytest

from app.config import Settings
from app.jobs import claim_job, run_job
from app.llm import BudgetExceeded, DailyBudget, next_utc_midnight


def test_budget_blocks_after_daily_limit(conn) -> None:
    b = DailyBudget(conn, Settings(daily_request_limit=2, daily_token_limit=10_000))
    for _ in range(2):
        b.check(100)
        b.record(100)
    with pytest.raises(BudgetExceeded) as e:
        b.check(100)
    assert e.value.resume_at == next_utc_midnight()


def test_token_limit_also_blocks(conn) -> None:
    b = DailyBudget(conn, Settings(daily_request_limit=100, daily_token_limit=1000))
    b.record(900)
    with pytest.raises(BudgetExceeded):
        b.check(200)


class OutOfBudget:
    model = "none"

    def complete_json(self, *a, **k):
        raise BudgetExceeded(next_utc_midnight(), "Daily AI limit reached")


def test_reaching_limit_pauses_job_and_says_when(conn, workspace, fake_embedder) -> None:
    ws, store = workspace["workspace_id"], workspace["store"]["id"]
    pid = conn.execute("insert into products (workspace_id, store_id, external_id, name) values (%s,%s,'1','P') "
                       "returning id", (ws, store)).fetchone()["id"]
    conn.execute("insert into reviews (workspace_id, store_id, product_id, external_id, text, rating, customer_hash,"
                 " reviewed_at) values (%s,%s,%s,'1','Too small',2,'h',now())", (ws, store, pid))
    conn.execute("insert into jobs (workspace_id, store_id, type) values (%s, %s, 'analyze')", (ws, store))
    conn.commit()
    job = claim_job(conn)
    assert run_job(conn, job, time.monotonic() + 30, llm=OutOfBudget(), embedder=fake_embedder) == "paused"
    row = conn.execute("select * from jobs where id = %s", (job["id"],)).fetchone()
    assert row["status"] == "paused"
    assert row["run_after"] == next_utc_midnight(datetime.now(UTC))
    assert "Continues at" in row["error"]
    assert claim_job(conn) is None  # not picked up again before the reset
