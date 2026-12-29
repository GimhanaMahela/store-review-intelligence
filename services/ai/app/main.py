"""FastAPI entry point. Only the web app and the daily cron call this service,
using the INTERNAL_TOKEN bearer token."""

from __future__ import annotations

import hmac
import logging

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .ask import DAILY_QUESTION_LIMIT, answer_question, questions_today, save_question
from .config import get_settings
from .connectors.base import ConnectorError
from .connectors.woocommerce import WooCommerceConnector
from .db import connect
from .embed import default_embedder
from .jobs import enqueue_daily_syncs, run_ready_jobs
from .llm import BudgetExceeded, DailyBudget, GroqLLM, LLMError
from .security import UnsafeUrlError, check_store_url
from .tracing import flush

logging.basicConfig(level=logging.INFO)
app = FastAPI(title="Store Review Intelligence AI service", docs_url=None, redoc_url=None)


def require_token(authorization: str = Header(default="")) -> None:
    expected = get_settings().internal_token
    if not expected or not hmac.compare_digest(authorization, f"Bearer {expected}"):
        raise HTTPException(status_code=401, detail="unauthorized")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/jobs/run", dependencies=[Depends(require_token)])
def jobs_run(job_id: str | None = None, budget_seconds: int | None = None) -> dict:
    budget = min(budget_seconds or get_settings().run_budget_seconds, get_settings().run_budget_seconds)
    try:
        return {"ran": run_ready_jobs(job_id=job_id, budget_seconds=budget)}
    finally:
        flush()


class TestConnection(BaseModel):
    url: str
    key: str
    secret: str


@app.post("/stores/test", dependencies=[Depends(require_token)])
def stores_test(body: TestConnection) -> dict:
    """Optional helper: the web app tests connections itself, this mirrors it for tooling."""
    try:
        url = check_store_url(body.url)
        WooCommerceConnector(url, body.key, body.secret).test_connection()
    except (UnsafeUrlError, ConnectorError) as e:
        return {"ok": False, "error": str(e)}
    return {"ok": True, "url": url}


class AskBody(BaseModel):
    workspace_id: str
    user_id: str | None = None
    question: str = Field(min_length=3, max_length=300)
    product_id: str | None = None


@app.post("/ask", dependencies=[Depends(require_token)])
def ask(body: AskBody) -> dict:
    """F12. The web app checks the session; this service trusts the workspace id it is given."""
    with connect() as conn:
        if questions_today(conn, body.workspace_id) >= DAILY_QUESTION_LIMIT:
            return {"error": f"You can ask {DAILY_QUESTION_LIMIT} questions a day. Try again tomorrow."}
        try:
            result = answer_question(conn, GroqLLM(DailyBudget(conn)), default_embedder(), body.workspace_id,
                                     body.question.strip(), body.product_id)
        except BudgetExceeded:
            return {"error": "The daily AI limit is reached. Try again tomorrow."}
        except LLMError as e:
            return {"error": str(e)}
        finally:
            flush()
        qid = save_question(conn, body.workspace_id, body.user_id, body.question.strip(), body.product_id, result)
        return {"id": str(qid), "status": result["status"]}


@app.get("/cron/daily", dependencies=[Depends(require_token)])
def cron_daily() -> dict:
    queued = enqueue_daily_syncs()
    try:
        return {"queued": queued, "ran": run_ready_jobs()}
    finally:
        flush()
