"""Connector interface. Each platform implements the same three functions,
so a new platform (for example Judge.me) needs no change to the AI code."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any, Protocol


@dataclass(frozen=True)
class Review:
    external_id: str
    product_external_id: str
    product_name: str
    text: str
    rating: int
    reviewer_email: str | None  # hashed before storage, never saved
    reviewed_at: datetime


class ConnectorError(Exception):
    """A connection problem that is safe to show to the store owner."""


class ReviewConnector(Protocol):
    def test_connection(self) -> bool: ...

    def fetch_reviews(self, page: int) -> list[dict[str, Any]]: ...

    def normalize(self, raw: dict[str, Any]) -> Review: ...
