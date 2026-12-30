"""F3: review sync. Imports page by page and saves progress after each page,
so an interrupted import continues from the last saved page. A unique rule on
(store_id, external_id) means running the same sync twice creates no duplicates."""

from __future__ import annotations

import time
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

from psycopg.types.json import Jsonb

from .connectors.base import ConnectorError, ReviewConnector
from .connectors.woocommerce import PAGE_SIZE, WooCommerceConnector
from .db import Conn
from .security import customer_hash, decrypt

ConnectorFactory = Callable[[dict[str, Any]], ReviewConnector]


def default_connector(store: dict[str, Any]) -> ReviewConnector:
    if store["platform"] != "woocommerce":
        raise ValueError(f"no connector for platform {store['platform']}")
    after = store["last_synced_at"] - timedelta(days=1) if store["last_synced_at"] else None
    return WooCommerceConnector(
        store["url"], decrypt(store["encrypted_key"]), decrypt(store["encrypted_secret"]), after=after
    )


def save_page(conn: Conn, store: dict[str, Any], connector: ReviewConnector,
              raws: list[dict[str, Any]]) -> int:
    """Upsert one page of reviews. Returns how many new reviews were inserted."""
    ws, store_id = store["workspace_id"], store["id"]
    inserted = 0
    product_ids: dict[str, Any] = {}
    for raw in raws:
        r = connector.normalize(raw)
        if not r.text:
            continue
        pid = product_ids.get(r.product_external_id)
        if pid is None:
            row = conn.execute(
                """insert into products (workspace_id, store_id, external_id, name)
                   values (%s, %s, %s, %s)
                   on conflict (store_id, external_id) do update set name = excluded.name
                   returning id""",
                (ws, store_id, r.product_external_id, r.product_name),
            ).fetchone()
            assert row
            pid = product_ids[r.product_external_id] = row["id"]
        cur = conn.execute(
            """insert into reviews (workspace_id, store_id, product_id, external_id, text, rating,
                                    customer_hash, reviewed_at)
               values (%s, %s, %s, %s, %s, %s, %s, %s)
               on conflict (store_id, external_id) do nothing""",
            (ws, store_id, pid, r.external_id, r.text, r.rating,
             customer_hash(r.reviewer_email, f"{store_id}:{r.external_id}"), r.reviewed_at),
        )
        inserted += cur.rowcount
    return inserted


def update_products(conn: Conn, store: dict[str, Any], connector: ReviewConnector) -> None:
    """Refresh pictures and prices. They are extra: if the store does not return
    them, the old values stay and the review sync still succeeds."""
    ws, store_id = store["workspace_id"], store["id"]
    rows = conn.execute(
        "select external_id from products where workspace_id = %s and store_id = %s order by external_id",
        (ws, store_id),
    ).fetchall()
    if not rows:
        return
    try:
        products = connector.fetch_products([r["external_id"] for r in rows])
    except ConnectorError:
        return
    for p in products:
        conn.execute(
            """update products set image_url = %s, price = %s
               where workspace_id = %s and store_id = %s and external_id = %s""",
            (p.image_url, p.price, ws, store_id, p.external_id),
        )


def run_sync(conn: Conn, job: dict[str, Any], deadline: float,
             factory: ConnectorFactory = default_connector) -> str:
    """Run a sync job until done or the deadline. Returns 'done' or 'yield'."""
    store = conn.execute(
        "select * from stores where id = %s and workspace_id = %s", (job["store_id"], job["workspace_id"])
    ).fetchone()
    if store is None:
        raise ValueError("store not found")
    connector = factory(store)
    progress = dict(job["progress"] or {})
    page = int(progress.get("page", 0)) + 1
    started = progress.get("started_at") or datetime.now(UTC).isoformat()
    progress["started_at"] = started

    while True:
        if time.monotonic() > deadline:
            return "yield"
        raws = connector.fetch_reviews(page)
        with conn.transaction():
            progress["imported"] = int(progress.get("imported", 0)) + save_page(conn, store, connector, raws)
            progress["page"] = page
            conn.execute(
                "update jobs set progress = %s, updated_at = now() where id = %s and workspace_id = %s",
                (Jsonb(progress), job["id"], job["workspace_id"]),
            )
        conn.commit()
        if len(raws) < PAGE_SIZE:
            break
        page += 1

    update_products(conn, store, connector)
    conn.execute(
        "update stores set last_synced_at = %s where id = %s and workspace_id = %s",
        (datetime.fromisoformat(started), store["id"], store["workspace_id"]),
    )
    return "done"
