"""WooCommerce REST API v3 connector (read-only keys).

Docs: https://woocommerce.github.io/woocommerce-rest-api-docs/#product-reviews
"""

from __future__ import annotations

import html
import re
from datetime import UTC, datetime
from typing import Any

import httpx

from .base import ConnectorError, Product, Review

PAGE_SIZE = 100
_TAGS = re.compile(r"<[^>]+>")
_SCREEN_READER = re.compile(r'<span class="screen-reader-text">.*?</span>', re.S)
_SALE_PRICE = re.compile(r"<ins\b[^>]*>(.*?)</ins>", re.S)
MAX_URL = 2000


def strip_html(value: str) -> str:
    text = _TAGS.sub(" ", value or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def image_url(raw: dict[str, Any], base_url: str) -> str | None:
    """The product's main picture. Only http(s) links are kept: the page puts them in <img src>."""
    images = raw.get("images") or []
    src = str((images[0] or {}).get("src") or "") if images else ""
    # A local http store can report its own pictures as https, which it does not serve.
    if base_url.startswith("http://") and src.startswith(f"https://{base_url[7:]}/"):
        src = "http" + src[5:]
    return src if src.startswith(("https://", "http://")) and len(src) <= MAX_URL else None


def price_text(raw: dict[str, Any]) -> str | None:
    """The current price as the store shows it, with the currency and without the old price."""
    value = _SCREEN_READER.sub("", str(raw.get("price_html") or ""))
    sale = _SALE_PRICE.search(value)
    text = html.unescape(_TAGS.sub("", sale.group(1) if sale else value))
    return re.sub(r"\s+", " ", text).strip()[:60] or None


class WooCommerceConnector:
    def __init__(
        self,
        base_url: str,
        key: str,
        secret: str,
        after: datetime | None = None,
        client: httpx.Client | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.after = after
        # follow_redirects stays off so a redirect cannot send keys to another host.
        self.client = client or httpx.Client(timeout=20.0, follow_redirects=False)
        self.auth = (key, secret)

    def _get(self, params: dict[str, Any], path: str = "products/reviews") -> httpx.Response:
        try:
            resp = self.client.get(
                f"{self.base_url}/wp-json/wc/v3/{path}", params=params, auth=self.auth
            )
        except httpx.HTTPError as e:
            raise ConnectorError("Could not reach the store. Check the URL.") from e
        if resp.status_code in (401, 403):
            raise ConnectorError("The store rejected the API key. Check the key, secret and Read permission.")
        if resp.status_code == 404:
            raise ConnectorError("WooCommerce REST API not found at this URL.")
        if resp.status_code >= 300:
            raise ConnectorError(f"The store answered with HTTP {resp.status_code}.")
        return resp

    def test_connection(self) -> bool:
        resp = self._get({"per_page": 1})
        if not isinstance(resp.json(), list):
            raise ConnectorError("Unexpected answer from the store.")
        return True

    def fetch_reviews(self, page: int) -> list[dict[str, Any]]:
        params: dict[str, Any] = {
            "per_page": PAGE_SIZE,
            "page": page,
            "status": "approved",
            "orderby": "id",
            "order": "asc",
        }
        if self.after:
            params["after"] = self.after.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S")
        data = self._get(params).json()
        if not isinstance(data, list):
            raise ConnectorError("Unexpected answer from the store.")
        return data

    def fetch_products(self, external_ids: list[str]) -> list[Product]:
        products = []
        for start in range(0, len(external_ids), PAGE_SIZE):
            ids = external_ids[start:start + PAGE_SIZE]
            data = self._get({"include": ",".join(ids), "per_page": PAGE_SIZE}, "products").json()
            if not isinstance(data, list):
                raise ConnectorError("Unexpected answer from the store.")
            products += [Product(str(p["id"]), image_url(p, self.base_url), price_text(p)) for p in data]
        return products

    def normalize(self, raw: dict[str, Any]) -> Review:
        date = raw.get("date_created_gmt") or raw.get("date_created")
        reviewed_at = datetime.fromisoformat(str(date)).replace(tzinfo=UTC) if date else datetime.now(UTC)
        rating = int(raw.get("rating") or 0)
        return Review(
            external_id=str(raw["id"]),
            product_external_id=str(raw["product_id"]),
            product_name=strip_html(str(raw.get("product_name") or f"Product {raw['product_id']}")),
            text=strip_html(str(raw.get("review") or "")),
            rating=min(max(rating, 1), 5),
            reviewer_email=raw.get("reviewer_email") or None,
            reviewed_at=reviewed_at,
        )
