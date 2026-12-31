import { describe, expect, it } from "vitest";

import { assertWorkspaceFilter } from "./db";
import { COPY_STEPS } from "./sample-data";

describe("sample data copy", () => {
  it("reads every table through the source workspace and writes only to the target", () => {
    expect(COPY_STEPS.length).toBeGreaterThan(0);
    for (const sql of COPY_STEPS) {
      expect(() => assertWorkspaceFilter(sql)).not.toThrow();
      expect(sql).toMatch(/select [\s\S]*\$2::uuid/);
    }
  });
});
