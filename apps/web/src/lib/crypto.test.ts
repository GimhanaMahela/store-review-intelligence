import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "./crypto";

const KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
// Produced by services/ai/app/security.py with the same key.
const FROM_PYTHON = "v1:DA0ODxAREhMUFRYXDMtP8XSA8xCKKLDnoqiw2WI+F83/a0LxoEjqo2TT7DnS";

describe("crypto", () => {
  it("round-trips and hides the plaintext", () => {
    const token = encrypt("cs_secret_value", KEY);
    expect(token.startsWith("v1:")).toBe(true);
    expect(token).not.toContain("cs_secret_value");
    expect(decrypt(token, KEY)).toBe("cs_secret_value");
  });

  it("matches the Python service format", () => {
    expect(decrypt(FROM_PYTHON, KEY)).toBe("hello-from-python");
    const fixed = encrypt("hello-from-node", KEY, Buffer.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));
    expect(fixed).toBe("v1:AAECAwQFBgcICQoLRYDXELY1tN7HsVzQHqu0o8aYzfAhZTFLaNBLxffmLw==");
  });

  it("rejects tampered ciphertext", () => {
    const token = encrypt("x", KEY);
    const tampered = token.slice(0, -4) + (token.endsWith("AAAA") ? "BBBB" : "AAAA");
    expect(() => decrypt(tampered, KEY)).toThrow();
  });
});
