import type { OpenClawConfig } from "../config/config.js";
import { normalizeSecretInputString, resolveSecretInputRef } from "../config/types.secrets.js";
import { logVerbose } from "../globals.js";
import type {
  PluginWebSearchProviderEntry,
  WebSearchProviderToolDefinition,
} from "../plugins/types.js";
import { resolvePluginWebSearchProviders } from "../plugins/web-search-providers.runtime.js";
import { resolveRuntimeWebSearchProviders } from "../plugins/web-search-providers.runtime.js";
import { sortWebSearchProvidersForAutoDetect } from "../plugins/web-search-providers.shared.js";
import { getActiveRuntimeWebToolsMetadata } from "../secrets/runtime-web-tools-state.js";
import type { RuntimeWebSearchMetadata } from "../secrets/runtime-web-tools.types.js";
import { normalizeSecretInput } from "../utils/normalize-secret-input.js";
import {
  classifyWebSearchProviderResult,
  normalizeContinueOnList,
  shouldContinueRouting,
  type WebToolResultState,
} from "../web-tools/result-state.js";

type WebSearchConfig = NonNullable<OpenClawConfig["tools"]>["web"] extends infer Web
  ? Web extends { search?: infer Search }
    ? Search
    : undefined
  : undefined;

export type ResolveWebSearchDefinitionParams = {
  config?: OpenClawConfig;
  sandboxed?: boolean;
  runtimeWebSearch?: RuntimeWebSearchMetadata;
  providerId?: string;
  preferRuntimeProviders?: boolean;
  /**
   * When false with an explicit `providerId`, do not fall back to auto-detected providers
   * (used for routing chain resolution).
   */
  allowProviderFallback?: boolean;
};

export type RunWebSearchParams = ResolveWebSearchDefinitionParams & {
  args: Record<string, unknown>;
};

function resolveSearchConfig(cfg?: OpenClawConfig): WebSearchConfig {
  const search = cfg?.tools?.web?.search;
  if (!search || typeof search !== "object") {
    return undefined;
  }
  return search as WebSearchConfig;
}

export function resolveWebSearchEnabled(params: {
  search?: WebSearchConfig;
  sandboxed?: boolean;
}): boolean {
  if (typeof params.search?.enabled === "boolean") {
    return params.search.enabled;
  }
  if (params.sandboxed) {
    return true;
  }
  return true;
}

function readProviderEnvValue(envVars: string[]): string | undefined {
  for (const envVar of envVars) {
    const value = normalizeSecretInput(process.env[envVar]);
    if (value) {
      return value;
    }
  }
  return undefined;
}

function providerRequiresCredential(
  provider: Pick<PluginWebSearchProviderEntry, "requiresCredential">,
): boolean {
  return provider.requiresCredential !== false;
}

function hasEntryCredential(
  provider: Pick<
    PluginWebSearchProviderEntry,
    | "credentialPath"
    | "id"
    | "envVars"
    | "getConfiguredCredentialValue"
    | "getCredentialValue"
    | "requiresCredential"
  >,
  config: OpenClawConfig | undefined,
  search: WebSearchConfig | undefined,
): boolean {
  if (!providerRequiresCredential(provider)) {
    return true;
  }
  const configuredValue = provider.getConfiguredCredentialValue?.(config);
  const rawValue =
    configuredValue ??
    (provider.id === "brave"
      ? provider.getCredentialValue(search as Record<string, unknown> | undefined)
      : undefined);
  const configuredRef = resolveSecretInputRef({
    value: rawValue,
  }).ref;
  if (configuredRef && configuredRef.source !== "env") {
    return true;
  }
  const fromConfig = normalizeSecretInput(normalizeSecretInputString(rawValue));
  if (configuredRef?.source === "env") {
    return Boolean(
      normalizeSecretInput(process.env[configuredRef.id]) || readProviderEnvValue(provider.envVars),
    );
  }
  return Boolean(fromConfig || readProviderEnvValue(provider.envVars));
}

export function listWebSearchProviders(params?: {
  config?: OpenClawConfig;
}): PluginWebSearchProviderEntry[] {
  return resolveRuntimeWebSearchProviders({
    config: params?.config,
    bundledAllowlistCompat: true,
  });
}

export function listConfiguredWebSearchProviders(params?: {
  config?: OpenClawConfig;
}): PluginWebSearchProviderEntry[] {
  return resolvePluginWebSearchProviders({
    config: params?.config,
    bundledAllowlistCompat: true,
  });
}

