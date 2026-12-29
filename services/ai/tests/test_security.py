import pytest

from app.security import UnsafeUrlError, check_store_url, customer_hash, decrypt, encrypt

KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="
# Produced by apps/web/src/lib/crypto.ts with the same key (see crypto.test.ts).
FROM_NODE = "v1:AAECAwQFBgcICQoLRYDXELY1tN7HsVzQHqu0o8aYzfAhZTFLaNBLxffmLw=="


def test_round_trip() -> None:
    token = encrypt("ck_secret_value", KEY)
    assert token.startswith("v1:") and "ck_secret_value" not in token
    assert decrypt(token, KEY) == "ck_secret_value"


def test_decrypts_ciphertext_from_web_app() -> None:
    assert decrypt(FROM_NODE, KEY) == "hello-from-node"


def test_customer_hash_is_one_way_and_stable() -> None:
    h = customer_hash("Ann@Example.com ", "x", secret="s")
    assert h == customer_hash("ann@example.com", "y", secret="s")
    assert "ann" not in h and len(h) == 32
    assert customer_hash(None, "store:1", secret="s") != customer_hash(None, "store:2", secret="s")


@pytest.mark.parametrize("url", [
    "http://shop.example.com",
    "ftp://shop.example.com",
    "https://127.0.0.1",
    "https://10.0.0.5",
    "https://192.168.1.1",
    "https://169.254.169.254",
    "https://[::1]",
    "https://localhost",
    "https://user:pass@shop.example.com",
])
def test_rejects_unsafe_urls(url: str) -> None:
    with pytest.raises(UnsafeUrlError):
        check_store_url(url, allow_insecure=False)


def test_accepts_public_https_ip() -> None:
    assert check_store_url("https://93.184.216.34/shop/", allow_insecure=False) == "https://93.184.216.34/shop"
