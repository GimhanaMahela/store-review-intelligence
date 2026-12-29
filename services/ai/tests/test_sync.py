import time
from datetime import UTC, datetime, timedelta

import pytest

from app.connectors.base import ConnectorError, Review
from app.jobs import claim_job, run_job


class FakeStore:
    """250 reviews over 3 pages; can fail once on a chosen page."""

    def __init__(self, total: int = 250, fail_on: int | None = None) -> None:
        self.total, self.fail_on, self.pages = total, fail_on, []

    def test_connection(self) -> bool:
        return True

    def fetch_reviews(self, page: int) -> list[dict]:
        self.pages.append(page)
        if page == self.fail_on:
            self.fail_on = None
            raise ConnectorError("Could not reach the store. Check the URL.")
        start = (page - 1) * 100
        return [{"id": i, "product_id": i % 3, "text": f"Review number {i}",
                 "email": f"c{i}@example.com"} for i in range(start, min(start + 100, self.total))]

    def normalize(self, raw: dict) -> Review:
        return Review(str(raw["id"]), str(raw["product_id"]), f"Product {raw['product_id']}", raw["text"], 4,
                      raw["email"], datetime(2026, 12, 1, tzinfo=UTC) - timedelta(hours=raw["id"]))


def add_job(conn, ws) -> dict:
    job_id = conn.execute("insert into jobs (workspace_id, store_id, type) values (%s, %s, 'sync') returning id",
                          (ws["workspace_id"], ws["store"]["id"])).fetchone()["id"]
    conn.commit()
    return claim_job(conn, str(job_id))


def count(conn, sql, *args) -> int:
    return conn.execute(sql, args).fetchone()["n"]


def test_same_sync_twice_creates_no_duplicates(conn, workspace) -> None:
    for _ in range(2):
        job = add_job(conn, workspace)
        assert run_job(conn, job, time.monotonic() + 60, factory=lambda s: FakeStore()) == "done"
    assert count(conn, "select count(*) n from reviews") == 250
    assert count(conn, "select count(*) n from products") == 3
    # Sync finishing queues an analysis job, once.
    assert count(conn, "select count(*) n from jobs where type = 'analyze'") == 1


def test_interrupted_import_continues_from_last_saved_page(conn, workspace) -> None:
    store = FakeStore(fail_on=2)
    job = add_job(conn, workspace)
    assert run_job(conn, job, time.monotonic() + 60, factory=lambda s: store) == "error"
    row = conn.execute("select * from jobs where id = %s", (job["id"],)).fetchone()
    assert row["status"] == "queued" and row["progress"]["page"] == 1
    assert count(conn, "select count(*) n from reviews") == 100

    conn.execute("update jobs set run_after = now() where id = %s", (job["id"],))
    conn.commit()
    job = claim_job(conn, str(job["id"]))
    assert run_job(conn, job, time.monotonic() + 60, factory=lambda s: store) == "done"
    assert store.pages == [1, 2, 2, 3]  # page 1 was not fetched again
    assert count(conn, "select count(*) n from reviews") == 250


def test_reviewer_email_and_name_are_not_stored(conn, workspace) -> None:
    job = add_job(conn, workspace)
    run_job(conn, job, time.monotonic() + 60, factory=lambda s: FakeStore(total=5))
    rows = conn.execute("select * from reviews").fetchall()
    assert rows and all("@" not in str(v) for r in rows for v in r.values())


@pytest.mark.parametrize("budget", [0])
def test_time_budget_yields_and_requeues(conn, workspace, budget) -> None:
    job = add_job(conn, workspace)
    assert run_job(conn, job, time.monotonic() + budget, factory=lambda s: FakeStore()) == "yield"
    assert conn.execute("select status from jobs where id = %s", (job["id"],)).fetchone()["status"] == "queued"
