"""Background jobs kept in the Postgres jobs table (no extra service).

run_ready_jobs() claims ready jobs one at a time and works until the time
budget is used. Jobs that run out of time go back to the queue; jobs that hit
the daily AI limit are paused until the limit resets."""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from contextlib import AbstractContextManager, nullcontext
from datetime import UTC, datetime, timedelta
from typing import Any

from .config import get_settings
from .connectors.base import ConnectorError
from .db import Conn, connect
from .embed import Embedder
from .llm import LLM, BudgetExceeded, DailyBudget, GroqLLM, LLMError
from .pipeline import Deps, run_analysis
from .sync import ConnectorFactory, default_connector, run_sync

log = logging.getLogger(__name__)
MAX_ATTEMPTS = 3


def claim_job(conn: Conn, job_id: str | None = None) -> dict[str, Any] | None:
    row = conn.execute(
        """update jobs set status = 'running', attempts = attempts + 1, error = null,
                           locked_until = now() + interval '6 minutes', updated_at = now()
           where id = (
             select id from jobs
             where status in ('queued', 'running', 'paused') and run_after <= now()
               and (locked_until is null or locked_until < now())
               and (%s::uuid is null or id = %s::uuid)
             order by created_at limit 1 for update skip locked)
           returning *""",
        (job_id, job_id),
    ).fetchone()
    conn.commit()
    return row


def _finish(conn: Conn, job: dict[str, Any], status: str, *, error: str | None = None,
            run_after: datetime | None = None, reset_attempts: bool = False) -> None:
    conn.execute(
        """update jobs set status = %s, error = %s, run_after = coalesce(%s, run_after), locked_until = null,
                           attempts = case when %s then 0 else attempts end, updated_at = now()
           where id = %s and workspace_id = %s""",
        (status, error, run_after, reset_attempts, job["id"], job["workspace_id"]),
    )
    conn.commit()


def enqueue(conn: Conn, workspace_id: Any, store_id: Any, type_: str) -> None:
    conn.execute(
        "insert into jobs (workspace_id, store_id, type) values (%s, %s, %s) on conflict do nothing",
        (workspace_id, store_id, type_),
    )


def run_job(conn: Conn, job: dict[str, Any], deadline: float, *,
            llm: LLM | None = None, embedder: Embedder | None = None,
            factory: ConnectorFactory = default_connector, checkpointer: Any = None) -> str:
    try:
        if job["type"] == "sync":
            result = run_sync(conn, job, deadline, factory)
            if result == "done":
                enqueue(conn, job["workspace_id"], job["store_id"], "analyze")
        else:
            from .embed import default_embedder

            deps = Deps(conn=conn, llm=llm or GroqLLM(DailyBudget(conn)),
                        embedder=embedder or default_embedder(), deadline=deadline,
                        batch_size=get_settings().batch_size)
            result = run_analysis(deps, job, checkpointer)
    except BudgetExceeded as e:
        conn.rollback()
        when = e.resume_at.astimezone(UTC).strftime("%Y-%m-%d %H:%M UTC")
        _finish(conn, job, "paused", error=f"{e}. Continues at {when}.", run_after=e.resume_at,
                reset_attempts=True)
        return "paused"
    except (ConnectorError, LLMError) as e:  # messages written by us, safe to show
        conn.rollback()
        _retry_or_fail(conn, job, str(e))
        return "error"
    except Exception as e:  # never put exception text (may hold data) in the job row
        conn.rollback()
        log.exception("job %s failed: %s", job["id"], type(e).__name__)
        _retry_or_fail(conn, job, "Internal error while processing. It will be retried.")
        return "error"
    if result == "done":
        _finish(conn, job, "done", reset_attempts=True)
    else:
        _finish(conn, job, "queued", reset_attempts=True)
    return result


def _retry_or_fail(conn: Conn, job: dict[str, Any], message: str) -> None:
    if job["attempts"] >= MAX_ATTEMPTS:
        _finish(conn, job, "failed", error=message)
    else:
        _finish(conn, job, "queued", error=message,
                run_after=datetime.now(UTC) + timedelta(minutes=2 * job["attempts"]))


def _checkpointer() -> AbstractContextManager[Any]:
    try:
        from langgraph.checkpoint.postgres import PostgresSaver
    except ImportError:  # pragma: no cover
        return nullcontext(None)
    return PostgresSaver.from_conn_string(get_settings().database_url)


def run_ready_jobs(job_id: str | None = None, budget_seconds: int | None = None,
                   connect_fn: Callable[[], AbstractContextManager[Conn]] = connect,
                   **kwargs: Any) -> list[dict[str, str]]:
    deadline = time.monotonic() + (budget_seconds or get_settings().run_budget_seconds)
    results: list[dict[str, str]] = []
    with connect_fn() as conn, (_checkpointer() if "checkpointer" not in kwargs else nullcontext(None)) as cp:
        if cp is not None:
            cp.setup()
            kwargs["checkpointer"] = cp
        while time.monotonic() < deadline:
            job = claim_job(conn, job_id)
            if job is None:
                break
            results.append({"job_id": str(job["id"]), "result": run_job(conn, job, deadline, **kwargs)})
            if job_id:
                break
    return results


def enqueue_daily_syncs() -> int:
    with connect() as conn:
        cur = conn.execute(
            """insert into jobs (workspace_id, store_id, type)
               select workspace_id, id, 'sync' from stores where platform = 'woocommerce'
               on conflict do nothing"""
        )
        return cur.rowcount
