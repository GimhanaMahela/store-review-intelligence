"""Database access. Every query in this service must filter by workspace_id."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
from pgvector.psycopg import register_vector
from psycopg.rows import DictRow, dict_row

from .config import get_settings

Conn = psycopg.Connection[DictRow]


@contextmanager
def connect(url: str | None = None) -> Iterator[Conn]:
    conn = psycopg.connect(url or get_settings().database_url, row_factory=dict_row, autocommit=False)
    try:
        try:
            register_vector(conn)
        except psycopg.ProgrammingError:
            pass  # vector extension not installed yet (before migrations)
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()
