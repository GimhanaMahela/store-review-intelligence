"""WooCommerce REST API v3 connector (read-only keys).

Docs: https://woocommerce.github.io/woocommerce-rest-api-docs/#product-reviews
"""

from __future__ import annotations

import html
import re
from datetime import UTC, datetime
from typing import Any

import httpx

from .base import ConnectorError, Review

PAGE_SIZE = 100
_TAGS = re.compile(r"<[^>]+>")


def strip_html(value: str) -> str:
    text = _TAGS.sub(" ", value or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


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

    def _get(self, params: dict[str, Any]) -> httpx.Response:
        try:
            resp = self.client.get(
                f"{self.base_url}/wp-json/wc/v3/products/reviews", params=params, auth=self.auth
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
