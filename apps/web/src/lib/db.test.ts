import { describe, expect, it } from "vitest";
import { assertWorkspaceFilter } from "./db";

describe("assertWorkspaceFilter", () => {
  it("accepts queries filtered by workspace_id = $1", () => {
    expect(() => assertWorkspaceFilter("select * from reviews where workspace_id = $1 and id = $2")).not.toThrow();
    expect(() => assertWorkspaceFilter("select 1 from reviews r where r.workspace_id=$1")).not.toThrow();
  });

  it("rejects queries without the filter", () => {
    expect(() => assertWorkspaceFilter("select * from reviews where id = $1")).toThrow();
    expect(() => assertWorkspaceFilter("select * from reviews where workspace_id = $10")).toThrow();
  });
});
