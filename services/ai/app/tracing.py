"""Optional Langfuse tracing. Active only when LANGFUSE_PUBLIC_KEY and
LANGFUSE_SECRET_KEY are set; otherwise every call is a no-op.

Review text is sent to Langfuse only as part of the prompt, which is why the
Langfuse project must be treated like the database (same access rules)."""

from __future__ import annotations

import logging
import os
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

log = logging.getLogger(__name__)
_client: Any = None


def _langfuse() -> Any:
    global _client
    if _client is None and os.environ.get("LANGFUSE_PUBLIC_KEY") and os.environ.get("LANGFUSE_SECRET_KEY"):
        try:
            from langfuse import get_client

            _client = get_client()
        except Exception:  # tracing must never break analysis
            log.warning("langfuse unavailable; tracing disabled")
            _client = False
    return _client or None


class _Span:
    def __init__(self, gen: Any) -> None:
        self.gen = gen

    def end(self, output: str, tokens: int) -> None:
        if self.gen is not None:
            try:
                self.gen.update(output=output, usage_details={"total": tokens})
            except Exception:
                pass


@contextmanager
def trace_generation(name: str, model: str, messages: list[dict[str, str]]) -> Iterator[_Span]:
    lf = _langfuse()
    if lf is None:
        yield _Span(None)
        return
    with lf.start_as_current_observation(as_type="generation", name=name, model=model, input=messages) as gen:
        yield _Span(gen)


def flush() -> None:
    lf = _langfuse()
    if lf is not None:
        try:
            lf.flush()
        except Exception:
            pass
