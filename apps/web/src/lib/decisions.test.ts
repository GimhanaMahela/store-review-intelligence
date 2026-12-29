import { describe, expect, it } from "vitest";
import { decisionSchema, nextStatus } from "./decisions";

describe("insight decisions", () => {
  it("allows the review flow draft → approved → fixed", () => {
    expect(nextStatus("draft", "approve")).toBe("approved");
    expect(nextStatus("approved", "fixed")).toBe("fixed");
    expect(nextStatus("draft", "reject")).toBe("rejected");
    expect(nextStatus("rejected", "approve")).toBe("approved");
  });

  it("refuses invalid changes", () => {
    expect(nextStatus("draft", "fixed")).toEqual({ error: expect.any(String) });
    expect(nextStatus("fixed", "edit")).toEqual({ error: expect.any(String) });
    expect(nextStatus("fixed", "approve")).toEqual({ error: expect.any(String) });
  });

  it("editing keeps the status", () => {
    expect(nextStatus("approved", "edit")).toBe("approved");
    expect(nextStatus("draft", "edit")).toBe("draft");
  });

  it("validates edit input", () => {
    expect(decisionSchema.safeParse({ decision: "edit", problem: "short", action: "x" }).success).toBe(false);
    expect(decisionSchema.safeParse({ decision: "delete" }).success).toBe(false);
    expect(decisionSchema.safeParse({ decision: "approve", reason: "ok" }).success).toBe(true);
  });
});
