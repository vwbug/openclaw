import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OpenClawConfig } from "../src/config/config.js";
import type { PluginWebSearchProviderEntry } from "../src/plugins/types.js";

const { resolvePluginWebSearchProvidersMock, resolveRuntimeWebSearchProvidersMock } = vi.hoisted(
  () => ({
    resolvePluginWebSearchProvidersMock: vi.fn<() => PluginWebSearchProviderEntry[]>(() => []),
    resolveRuntimeWebSearchProvidersMock: vi.fn<() => PluginWebSearchProviderEntry[]>(() => []),
  }),
);

vi.mock("../src/plugins/web-search-providers.runtime.js", () => ({
  resolvePluginWebSearchProviders: resolvePluginWebSearchProvidersMock,
  resolveRuntimeWebSearchProviders: resolveRuntimeWebSearchProvidersMock,
}));

function createProvider(params: {
  pluginId: string;
  id: string;
  credentialPath: string;
  autoDetectOrder?: number;
  requiresCredential?: boolean;
  createTool?: PluginWebSearchProviderEntry["createTool"];
}): PluginWebSearchProviderEntry {
  return {
    pluginId: params.pluginId,
    id: params.id,
    label: params.id,
    hint: `${params.id} runtime provider`,
    envVars: [`${params.id.toUpperCase()}_API_KEY`],
    placeholder: `${params.id}-...`,
    signupUrl: `https://example.com/${params.id}`,
    credentialPath: params.credentialPath,
    autoDetectOrder: params.autoDetectOrder,
    requiresCredential: params.requiresCredential,
    getCredentialValue: () => undefined,
    setCredentialValue: () => {},
    getConfiguredCredentialValue: undefined,
    createTool:
      params.createTool ??
      (() => ({
        description: params.id,
        parameters: {},
        execute: async (args) => ({ ...args, provider: params.id }),
      })),
  };
}

describe("web_search routing chain", () => {
  let runWebSearch: typeof import("../src/web-search/runtime.js").runWebSearch;

  beforeEach(async () => {
    resolvePluginWebSearchProvidersMock.mockReset();
    resolveRuntimeWebSearchProvidersMock.mockReset();
    resolvePluginWebSearchProvidersMock.mockReturnValue([]);
    resolveRuntimeWebSearchProvidersMock.mockReturnValue([]);
    ({ runWebSearch } = await import("../src/web-search/runtime.js"));
  });

  it("chains providers when search routing is enabled", async () => {
    const alpha = createProvider({
      pluginId: "p1",
      id: "alpha",
      credentialPath: "",
      autoDetectOrder: 1,
      requiresCredential: false,
      createTool: () => ({
        description: "a",
        parameters: {},
        execute: async () => ({ count: 0, results: [] }),
      }),
    });
    const beta = createProvider({
      pluginId: "p2",
      id: "beta",
      credentialPath: "",
      autoDetectOrder: 2,
      requiresCredential: false,
      createTool: () => ({
        description: "b",
        parameters: {},
        execute: async () => ({
          count: 1,
          results: [{ url: "https://example.com/page" }],
        }),
      }),
    });
    resolveRuntimeWebSearchProvidersMock.mockReturnValue([alpha, beta]);
    resolvePluginWebSearchProvidersMock.mockReturnValue([alpha, beta]);

    const config: OpenClawConfig = {
      tools: {
        web: {
          search: {
            routing: { enabled: true, chain: ["alpha", "beta"], continueOn: ["no_results"] },
          },
        },
      },
    };

    const out = await runWebSearch({ config, args: { query: "q" } });
    expect(out.provider).toBe("beta");
    expect(out.result.count).toBe(1);
    expect(out.result.routing).toMatchObject({
      enabled: true,
      selectedProvider: "beta",
      result_state: "results_found",
    });
    expect(Array.isArray(out.result.routing?.attempts)).toBe(true);
    expect(out.result.routing?.attempts).toHaveLength(2);
  });
});
