"""Apply SQL files in db/migrations in order. Usage: python -m app.migrate"""

from __future__ import annotations

import sys
from pathlib import Path

import psycopg

from .config import get_settings

MIGRATIONS = Path(__file__).resolve().parents[3] / "db" / "migrations"


def migrate(url: str | None = None) -> list[str]:
    applied: list[str] = []
    with psycopg.connect(url or get_settings().database_url, autocommit=True) as conn:
        conn.execute(
            "create table if not exists schema_migrations (name text primary key, applied_at timestamptz default now())"
        )
        done = {r[0] for r in conn.execute("select name from schema_migrations").fetchall()}
        for path in sorted(MIGRATIONS.glob("*.sql")):
            if path.name in done:
                continue
            with conn.transaction():
                conn.execute(path.read_text())  # type: ignore[arg-type]
                conn.execute("insert into schema_migrations (name) values (%s)", (path.name,))
            applied.append(path.name)
    return applied


if __name__ == "__main__":
    names = migrate()
    print("applied:", ", ".join(names) if names else "nothing new")
    sys.exit(0)
