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


def product(**over) -> dict:
    return {"id": 3, "name": "Tee", "images": [{"src": "https://shop.example/tee.jpg"}, {"src": "https://shop.example/b.jpg"}],
            "price_html": '<span class="amount"><bdi><span class="sym">&#36;</span>24.00</bdi></span>', **over}


def fetch_one(raw: dict):
    seen: list[httpx.Request] = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen.append(req)
        return httpx.Response(200, json=[raw])

    return make(handler).fetch_products(["3"])[0], seen


def test_fetch_products_asks_only_for_known_ids() -> None:
    p, seen = fetch_one(product())
    assert seen[0].url.path == "/wp-json/wc/v3/products" and seen[0].url.params["include"] == "3"
    assert (p.external_id, p.image_url, p.price) == ("3", "https://shop.example/tee.jpg", "$24.00")


def test_fetch_products_in_batches_of_100() -> None:
    sizes = []

    def handler(req: httpx.Request) -> httpx.Response:
        sizes.append(len(req.url.params["include"].split(",")))
        return httpx.Response(200, json=[])

    make(handler).fetch_products([str(i) for i in range(250)])
    assert sizes == [100, 100, 50]


@pytest.mark.parametrize("images", [[], None, [{"src": "javascript:alert(1)"}], [{"src": "data:image/png;base64,AA"}],
                                    [{"src": ""}], [{}], [{"src": "https://x.example/" + "a" * 2100}]])
def test_unusable_images_are_dropped(images) -> None:
    assert fetch_one(product(images=images))[0].image_url is None


def test_sale_price_shows_only_the_current_price() -> None:
    sale = ('<del aria-hidden="true"><span>&#36;30.00</span></del> '
            '<span class="screen-reader-text">Original price was: &#36;30.00.</span>'
            '<ins aria-hidden="true"><span>&#36;24.00</span></ins>'
            '<span class="screen-reader-text">Current price is: &#36;24.00.</span>')
    assert fetch_one(product(price_html=sale))[0].price == "$24.00"
    assert fetch_one(product(price_html=""))[0].price is None


def test_http_store_pictures_use_the_store_scheme() -> None:
    def connector(url: str) -> WooCommerceConnector:
        raw = product(images=[{"src": "https://localhost:8088/tee.jpg"}])
        transport = httpx.MockTransport(lambda req: httpx.Response(200, json=[raw]))
        return WooCommerceConnector(url, "ck", "cs", client=httpx.Client(transport=transport))

    assert connector("http://localhost:8088").fetch_products(["3"])[0].image_url == "http://localhost:8088/tee.jpg"
    # Never downgrade a picture on another host, or for an https store.
    assert connector("http://localhost:80").fetch_products(["3"])[0].image_url == "https://localhost:8088/tee.jpg"
    assert connector("https://localhost:8088").fetch_products(["3"])[0].image_url == "https://localhost:8088/tee.jpg"
