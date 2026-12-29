"""The LLM sits behind one small interface, so the provider can be replaced
if free limits change. The model that reads reviews is never given tools."""

from __future__ import annotations

import time
from collections import deque
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Protocol

import httpx

from .config import Settings, get_settings
from .db import Conn
from .tracing import trace_generation


class BudgetExceeded(Exception):
    def __init__(self, resume_at: datetime, reason: str) -> None:
        super().__init__(reason)
        self.resume_at = resume_at


class LLMError(Exception):
    pass


@dataclass
class Completion:
    text: str
    tokens: int


class LLM(Protocol):
    model: str

    def complete_json(self, system: str, user: str, *, name: str) -> Completion: ...


def next_utc_midnight(now: datetime | None = None) -> datetime:
    now = now or datetime.now(UTC)
    return (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)


class DailyBudget:
    """Shared daily request and token budget, stored in Postgres (llm_usage)."""

    def __init__(self, conn: Conn, settings: Settings | None = None) -> None:
        self.conn = conn
        self.s = settings or get_settings()

    def check(self, estimated_tokens: int) -> None:
        row = self.conn.execute(
            "select requests, tokens from llm_usage where day = (now() at time zone 'utc')::date"
        ).fetchone()
        requests, tokens = (row["requests"], row["tokens"]) if row else (0, 0)
        if requests + 1 > self.s.daily_request_limit or tokens + estimated_tokens > self.s.daily_token_limit:
            raise BudgetExceeded(next_utc_midnight(), "Daily AI limit reached")

    def record(self, tokens: int) -> None:
        self.conn.execute(
            """insert into llm_usage (day, requests, tokens)
               values ((now() at time zone 'utc')::date, 1, %s)
               on conflict (day) do update set requests = llm_usage.requests + 1,
                                               tokens = llm_usage.tokens + excluded.tokens""",
            (tokens,),
        )
        self.conn.commit()


class GroqLLM:
    """Groq's OpenAI-compatible chat API with JSON output. No tools are ever sent."""

    URL = "https://api.groq.com/openai/v1/chat/completions"

    def __init__(self, budget: DailyBudget, settings: Settings | None = None,
                 client: httpx.Client | None = None) -> None:
        self.s = settings or get_settings()
        self.model = self.s.groq_model
        self.budget = budget
        self.client = client or httpx.Client(timeout=90.0)
        self._minute: deque[tuple[float, int]] = deque()

    def _pace(self, estimate: int) -> None:
        while True:
            now = time.monotonic()
            while self._minute and now - self._minute[0][0] > 60:
                self._minute.popleft()
            used = sum(t for _, t in self._minute)
            if not self._minute or used + estimate <= self.s.minute_token_limit:
                return
            time.sleep(max(0.5, 60 - (now - self._minute[0][0])))

    def complete_json(self, system: str, user: str, *, name: str) -> Completion:
        if not self.s.groq_api_key:
            raise LLMError("GROQ_API_KEY is not set")
        estimate = (len(system) + len(user)) // 3 + 1200
        self.budget.check(estimate)
        self._pace(estimate)
        messages = [{"role": "system", "content": system}, {"role": "user", "content": user}]
        body = {
            "model": self.model,
            "messages": messages,
            "response_format": {"type": "json_object"},
            "temperature": 0,
        }
        with trace_generation(name, self.model, messages) as span:
            resp = self.client.post(self.URL, json=body,
                                    headers={"Authorization": f"Bearer {self.s.groq_api_key}"})
            if resp.status_code == 429:
                wait = float(resp.headers.get("retry-after", "60"))
                raise BudgetExceeded(datetime.now(UTC) + timedelta(seconds=wait + 1), "Provider rate limit")
            if resp.status_code >= 400:
                raise LLMError(f"LLM request failed with HTTP {resp.status_code}")
            data = resp.json()
            tokens = int(data.get("usage", {}).get("total_tokens", estimate))
            text = data["choices"][0]["message"]["content"] or ""
            span.end(text, tokens)
        self._minute.append((time.monotonic(), tokens))
        self.budget.record(tokens)
        return Completion(text=text, tokens=tokens)
