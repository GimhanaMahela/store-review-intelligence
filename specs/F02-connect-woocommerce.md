# F2. Connect a WooCommerce store (Must, week 1)

As a store owner, I want to connect my store once so that I never upload files.

- Ask for the store URL and a read-only REST API key and secret.
- Test the connection before saving, and encrypt both values.
- Accept HTTPS only, and block private or local network addresses.
- Let the owner disconnect and delete all imported data.

## Accept when
- A wrong key shows a clear error, and nothing is saved.
- Keys never appear in logs, API responses or the browser.
- Disconnecting with "delete data" removes every review from that store.

## Implementation notes
- AES-256-GCM, format `v1:base64(iv|ct|tag)`, shared by `apps/web/src/lib/crypto.ts` and `services/ai/app/security.py` (cross-tested).
- URL check resolves DNS and rejects non-global addresses (`store-url.ts`, `security.py`). Redirects are not followed.
- `ALLOW_INSECURE_STORES=1` allows http/local hosts for tests only.
- Delete data = `delete from stores` (all products, reviews, AI results cascade).
