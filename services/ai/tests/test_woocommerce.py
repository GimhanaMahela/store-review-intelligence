import httpx
import pytest

from app.connectors.base import ConnectorError
from app.connectors.woocommerce import WooCommerceConnector, strip_html


def make(handler) -> WooCommerceConnector:
    return WooCommerceConnector("https://shop.example", "ck", "cs",
                                client=httpx.Client(transport=httpx.MockTransport(handler)))


def test_wrong_key_gives_clear_error() -> None:
    conn = make(lambda req: httpx.Response(401, json={"code": "woocommerce_rest_cannot_view"}))
    with pytest.raises(ConnectorError, match="rejected the API key"):
        conn.test_connection()


def test_requests_approved_reviews_page_by_page() -> None:
    seen = {}

    def handler(req: httpx.Request) -> httpx.Response:
        seen.update(dict(req.url.params))
        assert req.url.path == "/wp-json/wc/v3/products/reviews"
        assert req.headers["authorization"].startswith("Basic ")
        return httpx.Response(200, json=[])

    make(handler).fetch_reviews(3)
    assert seen["page"] == "3" and seen["status"] == "approved" and seen["per_page"] == "100"


def test_redirects_are_not_followed() -> None:
    conn = make(lambda req: httpx.Response(302, headers={"location": "https://evil.example/"}))
    with pytest.raises(ConnectorError):
        conn.test_connection()


def test_normalize_strips_html_and_keeps_fields() -> None:
    raw = {"id": 7, "product_id": 3, "product_name": "Tee", "review": "<p>Runs &amp; fits <b>small</b></p>",
           "rating": 2, "reviewer": "Ann", "reviewer_email": "ann@example.com",
           "date_created_gmt": "2026-11-02T10:00:00"}
    r = make(lambda req: httpx.Response(200, json=[])).normalize(raw)
    assert r.text == "Runs & fits small" and r.rating == 2 and r.external_id == "7"
    assert r.reviewed_at.tzinfo is not None
    assert strip_html("a<br/>b") == "a b"
