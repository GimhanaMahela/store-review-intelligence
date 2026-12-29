export class ConnectionError extends Error {}

/**
 * Test a WooCommerce REST API key by reading one review. Keys go in the
 * Authorization header, never in the URL, and redirects are not followed so a
 * redirect cannot send the keys to another host.
 */
export async function testWooConnection(
  baseUrl: string,
  key: string,
  secret: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  let res: Response;
  try {
    res = await fetchImpl(`${baseUrl}/wp-json/wc/v3/products/reviews?per_page=1`, {
      headers: { Authorization: "Basic " + Buffer.from(`${key}:${secret}`).toString("base64") },
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    throw new ConnectionError("Could not reach the store. Check the URL.");
  }
  if (res.status === 401 || res.status === 403) {
    throw new ConnectionError("The store rejected the API key. Check the key, secret and Read permission.");
  }
  if (res.status === 404) throw new ConnectionError("WooCommerce REST API not found at this URL.");
  if (res.status >= 300) throw new ConnectionError(`The store answered with HTTP ${res.status}.`);
  const body = await res.json().catch(() => null);
  if (!Array.isArray(body)) throw new ConnectionError("Unexpected answer from the store.");
}
