import { afterEach, describe, expect, it, vi } from "vitest";
import { aiServiceUrl } from "./ai-service";

afterEach(() => vi.unstubAllEnvs());

describe("aiServiceUrl", () => {
  it.each(["http://localhost:8000", "http://localhost:8000/"])("joins the path to %s", (base) => {
    vi.stubEnv("AI_SERVICE_URL", base);
    vi.stubEnv("AI_SERVICE_TOKEN", "t");
    expect(aiServiceUrl("jobs/run")?.href).toBe("http://localhost:8000/jobs/run");
  });

  it("keeps a path prefix in the injected URL", () => {
    vi.stubEnv("AI_SERVICE_URL", "https://internal.example/svc");
    vi.stubEnv("AI_SERVICE_TOKEN", "t");
    expect(aiServiceUrl("ask")?.href).toBe("https://internal.example/svc/ask");
  });

  it("is null when the URL or token is missing", () => {
    vi.stubEnv("AI_SERVICE_URL", "http://localhost:8000");
    vi.stubEnv("AI_SERVICE_TOKEN", "");
    expect(aiServiceUrl("ask")).toBeNull();
    vi.stubEnv("AI_SERVICE_URL", "");
    vi.stubEnv("AI_SERVICE_TOKEN", "t");
    expect(aiServiceUrl("ask")).toBeNull();
  });
});
