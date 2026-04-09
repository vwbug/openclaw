import { describe, expect, it } from "vitest";
import type { OpenClawConfig } from "../../config/config.js";
import { resolveWebFetchRoutingConfig } from "./web-fetch.js";

describe("web_fetch routing config", () => {
  it("is disabled when routing is absent", () => {
    expect(resolveWebFetchRoutingConfig({})).toMatchObject({ enabled: false, chain: [] });
  });

  it("parses enabled routing with explicit chain", () => {
    const cfg = {
      tools: {
        web: {
          fetch: {
            routing: { enabled: true, chain: ["local", "firecrawl"], continueOn: ["no_results"] },
          },
        },
      },
    } satisfies OpenClawConfig;
    expect(resolveWebFetchRoutingConfig(cfg)).toMatchObject({
      enabled: true,
      chain: ["local", "firecrawl"],
      continueOn: ["no_results"],
    });
  });

  it("applies default chain when enabled without chain", () => {
    const cfg = {
      tools: {
        web: {
          fetch: {
            routing: { enabled: true },
          },
        },
      },
    } satisfies OpenClawConfig;
    expect(resolveWebFetchRoutingConfig(cfg).chain).toEqual(["local", "firecrawl", "browser"]);
  });
});
