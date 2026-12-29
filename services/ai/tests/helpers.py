from __future__ import annotations

import time
from datetime import UTC, datetime, timedelta

from app.demo import JsonlConnector, SampleDataLLM, load_rows
from app.pipeline import Deps, run_analysis
from app.sync import save_page


def load_sample(conn, ws: dict, rows: list[dict] | None = None) -> list[dict]:
    rows = rows if rows is not None else load_rows()
    save_page(conn, ws["store"], JsonlConnector(rows), rows)
    conn.commit()
    return rows


def analyze(conn, ws: dict, embedder, rows: list[dict] | None = None, llm=None, deadline: float = 600,
            checkpointer=None, job=None) -> tuple[str, dict]:
    rows = rows if rows is not None else load_rows()
    if job is None:
        job = conn.execute(
            "insert into jobs (workspace_id, store_id, type, status) values (%s, %s, 'analyze', 'running') "
            "returning *", (ws["workspace_id"], ws["store"]["id"])).fetchone()
        conn.commit()
    llm = llm or SampleDataLLM({r["text"]: r["label"] for r in rows})
    deps = Deps(conn=conn, llm=llm, embedder=embedder, deadline=time.monotonic() + deadline)
    result = run_analysis(deps, job, checkpointer)
    if result == "done":
        conn.execute("update jobs set status = 'done' where id = %s", (job["id"],))
        conn.commit()
    return result, job


def review_rows(texts: list[str], product: str = "1", customers: list[str] | None = None,
                type_: str = "sizing", start: int = 0) -> list[dict]:
    end = datetime(2026, 12, 1, tzinfo=UTC)
    return [{
        "external_id": str(start + i), "product_id": product, "product_name": f"Product {product}", "text": t,
        "rating": 2, "reviewer_email": (customers[i] if customers else f"c{start + i}@example.com"),
        "reviewed_at": (end - timedelta(days=i)).isoformat(),
        "label": {"type": type_, "sentiment": "negative", "severity": 2},
    } for i, t in enumerate(texts)]
