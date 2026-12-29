import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export class UnsafeUrlError extends Error {}

/** True for loopback, private, link-local, CGNAT, multicast and reserved ranges. */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
    return (
      v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") ||
      v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("ff")
    );
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

/**
 * Accept HTTPS only and refuse hosts that resolve to private or local addresses.
 * Returns the normalised base URL. Mirrors services/ai/app/security.py.
 */
export async function checkStoreUrl(
  input: string,
  allowInsecure = process.env.ALLOW_INSECURE_STORES === "1",
): Promise<string> {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new UnsafeUrlError("Store URL is not valid");
  }
  if (url.protocol !== "https:" && !(allowInsecure && url.protocol === "http:")) {
    throw new UnsafeUrlError("Store URL must start with https://");
  }
  if (url.username || url.password) throw new UnsafeUrlError("Store URL is not valid");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!allowInsecure) {
    let addresses: string[];
    try {
      addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
    } catch {
      throw new UnsafeUrlError("Store host could not be found");
    }
    if (host === "localhost" || addresses.length === 0 || addresses.some(isPrivateAddress)) {
      throw new UnsafeUrlError("Store URL points to a private or local network address");
    }
  }
  return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`;
}
