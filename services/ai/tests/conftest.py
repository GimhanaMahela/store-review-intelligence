from __future__ import annotations

import os

os.environ["SRI_NO_ENV_FILE"] = "1"  # before any app import

import hashlib
import re
from collections.abc import Iterator

import numpy as np
import psycopg
import pytest

BASE_URL = os.environ.get("TEST_DATABASE_ADMIN_URL", "postgresql://sri:sri@localhost:5544/sri")
TEST_DB = "sri_test"

os.environ.setdefault("HASH_SECRET", "test-hash-secret")
os.environ.setdefault("ENCRYPTION_KEY", "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=")  # test only
os.environ.setdefault("INTERNAL_TOKEN", "test-token")


def _test_url() -> str:
    return re.sub(r"/[^/]+$", f"/{TEST_DB}", BASE_URL)


@pytest.fixture(scope="session")
def database_url() -> str:
    with psycopg.connect(BASE_URL, autocommit=True) as c:
        c.execute(f"drop database if exists {TEST_DB} with (force)")
        c.execute(f"create database {TEST_DB}")
    url = _test_url()
    os.environ["DATABASE_URL"] = url
    from app.migrate import migrate

    migrate(url)
    return url


@pytest.fixture
def conn(database_url: str) -> Iterator[psycopg.Connection]:
    from app.db import connect

    with connect(database_url) as c:
        c.execute("""truncate workspaces, "user", llm_usage cascade""")
        c.commit()
        yield c


class FakeEmbedder:
    """Bag-of-words hashing embedder: fast and deterministic, for tests that do not
    depend on meaning."""

    model = "fake-bow"

    def embed(self, texts: list[str]) -> np.ndarray:
        out = np.zeros((len(texts), 384), dtype=np.float32)
        for i, t in enumerate(texts):
            for w in re.findall(r"[a-z]+", t.lower()):
                out[i, int(hashlib.md5(w.encode()).hexdigest(), 16) % 384] += 1
        norms = np.linalg.norm(out, axis=1, keepdims=True)
        return out / np.where(norms == 0, 1, norms)


@pytest.fixture
def fake_embedder() -> FakeEmbedder:
    return FakeEmbedder()


def make_workspace(conn: psycopg.Connection, name: str = "ws") -> dict:
    user_id = f"user-{name}"
    conn.execute("""insert into "user" (id, name, email) values (%s, %s, %s)""",
                 (user_id, name, f"{name}@example.com"))
    ws = conn.execute("insert into workspaces (owner_id, name) values (%s, %s) returning id",
                      (user_id, name)).fetchone()["id"]
    store = conn.execute(
        """insert into stores (workspace_id, platform, url, encrypted_key, encrypted_secret)
           values (%s, 'woocommerce', %s, 'x', 'y') returning *""",
        (ws, f"https://{name}.example"),
    ).fetchone()
    conn.commit()
    return {"workspace_id": ws, "store": store, "user_id": user_id}


@pytest.fixture
def workspace(conn: psycopg.Connection) -> dict:
    return make_workspace(conn, "alpha")
