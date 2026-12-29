import { describe, expect, it } from "vitest";
import { ConnectionError, testWooConnection } from "./woocommerce";

const respond = (status: number, body: unknown = []) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("testWooConnection", () => {
  it("gives a clear error for a wrong key", async () => {
    await expect(testWooConnection("https://s.example", "ck_bad_key_1", "cs_bad_secret", respond(401))).rejects.toThrow(
      /rejected the API key/,
    );
  });

  it("sends keys in the header, not the URL, and does not follow redirects", async () => {
    let seen: { url: string; init?: RequestInit } | null = null;
    const spy = (async (url: string, init?: RequestInit) => {
      seen = { url, init };
      return new Response("[]", { status: 200 });
    }) as unknown as typeof fetch;
    await testWooConnection("https://s.example", "ck_key_123", "cs_secret_123", spy);
    expect(seen!.url).not.toContain("ck_key_123");
    expect(seen!.init?.redirect).toBe("manual");
    expect(String((seen!.init?.headers as Record<string, string>).Authorization)).toMatch(/^Basic /);
  });

  it("treats a redirect as a failure", async () => {
    await expect(testWooConnection("https://s.example", "ck_key_123", "cs_secret_123", respond(302))).rejects.toBeInstanceOf(
      ConnectionError,
    );
  });
});
