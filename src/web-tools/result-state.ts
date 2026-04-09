/**
 * Normalized vocabulary for web_search / web_fetch outcomes used by routing,
 * tool traces, and the log viewer. Keep in sync with gateway tool-trace types.
 */
export type WebToolResultState =
  | "results_found"
  | "no_results"
  | "http_error"
  | "blocked"
  | "parse_error";

export const WEB_TOOL_ROUTING_CONTINUE_STATES = [
  "no_results",
  "http_error",
  "blocked",
  "parse_error",
] as const satisfies readonly WebToolResultState[];

export type WebToolRoutingContinueOn = (typeof WEB_TOOL_ROUTING_CONTINUE_STATES)[number];

export function isWebToolResultState(value: string): value is WebToolResultState {
  return (
    value === "results_found" ||
    value === "no_results" ||
    value === "http_error" ||
    value === "blocked" ||
    value === "parse_error"
  );
}

export function normalizeContinueOnList(
  raw: unknown,
  fallback: WebToolResultState[],
): WebToolResultState[] {
  if (!Array.isArray(raw)) {
    return [...fallback];
  }
  const out: WebToolResultState[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") {
      continue;
    }
    const s = entry.trim().toLowerCase();
    if (isWebToolResultState(s) && !out.includes(s)) {
      out.push(s);
    }
  }
  return out.length > 0 ? out : [...fallback];
}

export function shouldContinueRouting(
  state: WebToolResultState,
  continueOn: readonly WebToolResultState[],
): boolean {
  return continueOn.includes(state);
}

function tryParseJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{")) {
    return null;
  }
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

/** Pull structured fields from a provider result object (search). */
export function extractWebSearchStructuredResult(result: Record<string, unknown>): {
  count: number;
  hasResultUrls: boolean;
  jsonStatus?: string;
  innerCount: number;
} {
  const count =
    typeof result.count === "number" && Number.isFinite(result.count)
      ? Math.max(0, Math.floor(result.count))
      : 0;
  const results = result.results;
  let hasResultUrls = false;
  if (Array.isArray(results)) {
    for (const item of results.slice(0, 10)) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const r = item as Record<string, unknown>;
      if (typeof r.url === "string" || typeof r.link === "string") {
        hasResultUrls = true;
        break;
      }
    }
  }
  const errMsg = typeof result.error === "string" ? result.error : "";
  const jsonInner = errMsg ? tryParseJsonObject(errMsg) : null;
  const innerCount =
    jsonInner && typeof jsonInner.count === "number" ? Math.max(0, Math.floor(jsonInner.count)) : 0;
  const jsonStatus =
    jsonInner && typeof jsonInner.status === "string" ? jsonInner.status.toLowerCase() : undefined;
  return { count, hasResultUrls, jsonStatus, innerCount };
}

/**
 * Classify a web_search provider result (success object or thrown error message)
 * using the same rules as tool-trace resolveWebSearchOutcome for terminal results.
 */
export function classifyWebSearchProviderResult(params: {
  result?: Record<string, unknown> | null;
  threw: boolean;
  errorMessage?: string;
  /** Trace layer passes domains extracted from structured results. */
  topDomains?: string[];
}): WebToolResultState {
  if (params.threw) {
    const msg = params.errorMessage?.toLowerCase() ?? "";
    if (
      msg.includes("403") ||
      msg.includes("404") ||
      msg.includes("forbidden") ||
      msg.includes("not found")
    ) {
      return "http_error";
    }
    if (msg.includes("parse") || msg.includes("json")) {
      return "parse_error";
    }
    if (msg.includes("blocked")) {
      return "blocked";
    }
    return "no_results";
  }

  const structured = params.result ?? {};
  const { count, hasResultUrls, jsonStatus, innerCount } =
    extractWebSearchStructuredResult(structured);
  const topD = params.topDomains?.length ?? 0;
  const hasResults = count > 0 || hasResultUrls || innerCount > 0 || topD > 0;

  if (hasResults) {
    return "results_found";
  }

  if (jsonStatus === "error") {
    const msg = (typeof structured.error === "string" ? structured.error : "").toLowerCase();
    if (
      msg.includes("403") ||
      msg.includes("404") ||
      msg.includes("forbidden") ||
      msg.includes("not found")
    ) {
      return "http_error";
    }
    if (msg.includes("parse") || msg.includes("json")) {
      return "parse_error";
    }
    return "no_results";
  }

  return "no_results";
}

/**
 * Classify a web_fetch payload (normalized local or provider shape) for routing.
 */
export function classifyWebFetchPayloadForRouting(
  payload: Record<string, unknown>,
): WebToolResultState {
  const status =
    typeof payload.status === "number" && Number.isFinite(payload.status)
      ? Math.floor(payload.status)
      : null;

  if (payload.error === true || status === 0) {
    return "http_error";
  }

  const text =
    typeof payload.text === "string"
      ? payload.text.replace(/[\s\u200b-\u200d\ufeff]/g, "").trim()
      : "";
  const okHttp = status !== null && status >= 200 && status < 300;
  const failedHttp = status !== null && status >= 400;

  if (failedHttp) {
    if (status === 404) {
      return "no_results";
    }
    return "http_error";
  }

  if (okHttp) {
    return text.length > 0 ? "results_found" : "no_results";
  }

  if (text.length > 0) {
    return "results_found";
  }

  return "no_results";
}
