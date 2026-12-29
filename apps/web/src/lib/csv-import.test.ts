import { describe, expect, it } from "vitest";
import { customerHash, MAX_ROWS, rowExternalId, validateRows } from "./csv-import";

const row = (o: Record<string, string> = {}) => ({ text: "Runs small", date: "2026-11-02", rating: "2", product: "Tee", ...o });

describe("CSV import validation", () => {
  it("accepts good rows and common header names", () => {
    const { rows, errors } = validateRows([{ Review: "Zip broke", Date: "2026-10-01", Stars: "1", "Product Name": "Hoodie", Email: "a@x.com" }]);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ line: 2, text: "Zip broke", rating: 1, product: "Hoodie", customer: "a@x.com" });
  });

  it("reports missing columns before anything else", () => {
    expect(validateRows([{ text: "x", rating: "2" }]).missingColumns).toEqual(["date", "product"]);
  });

  it("shows row errors with line numbers", () => {
    const { rows, errors } = validateRows([row(), row({ rating: "6" }), row({ text: "", date: "next week" })]);
    expect(rows).toHaveLength(1);
    expect(errors).toEqual([
      { line: 3, error: "rating must be a whole number from 1 to 5" },
      { line: 4, error: "text is empty; date must look like 2026-12-01 and not be in the future" },
    ]);
  });

  it("caps an import at 1,000 rows", () => {
    const { rows, errors } = validateRows(Array.from({ length: MAX_ROWS + 5 }, () => row()));
    expect(rows).toHaveLength(MAX_ROWS);
    expect(errors.at(-1)?.error).toMatch(/first 1000 rows/);
  });

  it("gives the same id to the same row, so re-imports add nothing", () => {
    const [a] = validateRows([row()]).rows;
    const [b] = validateRows([row()]).rows;
    expect(rowExternalId(a)).toBe(rowExternalId(b));
    expect(rowExternalId(a)).not.toBe(rowExternalId(validateRows([row({ text: "Other" })]).rows[0]));
  });

  it("hashes customers exactly like the Python service", () => {
    expect(customerHash("Ann@Example.com ", "x", "s")).toBe("b7f3809f719a53a88e8fe8a97791a254");
    expect(customerHash(null, "store:1", "s")).toBe("95d144e1571e7ede459da3ebb67b4de5");
  });
});
