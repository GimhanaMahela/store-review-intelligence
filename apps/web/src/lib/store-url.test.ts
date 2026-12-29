import { describe, expect, it } from "vitest";
import { checkStoreUrl, isPrivateAddress, UnsafeUrlError } from "./store-url";

describe("checkStoreUrl", () => {
  it.each([
    "http://shop.example.com",
    "https://127.0.0.1",
    "https://10.1.2.3",
    "https://172.20.0.1",
    "https://192.168.0.10",
    "https://169.254.169.254/latest/meta-data",
    "https://[::1]",
    "https://localhost",
    "https://user:pass@shop.example.com",
    "not a url",
  ])("rejects %s", async (url) => {
    await expect(checkStoreUrl(url, false)).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("accepts a public https address and normalises it", async () => {
    await expect(checkStoreUrl("https://93.184.216.34/shop/", false)).resolves.toBe("https://93.184.216.34/shop");
  });

  it("classifies addresses", () => {
    expect(isPrivateAddress("100.64.0.1")).toBe(true);
    expect(isPrivateAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateAddress("fd00::1")).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
  });
});