export function resolveWebSearchProviderId(params: {
  search?: WebSearchConfig;
  config?: OpenClawConfig;
  providers?: PluginWebSearchProviderEntry[];
}): string {
  const providers = sortWebSearchProvidersForAutoDetect(
    params.providers ??
      resolvePluginWebSearchProviders({
        config: params.config,
        bundledAllowlistCompat: true,
        origin: "bundled",
      }),
  );
  const raw =
    params.search && "provider" in params.search && typeof params.search.provider === "string"
      ? params.search.provider.trim().toLowerCase()
      : "";

  if (raw) {
    const explicit = providers.find((provider) => provider.id === raw);
    if (explicit) {
      return explicit.id;
    }
  }

  if (!raw) {
    let keylessFallbackProviderId = "";
    for (const provider of providers) {
      if (!providerRequiresCredential(provider)) {
        keylessFallbackProviderId ||= provider.id;
        continue;
      }
      if (!hasEntryCredential(provider, params.config, params.search)) {
        continue;
      }
      logVerbose(
        `web_search: no provider configured, auto-detected "${provider.id}" from available API keys`,
      );
      return provider.id;
    }
    if (keylessFallbackProviderId) {
      logVerbose(
        `web_search: no provider configured and no credentials found, falling back to keyless provider "${keylessFallbackProviderId}"`,
      );
      return keylessFallbackProviderId;
    }
  }

  return providers[0]?.id ?? "";
}

const DEFAULT_SEARCH_ROUTING_CHAIN = ["brave", "exa", "searxng"] as const;
const DEFAULT_SEARCH_CONTINUE_ON: WebToolResultState[] = ["no_results", "http_error"];

function readSearchRoutingRaw(search: WebSearchConfig | undefined): {
  chain: string[];
  continueOn: WebToolResultState[];
} | null {
  if (!search || typeof search !== "object") {
    return null;
  }
  const r = (search as Record<string, unknown>).routing;
  if (!r || typeof r !== "object" || Array.isArray(r)) {
    return null;
  }
  const routing = r as Record<string, unknown>;
  if (routing.enabled !== true) {
    return null;
  }
  const chainRaw = routing.chain;
  const chain =
    Array.isArray(chainRaw) && chainRaw.length > 0
      ? chainRaw.map((id) => String(id).trim().toLowerCase()).filter(Boolean)
      : [...DEFAULT_SEARCH_ROUTING_CHAIN];
  const continueOn = normalizeContinueOnList(routing.continueOn, DEFAULT_SEARCH_CONTINUE_ON);
  return { chain, continueOn };
}

/** @internal */
export function resolveWebSearchRoutingConfig(config?: OpenClawConfig): {
  enabled: boolean;
  chain: string[];
  continueOn: WebToolResultState[];
} {
  const search = resolveSearchConfig(config);
  const raw = readSearchRoutingRaw(search);
  if (!raw) {
    return { enabled: false, chain: [], continueOn: [] };
  }
  return { enabled: true, ...raw };
}

export type WebSearchRoutingAttempt = {
  provider: string;
  result_state: WebToolResultState;
  tookMs?: number;
  skipped?: boolean;
  reason?: string;
  error?: string;
};

function mergeSearchRoutingMetadata(
  result: Record<string, unknown>,
  meta: {
    attempts: WebSearchRoutingAttempt[];
    selectedProvider: string;
    result_state: WebToolResultState;
  },
): Record<string, unknown> {
  return {
    ...result,
    provider: meta.selectedProvider,
    routing: {
      enabled: true,
      selectedProvider: meta.selectedProvider,
      result_state: meta.result_state,
      attempts: meta.attempts,
    },
  };
}

