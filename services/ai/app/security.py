"""Encryption of store keys, one-way customer hashes and store URL checks.

Ciphertext format is shared with apps/web/src/lib/crypto.ts:
    v1:<base64(iv[12] | ciphertext | tag[16])>   AES-256-GCM
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import ipaddress
import os
import socket
from urllib.parse import urlparse

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from .config import get_settings


def _key(key_b64: str | None) -> bytes:
    raw = base64.b64decode(key_b64 if key_b64 is not None else get_settings().encryption_key)
    if len(raw) != 32:
        raise ValueError("ENCRYPTION_KEY must be 32 bytes, base64 encoded")
    return raw


def encrypt(plaintext: str, key_b64: str | None = None) -> str:
    iv = os.urandom(12)
    ct = AESGCM(_key(key_b64)).encrypt(iv, plaintext.encode(), None)
    return "v1:" + base64.b64encode(iv + ct).decode()


def decrypt(token: str, key_b64: str | None = None) -> str:
    if not token.startswith("v1:"):
        raise ValueError("unknown ciphertext version")
    blob = base64.b64decode(token[3:])
    return AESGCM(_key(key_b64)).decrypt(blob[:12], blob[12:], None).decode()


def customer_hash(email: str | None, fallback: str, secret: str | None = None) -> str:
    """One-way hash of the reviewer. Names and emails are never stored."""
    basis = (email or "").strip().lower() or f"anon:{fallback}"
    key = (secret if secret is not None else get_settings().hash_secret).encode()
    return hmac.new(key, basis.encode(), hashlib.sha256).hexdigest()[:32]


class UnsafeUrlError(ValueError):
    pass


def check_store_url(url: str, allow_insecure: bool | None = None) -> str:
    """Accept HTTPS only and refuse hosts that resolve to private or local addresses.

    Returns the normalised base URL (scheme://host[:port], no trailing slash).
    """
    insecure = get_settings().allow_insecure_stores if allow_insecure is None else allow_insecure
    parsed = urlparse(url.strip())
    if parsed.scheme != "https" and not (insecure and parsed.scheme == "http"):
        raise UnsafeUrlError("Store URL must start with https://")
    if not parsed.hostname or parsed.username or parsed.password:
        raise UnsafeUrlError("Store URL is not valid")
    if not insecure:
        try:
            infos = socket.getaddrinfo(parsed.hostname, parsed.port or 443, proto=socket.IPPROTO_TCP)
        except socket.gaierror as e:
            raise UnsafeUrlError("Store host could not be found") from e
        for info in infos:
            ip = ipaddress.ip_address(info[4][0])
            if not ip.is_global or ip.is_multicast:
                raise UnsafeUrlError("Store URL points to a private or local network address")
    path = parsed.path.rstrip("/")
    port = f":{parsed.port}" if parsed.port else ""
    return f"{parsed.scheme}://{parsed.hostname}{port}{path}"
