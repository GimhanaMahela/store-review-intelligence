import { createHash, createHmac } from "node:crypto";

/** F13: CSV import. Pure validation here; saving lives in the route. */
export const MAX_ROWS = 1000;
export const MAX_IMPORTS_PER_DAY = 3;

const ALIASES: Record<string, "text" | "date" | "rating" | "product" | "customer"> = {
  text: "text", review: "text", comment: "text", body: "text", content: "text",
  date: "date", reviewed_at: "date", created: "date", created_at: "date",
  rating: "rating", stars: "rating", score: "rating",
  product: "product", product_name: "product", item: "product",
  customer: "customer", email: "customer", customer_email: "customer", reviewer_email: "customer",
};

export type CleanRow = { line: number; text: string; date: string; rating: number; product: string; customer: string | null };
export type RowError = { line: number; error: string };

export function mapHeaders(headers: string[]): { map: Record<string, string>; missing: string[] } {
  const map: Record<string, string> = {};
  for (const h of headers) {
    const key = ALIASES[h.trim().toLowerCase().replace(/\s+/g, "_")];
    if (key && !Object.values(map).includes(key)) map[h] = key;
  }
  const found = new Set(Object.values(map));
  return { map, missing: ["text", "date", "rating", "product"].filter((k) => !found.has(k)) };
}

function parseDate(v: string): string | null {
  const s = v.trim();
  if (!/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(s)) return null;
  const d = new Date(s.length === 10 ? `${s}T00:00:00Z` : s.replace(" ", "T"));
  if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 86_400_000 || d.getUTCFullYear() < 2000) return null;
  return d.toISOString();
}

/** Validate parsed CSV rows. Line numbers count the header as line 1. */
export function validateRows(records: Record<string, unknown>[]): {
  rows: CleanRow[]; errors: RowError[]; missingColumns: string[];
} {
  if (records.length === 0) return { rows: [], errors: [{ line: 1, error: "The file has no rows." }], missingColumns: [] };
  const { map, missing } = mapHeaders(Object.keys(records[0]));
  if (missing.length) return { rows: [], errors: [], missingColumns: missing };
  const rows: CleanRow[] = [];
  const errors: RowError[] = [];
  records.slice(0, MAX_ROWS).forEach((rec, i) => {
    const line = i + 2;
    const get = (k: string) => {
      const col = Object.keys(map).find((h) => map[h] === k);
      return col ? String(rec[col] ?? "").trim() : "";
    };
    const text = get("text");
    const product = get("product");
    const ratingRaw = get("rating");
    const rating = Number(ratingRaw);
    const date = parseDate(get("date"));
    const problems: string[] = [];
    if (!text) problems.push("text is empty");
    else if (text.length > 5000) problems.push("text is longer than 5,000 characters");
    if (!product) problems.push("product is empty");
    else if (product.length > 200) problems.push("product name is too long");
    if (!/^[1-5]$/.test(ratingRaw)) problems.push("rating must be a whole number from 1 to 5");
    if (!date) problems.push("date must look like 2026-12-01 and not be in the future");
    if (problems.length) errors.push({ line, error: problems.join("; ") });
    else rows.push({ line, text, product, rating, date: date!, customer: get("customer") || null });
  });
  if (records.length > MAX_ROWS) {
    errors.push({ line: MAX_ROWS + 2, error: `Only the first ${MAX_ROWS} rows can be imported at once.` });
  }
  return { rows, errors, missingColumns: [] };
}

/** Stable id for a row, so importing the same file twice adds nothing. */
export function rowExternalId(r: CleanRow): string {
  return "csv_" + createHash("sha256").update([r.product, r.date, r.text, r.customer ?? ""].join("\u0000")).digest("hex").slice(0, 24);
}

/** Same one-way hash as services/ai/app/security.py customer_hash. */
export function customerHash(email: string | null, fallback: string, secret = process.env.HASH_SECRET ?? ""): string {
  const basis = (email ?? "").trim().toLowerCase() || `anon:${fallback}`;
  return createHmac("sha256", secret).update(basis).digest("hex").slice(0, 32);
}

export function productExternalId(name: string): string {
  return "csv_" + createHash("sha256").update(name.trim().toLowerCase()).digest("hex").slice(0, 16);
}