async function runRoutedWebSearch(
  params: RunWebSearchParams,
  routing: { chain: string[]; continueOn: WebToolResultState[] },
): Promise<{ provider: string; result: Record<string, unknown> }> {
  const search = resolveSearchConfig(params.config);
  const runtimeWebSearch = params.runtimeWebSearch ?? getActiveRuntimeWebToolsMetadata()?.search;
  const providers = sortWebSearchProvidersForAutoDetect(
    resolveRuntimeWebSearchProviders({
      config: params.config,
      bundledAllowlistCompat: true,
    }),
  ).filter(Boolean);
  if (providers.length === 0) {
    throw new Error("web_search is disabled or no provider is available.");
  }

  const attempts: WebSearchRoutingAttempt[] = [];
  let lastResult: Record<string, unknown> = { count: 0, results: [] };
  let lastState: WebToolResultState = "no_results";
  let lastProvider = "";

  for (const providerId of routing.chain) {
    const provider = providers.find((p) => p.id === providerId);
    if (!provider) {
      attempts.push({
        provider: providerId,
        result_state: "parse_error",
        skipped: true,
        reason: "provider_not_registered",
      });
      continue;
    }
    if (!hasEntryCredential(provider, params.config, search)) {
      attempts.push({
        provider: providerId,
        result_state: "http_error",
        skipped: true,
        reason: "missing_credential",
      });
      continue;
    }
    const definition = provider.createTool({
      config: params.config,
      searchConfig: search as Record<string, unknown> | undefined,
      runtimeMetadata: runtimeWebSearch,
    });
    if (!definition) {
      attempts.push({
        provider: providerId,
        result_state: "parse_error",
        skipped: true,
        reason: "tool_unavailable",
      });
      continue;
    }

    const started = Date.now();
    try {
      const result = await definition.execute(params.args);
      const state = classifyWebSearchProviderResult({
        result,
        threw: false,
        errorMessage: typeof result.error === "string" ? result.error : undefined,
      });
      lastResult = result;
      lastState = state;
      lastProvider = providerId;
      attempts.push({ provider: providerId, result_state: state, tookMs: Date.now() - started });
      if (!shouldContinueRouting(state, routing.continueOn)) {
        return {
          provider: providerId,
          result: mergeSearchRoutingMetadata(result, {
            attempts,
            selectedProvider: providerId,
            result_state: state,
          }),
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const state = classifyWebSearchProviderResult({
        threw: true,
        errorMessage: msg,
      });
      lastResult = { error: msg, count: 0, results: [] };
      lastState = state;
      lastProvider = providerId;
      attempts.push({
        provider: providerId,
        result_state: state,
        tookMs: Date.now() - started,
        error: msg,
      });
      if (!shouldContinueRouting(state, routing.continueOn)) {
        return {
          provider: providerId,
          result: mergeSearchRoutingMetadata(lastResult, {
            attempts,
            selectedProvider: providerId,
            result_state: state,
          }),
        };
      }
    }
  }

  if (!lastProvider) {
    throw new Error("web_search routing: no provider in the chain could run.");
  }

  return {
    provider: lastProvider,
    result: mergeSearchRoutingMetadata(lastResult, {
      attempts,
      selectedProvider: lastProvider,
      result_state: lastState,
    }),
  };
}

/**
 * Schema/description source for the agent tool: first runnable provider in the routing chain,
 * or the standard auto-resolved definition.
 */
export function resolveWebSearchDefinitionForToolUi(
  options?: ResolveWebSearchDefinitionParams,
): { provider: PluginWebSearchProviderEntry; definition: WebSearchProviderToolDefinition } | null {
  const search = resolveSearchConfig(options?.config);
  const routingRaw = readSearchRoutingRaw(search);
  if (!routingRaw) {
    return resolveWebSearchDefinition(options);
  }
  for (const id of routingRaw.chain) {
    const resolved = resolveWebSearchDefinition({
      ...options,
      providerId: id,
      preferRuntimeProviders: false,
      allowProviderFallback: false,
    });
    if (resolved) {
      return resolved;
    }
  }
  return resolveWebSearchDefinition(options);
}

export function resolveWebSearchDefinition(
  options?: ResolveWebSearchDefinitionParams,
): { provider: PluginWebSearchProviderEntry; definition: WebSearchProviderToolDefinition } | null {
  const search = resolveSearchConfig(options?.config);
  const runtimeWebSearch = options?.runtimeWebSearch ?? getActiveRuntimeWebToolsMetadata()?.search;
  if (!resolveWebSearchEnabled({ search, sandboxed: options?.sandboxed })) {
    return null;
  }

  const providers = sortWebSearchProvidersForAutoDetect(
    options?.preferRuntimeProviders
      ? resolveRuntimeWebSearchProviders({
          config: options?.config,
          bundledAllowlistCompat: true,
        })
      : resolvePluginWebSearchProviders({
          config: options?.config,
          bundledAllowlistCompat: true,
          origin: "bundled",
        }),
  ).filter(Boolean);
  if (providers.length === 0) {
    return null;
  }

  const providerId =
    options?.providerId ??
    runtimeWebSearch?.selectedProvider ??
    runtimeWebSearch?.providerConfigured ??
    resolveWebSearchProviderId({ config: options?.config, search, providers });
  const allowFallback = options?.allowProviderFallback !== false;
  const explicit = providers.find((entry) => entry.id === providerId);
  const provider = explicit
    ? explicit
    : allowFallback
      ? (providers.find(
          (entry) =>
            entry.id === resolveWebSearchProviderId({ config: options?.config, search, providers }),
        ) ?? providers[0])
      : null;
  if (!provider) {
    return null;
  }

  const definition = provider.createTool({
    config: options?.config,
    searchConfig: search as Record<string, unknown> | undefined,
    runtimeMetadata: runtimeWebSearch,
  });
  if (!definition) {
    return null;
  }

  return { provider, definition };
}

export async function runWebSearch(
  params: RunWebSearchParams,
): Promise<{ provider: string; result: Record<string, unknown> }> {
  const routingRaw = readSearchRoutingRaw(resolveSearchConfig(params.config));
  if (routingRaw) {
    return runRoutedWebSearch(params, routingRaw);
  }
  const resolved = resolveWebSearchDefinition({ ...params, preferRuntimeProviders: true });
  if (!resolved) {
    throw new Error("web_search is disabled or no provider is available.");
  }
  return {
    provider: resolved.provider.id,
    result: await resolved.definition.execute(params.args),
  };
}

export const __testing = {
  resolveSearchConfig,
  resolveSearchProvider: resolveWebSearchProviderId,
  resolveWebSearchProviderId,
  resolveWebSearchRoutingConfig,
};
