"""A tiny fake WooCommerce REST API for local and end-to-end tests.

Serves the sample reviews at /wp-json/wc/v3/products/reviews with Basic auth.
Key: ck_test_key_123   Secret: cs_test_secret_123

Run: uvicorn scripts.fake_woo:app --port 8099   (from services/ai)
Then connect http://localhost:8099 with ALLOW_INSECURE_STORES=1.
"""

from __future__ import annotations

import base64
import json
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Query

KEY, SECRET = "ck_test_key_123", "cs_test_secret_123"
ROWS = [json.loads(line) for line in
        (Path(__file__).resolve().parents[1] / "data" / "sample_reviews.jsonl").read_text().splitlines() if line]
ROWS.sort(key=lambda r: int(r["external_id"]))

app = FastAPI()


@app.get("/wp-json/wc/v3/products/reviews")
def reviews(page: int = 1, per_page: int = Query(10, le=100), after: str | None = None,
            authorization: str = Header(default="")) -> list[dict]:
    expected = "Basic " + base64.b64encode(f"{KEY}:{SECRET}".encode()).decode()
    if authorization != expected:
        raise HTTPException(401, detail={"code": "woocommerce_rest_cannot_view"})
    rows = ROWS
    if after:
        cutoff = datetime.fromisoformat(after)
        rows = [r for r in rows if datetime.fromisoformat(r["reviewed_at"]).replace(tzinfo=None) > cutoff]
    chunk = rows[(page - 1) * per_page: page * per_page]
    return [{
        "id": int(r["external_id"]), "product_id": int(r["product_id"]), "product_name": r["product_name"],
        "status": "approved", "reviewer": "Sample Customer", "reviewer_email": r["reviewer_email"],
        "review": f"<p>{r['text']}</p>", "rating": r["rating"],
        "date_created_gmt": r["reviewed_at"][:19], "verified": True,
    } for r in chunk]
