import { sanitizeDiagnosticPayload } from "../agents/payload-redaction.js";
import {
  extractToolErrorMessage,
  extractToolResultText,
  sanitizeToolResult,
} from "../agents/pi-embedded-subscribe.tools.js";
import { getQueuedFileWriter, type QueuedFileWriter } from "../agents/queued-file-writer.js";
import type { OpenClawConfig } from "../config/config.js";
import { resolveStateDir } from "../config/paths.js";
import { getAgentRunContext } from "../infra/agent-events.js";
import { safeJsonStringify } from "../utils/safe-json.js";
import {
  classifyWebSearchProviderResult,
  isWebToolResultState,
} from "../web-tools/result-state.js";
import type {
  ToolTraceCandidateType,
  ToolTraceEvent,
  ToolTraceFailureClass,
  ToolTraceFieldCandidates,
  ToolTraceFieldCandidateValidation,
  ToolTraceGeographyMatch,
  ToolTraceGeographyMatchBreakdown,
  ToolTraceIdentityMatch,
  ToolTraceIdentityMatchBreakdown,
  ToolTraceInvalidCandidateValue,
  ToolTraceLifecycleStatus,
  ToolTraceOfficialSiteEvidence,
  ToolTracePredictedSourceKind,
  ToolTraceRecorder,
  ToolTraceResolvedField,
  ToolTraceResultState,
  ToolTraceRoutingAttempt,
  ToolTraceSearchCandidate,
  ToolTraceSignalName,
  ToolTraceSourceKind,
  ToolTraceTrustTier,
} from "./tool-trace-types.js";

export type {
  ToolTraceCandidateType,
  ToolTraceEvent,
  ToolTraceFailureClass,
  ToolTraceFieldCandidates,
  ToolTraceFieldCandidateValidation,
  ToolTraceGeographyMatch,
  ToolTraceGeographyMatchBreakdown,
  ToolTraceIdentityMatch,
  ToolTraceIdentityMatchBreakdown,
  ToolTraceInvalidCandidateValue,
  ToolTraceLifecycleStatus,
  ToolTraceOfficialSiteEvidence,
  ToolTracePredictedSourceKind,
  ToolTraceRecorder,
  ToolTraceResolvedField,
  ToolTraceResultState,
  ToolTraceRoutingAttempt,
  ToolTraceSearchCandidate,
  ToolTraceSignalName,
  ToolTraceSourceKind,
  ToolTraceTrustTier,
} from "./tool-trace-types.js";

const writers = new Map<string, QueuedFileWriter>();
const SUMMARY_MAX_CHARS = 400;
const INPUT_MAX_DEPTH = 4;
const INPUT_MAX_ITEMS = 20;
const SIGNAL_NAMES: ToolTraceSignalName[] = [
  "phone",
  "email",
  "license",
  "address",
  "owner_name",
  "business_name",
  "city",
];

const DIRECTORY_HOST_HINTS = [
  "manta.com",
  "yelp.com",
  "bbb.org",
  "buzzfile.com",
  "mapquest.com",
  "buildzoom.com",
  "bizapedia.com",
  "corporationwiki.com",
  "dandb.com",
  "yellowpages.com",
  "angi.com",
  "homeadvisor.com",
  "zoominfo.com",
  "datanyze.com",
  "local.yahoo.com",
];

const SOCIAL_HOST_HINTS = [
  "facebook.com",
  "linkedin.com",
  "instagram.com",
  "x.com",
  "twitter.com",
  "tiktok.com",
];

const COMMUNITY_HOST_HINTS = ["alignable.com", "houzz.com", "nextdoor.com"];

const PEOPLE_LOOKUP_HOST_HINTS = [
  "truecaller.com",
  "whitepages.com",
  "callapp.com",
  "whocallingyou.com",
  "lookup.robokiller.com",
  "uscity.net",
  "800notes.com",
  "rocketreach.co",
  "rocketreach.com",
];

/** SERP / meta-aggregator hosts (not business official sites). */
const AGGREGATOR_HOST_HINTS = [
  "google.com",
  "googleusercontent.com",
  "bing.com",
  "duckduckgo.com",
  "yahoo.com",
  "yandex.com",
  "startpage.com",
];

const NOISE_HOST_HINTS = ["spam", "malware", "phish"];

function compactText(value: string, max = SUMMARY_MAX_CHARS): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= max) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, max - 1))}…`;
}

function normalizeTraceValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    return compactText(value, SUMMARY_MAX_CHARS);
  }
  if (typeof value !== "object") {
    return value;
  }
  if (depth >= INPUT_MAX_DEPTH) {
    return "[MaxDepth]";
  }
  if (Array.isArray(value)) {
    const items = value
      .slice(0, INPUT_MAX_ITEMS)
      .map((entry) => normalizeTraceValue(entry, depth + 1));
    if (value.length > INPUT_MAX_ITEMS) {
      items.push(`[+${value.length - INPUT_MAX_ITEMS} more]`);
    }
    return items;
  }
  const record = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const keys = Object.keys(record).toSorted().slice(0, INPUT_MAX_ITEMS);
  for (const key of keys) {
    out[key] = normalizeTraceValue(record[key], depth + 1);
  }
  if (Object.keys(record).length > keys.length) {
    out.__truncated_keys = Object.keys(record).length - keys.length;
  }
  return out;
}

function readToolStatus(value: unknown): string | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const details = (value as Record<string, unknown>).details;
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return undefined;
  }
  const status = (details as Record<string, unknown>).status;
  return typeof status === "string" && status.trim() ? status.trim().toLowerCase() : undefined;
}

function classifyErrorType(params: {
  status?: string;
  errorMessage?: string;
  isError?: boolean;
}): string | null {
  const normalizedStatus = params.status?.trim().toLowerCase();
  if (normalizedStatus === "approval-pending") {
    return "approval_pending";
  }
  if (normalizedStatus === "approval-unavailable") {
    return "approval_unavailable";
  }
  if (normalizedStatus && normalizedStatus !== "completed" && normalizedStatus !== "ok") {
    return normalizedStatus.replace(/[^a-z0-9]+/g, "_");
  }
  const message = params.errorMessage?.trim().toLowerCase() ?? "";
  if (!message) {
    return params.isError ? "tool_error" : null;
  }
  if (message.includes("403") || message.includes("forbidden")) {
    return "forbidden";
  }
  if (message.includes("404") || message.includes("not found")) {
    return "not_found";
  }
  if (message.includes("timeout") || message.includes("timed out")) {
    return "timeout";
  }
  if (message.includes("blocked")) {
    return "blocked";
  }
  if (message.includes("denied")) {
    return "denied";
  }
  return "tool_error";
}

function summarizeToolResult(result: unknown): string | null {
  const sanitized = sanitizeToolResult(result);
  const text = extractToolResultText(sanitized);
  if (text?.trim()) {
    return compactText(text);
  }
  const serialized = safeJsonStringify(normalizeTraceValue(sanitizeDiagnosticPayload(sanitized)));
  if (!serialized || serialized === "{}" || serialized === "null") {
    return null;
  }
  return compactText(serialized);
}

function computeSummaryTruncation(
  rawText: string | null,
  summary: string | null,
): {
  truncated: boolean;
  truncation_ratio: number | null;
  important_sections_removed: string[] | null;
} {
  if (!rawText?.trim() || !summary) {
    return { truncated: false, truncation_ratio: null, important_sections_removed: null };
  }
  const oneLineRaw = rawText.replace(/\s+/g, " ").trim();
  if (oneLineRaw.length <= SUMMARY_MAX_CHARS) {
    return { truncated: false, truncation_ratio: null, important_sections_removed: null };
  }
  const ratio = summary.endsWith("…") ? Math.min(1, SUMMARY_MAX_CHARS / oneLineRaw.length) : 1;
  const removed: string[] = [];
  if (oneLineRaw.length > SUMMARY_MAX_CHARS && !summary.includes("routing")) {
    removed.push("full_tool_payload");
  }
  return {
    truncated: true,
    truncation_ratio: ratio,
    important_sections_removed: removed.length ? removed : ["tail_content"],
  };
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

/** Pull structured JSON from tool result text or details. */
function extractStructuredPayload(result: unknown): Record<string, unknown> | null {
  if (!result || typeof result !== "object") {
    return null;
  }
  const record = result as Record<string, unknown>;
  const details = record.details;
  if (details && typeof details === "object" && !Array.isArray(details)) {
    const d = details as Record<string, unknown>;
    if (
      typeof d.query === "string" ||
      typeof d.count === "number" ||
      typeof d.url === "string" ||
      typeof d.finalUrl === "string" ||
      typeof d.status === "number" ||
      typeof d.provider === "string" ||
      typeof d.extractor === "string" ||
      typeof d.targetId === "string" ||
      typeof d.title === "string" ||
      Array.isArray(d.tabs) ||
      (typeof d.routing === "object" && d.routing !== null)
    ) {
      return d;
    }
  }
  const text = extractToolResultText(sanitizeToolResult(result));
  if (text) {
    const fromText = tryParseJsonObject(text);
    if (fromText) {
      return fromText;
    }
  }
  return null;
}

function extractRoutingAttempts(rawResult: unknown): ToolTraceRoutingAttempt[] | null {
  const structured = extractStructuredPayload(rawResult);
  if (!structured) {
    return null;
  }
  const routing = structured.routing;
  if (!routing || typeof routing !== "object" || Array.isArray(routing)) {
    return null;
  }
  const attempts = (routing as { attempts?: unknown }).attempts;
  if (!Array.isArray(attempts)) {
    return null;
  }
  const base: ToolTraceRoutingAttempt[] = [];
  for (const entry of attempts) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const rec = entry as Record<string, unknown>;
    const provider = typeof rec.provider === "string" ? rec.provider : "";
    const rsRaw = typeof rec.result_state === "string" ? rec.result_state.trim().toLowerCase() : "";
    if (!provider || !isWebToolResultState(rsRaw)) {
      continue;
    }
    const row: ToolTraceRoutingAttempt = {
      provider,
      result_state: rsRaw,
      ...(rec.skipped === true ? { skipped: true } : {}),
    };
    base.push(row);
  }
  if (base.length === 0) {
    return null;
  }
  return base.map((row, index) => {
    const prev = index > 0 ? base[index - 1] : null;
    return {
      ...row,
      from_provider: prev?.provider ?? null,
      to_provider: row.provider,
      escalation_trigger: prev?.result_state ?? null,
      escalation_outcome: row.result_state,
    };
  });
}

function hostnameFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

/** Lowercase host without protocol, `www`, or trailing slash (SpecBuilder canonical identity). */
export function canonicalizeDomain(urlOrHost: string | null | undefined): string | null {
  if (!urlOrHost || typeof urlOrHost !== "string") {
    return null;
  }
  const trimmed = urlOrHost.trim();
  if (!trimmed) {
    return null;
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    let host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (host.endsWith("/")) {
      host = host.slice(0, -1);
    }
    return host || null;
  } catch {
    const noProto =
      trimmed
        .replace(/^https?:\/\//i, "")
        .replace(/^www\./, "")
        .split("/")[0]
        ?.toLowerCase() ?? "";
    return noProto.replace(/\/$/, "") || null;
  }
}

function predictSourceKindForSearch(host: string | null): ToolTracePredictedSourceKind {
  if (!host) {
    return "noise";
  }
  const lower = host.toLowerCase();
  if (NOISE_HOST_HINTS.some((h) => lower.includes(h))) {
    return "noise";
  }
  if (AGGREGATOR_HOST_HINTS.some((h) => lower.includes(h.replace("www.", "")))) {
    return "aggregator";
  }
  const base = classifySourceKind(host);
  if (base === "government") {
    return "official_site";
  }
  if (base === "directory") {
    return "directory";
  }
  if (base === "social") {
    return "social";
  }
  if (base === "community") {
    return "community";
  }
  return "official_site";
}

function buildClassificationReason(
  host: string | null,
  predicted: ToolTracePredictedSourceKind,
): string {
  if (!host) {
    return "missing_host";
  }
  const lower = host.toLowerCase();
  if (predicted === "aggregator") {
    return "host_matches_search_aggregator_pattern";
  }
  if (predicted === "noise") {
    return "host_matches_noise_heuristic";
  }
  if (DIRECTORY_HOST_HINTS.some((h) => lower.includes(h.replace("www.", "")))) {
    return "host_matches_directory_hint_list";
  }
  if (SOCIAL_HOST_HINTS.some((h) => lower.includes(h.replace("www.", "")))) {
    return "host_matches_social_hint_list";
  }
  if (COMMUNITY_HOST_HINTS.some((h) => lower.includes(h.replace("www.", "")))) {
    return "host_matches_community_hint_list";
  }
  if (PEOPLE_LOOKUP_HOST_HINTS.some((h) => lower.includes(h.replace("www.", "")))) {
    return "host_matches_people_lookup_hint_list";
  }
  if (lower.endsWith(".gov") || lower.includes(".gov.")) {
    return "government_tld_or_subdomain";
  }
  return "defaulted_to_official_site_no_directory_match";
}

function normalizeUniqueStrings(values: Iterable<string>): string[] {
  return Array.from(
    new Set(
      Array.from(values)
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );
}

function classifySourceKind(host: string | null): ToolTraceSourceKind {
  if (!host) {
    return "unknown";
  }
  const lower = host.toLowerCase();
  if (lower.endsWith(".gov") || lower.endsWith(".gov.uk") || lower.includes(".gov.")) {
    return "government";
  }
  if (DIRECTORY_HOST_HINTS.some((hint) => lower.includes(hint.replace("www.", "")))) {
    return "directory";
  }
  if (SOCIAL_HOST_HINTS.some((hint) => lower.includes(hint.replace("www.", "")))) {
    return "social";
  }
  if (COMMUNITY_HOST_HINTS.some((hint) => lower.includes(hint.replace("www.", "")))) {
    return "community";
  }
  if (PEOPLE_LOOKUP_HOST_HINTS.some((hint) => lower.includes(hint.replace("www.", "")))) {
    return "community";
  }
  return "official_site";
}

function classifyCandidateType(host: string | null): ToolTraceCandidateType {
  if (host) {
    const lower = host.toLowerCase();
    if (PEOPLE_LOOKUP_HOST_HINTS.some((hint) => lower.includes(hint.replace("www.", "")))) {
      return "people_lookup";
    }
  }
  const sourceKind = classifySourceKind(host);
  if (sourceKind === "official_site") {
    return "official_site";
  }
  if (sourceKind === "directory") {
    return "directory";
  }
  if (sourceKind === "social") {
    return "social_profile";
  }
  if (sourceKind === "community") {
    return "community_profile";
  }
  return "unknown";
}

function classifyTrustTier(sourceKind: ToolTraceSourceKind): ToolTraceTrustTier {
  if (sourceKind === "official_site" || sourceKind === "government") {
    return "high";
  }
  if (sourceKind === "unknown") {
    return "medium";
  }
  return "low";
}

function buildOfficialSiteEvidence(params: {
  host: string | null;
  bodyText: string;
  sourceKind: ToolTraceSourceKind;
  query?: string;
}): ToolTraceOfficialSiteEvidence | null {
  if (params.sourceKind !== "official_site" && params.sourceKind !== "government") {
    return null;
  }
  const host = (params.host ?? "").toLowerCase();
  const body = params.bodyText.toLowerCase();
  const qTokens = tokenizeIdentityTerms(params.query ?? "");
  const domainBrand =
    qTokens.length > 0
      ? qTokens.some((t) => t.length >= 3 && (host.includes(t) || body.includes(t)))
      : false;
  const businessNameMatch =
    /\b(?:business name|company)\s*[:-]/i.test(params.bodyText) ||
    extractObservedBusinessNames(params.bodyText).length > 0;
  const contactSignalPresent = /\b(contact|call|email|phone|tel)\b/i.test(params.bodyText);
  const addressSignalPresent = /\b\d{1,6}\s+\w+\s+(?:st|street|ave|dr|drive|rd|road)\b/i.test(
    params.bodyText,
  );
  const selfBranded = businessNameMatch || domainBrand;
  const directoryPatternAbsent = !DIRECTORY_HOST_HINTS.some((h) =>
    host.includes(h.replace("www.", "")),
  );

  return {
    domain_brand_match: domainBrand,
    business_name_match: businessNameMatch,
    contact_signal_present: contactSignalPresent,
    address_signal_present: addressSignalPresent,
    self_branded_content_present: selfBranded,
    directory_pattern_absent: directoryPatternAbsent,
  };
}

function tokenizeIdentityTerms(text: string): string[] {
  return normalizeUniqueStrings(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(
        (term) =>
          term.length >= 3 &&
          ![
            "the",
            "and",
            "for",
            "with",
            "from",
            "inc",
            "llc",
            "corp",
            "co",
            "company",
            "contractor",
            "construction",
            "builders",
            "building",
            "search",
            "website",
            "email",
            "phone",
            "official",
          ].includes(term),
      ),
  );
}

function extractObservedBusinessNames(bodyText: string): string[] {
  const names = collectMatches(
    bodyText,
    /\b(?:business name|company|contractor)\s*[:-]\s*([A-Z0-9][A-Z0-9 '&+.-]{2,80})/gi,
    (value) => value.trim(),
  );
  return normalizeUniqueStrings(names);
}

function normalizeBusinessNameToken(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildIdentityMatchBreakdown(params: {
  query?: string;
  host?: string | null;
  bodyText?: string;
  sourceKind: ToolTraceSourceKind;
}): ToolTraceIdentityMatchBreakdown {
  const queryTerms = tokenizeIdentityTerms(params.query ?? "");
  const combined = `${params.host ?? ""} ${params.bodyText ?? ""}`.toLowerCase();
  const matchedTerms = queryTerms.filter((term) => combined.includes(term));
  const matches = matchedTerms.length;
  const observed = extractObservedBusinessNames(params.bodyText ?? "");
  const normQuery = normalizeBusinessNameToken(params.query ?? "");
  const normObserved = observed.map((n) => normalizeBusinessNameToken(n)).filter(Boolean);
  const nameExact =
    normObserved.length > 0 && normQuery.length > 0
      ? normObserved.some((n) => n.length >= 4 && (normQuery.includes(n) || n.includes(normQuery)))
      : false;
  const namePartial = matches >= 1 || nameExact;
  const licenseMatch =
    /\b(?:license|lic\.?)\b/i.test(params.bodyText ?? "") &&
    /\b[A-Z0-9-]{5,12}\b/.test(params.bodyText ?? "");
  const phoneMatch = /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(params.bodyText ?? "");
  const addressMatch =
    /\b\d{1,6}\s+[A-Z0-9][A-Z0-9\s.#-]{3,40}\b(?:st|street|ave|avenue|rd|road|dr|drive)\b/i.test(
      params.bodyText ?? "",
    );

  let label: ToolTraceIdentityMatch = "mismatch";
  if (matches >= 2 || nameExact) {
    label = "exact";
  } else if (
    matches === 1 ||
    params.sourceKind === "official_site" ||
    params.sourceKind === "government" ||
    namePartial
  ) {
    label = "partial";
  } else if (
    params.sourceKind === "directory" ||
    params.sourceKind === "social" ||
    params.sourceKind === "community"
  ) {
    label = "weak";
  }

  let reason = "no_query_term_overlap";
  if (label === "exact") {
    reason =
      matches >= 2
        ? "multiple_query_terms_matched_in_page_or_host"
        : "strong_name_or_token_overlap";
  } else if (label === "partial") {
    reason = "single_token_or_official_context";
  } else if (label === "weak") {
    reason = "directory_or_social_context_only";
  }

  return {
    label,
    observed_business_names: observed,
    normalized_business_name: normObserved[0] ?? null,
    identity_match_reason: reason,
    identity_match_components: {
      name_exact: nameExact,
      name_partial: namePartial,
      license_match: licenseMatch,
      phone_match: phoneMatch,
      address_match: addressMatch,
    },
  };
}

function _classifyIdentityMatch(params: {
  query?: string;
  host?: string | null;
  bodyText?: string;
  sourceKind: ToolTraceSourceKind;
}): ToolTraceIdentityMatch {
  return buildIdentityMatchBreakdown(params).label;
}

function extractCityStateFromQuery(query: string): { cities: string[]; states: string[] } {
  const q = query.toLowerCase();
  const stateMatches = q.match(/\b([a-z]{2}|california|texas|new york|florida)\b/g) ?? [];
  const cityMatches =
    q.match(
      /\b(redwood city|san mateo|brisbane|daly city|south san francisco|san francisco|los angeles|san jose|oakland)\b/g,
    ) ?? [];
  return { cities: [...new Set(cityMatches)], states: [...new Set(stateMatches)] };
}

function extractCityStateFromBody(body: string): { cities: string[]; states: string[] } {
  const stateMatches = body.match(/\b([a-z]{2}|california|texas|new york|florida)\b/g) ?? [];
  const cityMatches =
    body.match(
      /\b(redwood city|san mateo|brisbane|daly city|south san francisco|san francisco|los angeles|san jose|oakland)\b/g,
    ) ?? [];
  return { cities: [...new Set(cityMatches)], states: [...new Set(stateMatches)] };
}

function buildGeographyMatchBreakdown(params: {
  query?: string;
  bodyText?: string;
  sourceKind: ToolTraceSourceKind;
}): ToolTraceGeographyMatchBreakdown {
  const query = params.query ?? "";
  const body = (params.bodyText ?? "").toLowerCase();
  const qLower = query.toLowerCase();
  const fromQuery = extractCityStateFromQuery(query);
  const fromBody = extractCityStateFromBody(body);
  const geoTerms = [...fromQuery.states, ...fromQuery.cities];
  const overlap = geoTerms.filter((term) => body.includes(term.toLowerCase())).length;
  let label: ToolTraceGeographyMatch = "mismatch";
  if (overlap >= 2) {
    label = "exact";
  } else if (
    overlap >= 1 ||
    params.sourceKind === "official_site" ||
    params.sourceKind === "government"
  ) {
    label = "partial";
  }
  let reason = "no_geo_terms_from_query_matched_body";
  if (label === "exact") {
    reason = "multiple_geo_terms_from_query_found_in_body";
  } else if (label === "partial") {
    reason =
      overlap >= 1 ? "single_geo_term_matched" : "official_or_government_context_assumed_partial";
  }

  const inputCityMatch = qLower.match(
    /\b(redwood city|san mateo|brisbane|daly city|south san francisco|san francisco|los angeles|san jose|oakland)\b/,
  );
  const inputStateMatch = qLower.match(/\b([a-z]{2})\b/i);

  return {
    label,
    input_city: inputCityMatch?.[1] ?? fromQuery.cities[0] ?? null,
    input_state: inputStateMatch?.[1]?.toLowerCase() ?? fromQuery.states[0] ?? null,
    observed_city_values: fromBody.cities,
    observed_state_values: fromBody.states,
    geography_match_reason: reason,
  };
}

function _classifyGeographyMatch(params: {
  query?: string;
  bodyText?: string;
  sourceKind: ToolTraceSourceKind;
}): ToolTraceGeographyMatch {
  return buildGeographyMatchBreakdown(params).label;
}

function strengthenConfirmedOfficialSiteMatches(params: {
  sourceKind: ToolTraceSourceKind;
  usableForFields: Array<
    Extract<ToolTraceResolvedField, "official_website" | "email" | "phone" | "contact_name">
  >;
  identityMatch: ToolTraceIdentityMatch;
  geographyMatch: ToolTraceGeographyMatch;
  identityBreakdown?: ToolTraceIdentityMatchBreakdown | null;
  geographyBreakdown?: ToolTraceGeographyMatchBreakdown | null;
}): {
  identityMatch: ToolTraceIdentityMatch;
  geographyMatch: ToolTraceGeographyMatch;
  identityBreakdown: ToolTraceIdentityMatchBreakdown | null;
  geographyBreakdown: ToolTraceGeographyMatchBreakdown | null;
} {
  const confirmedOfficialSite =
    (params.sourceKind === "official_site" || params.sourceKind === "government") &&
    params.usableForFields.includes("official_website");
  if (!confirmedOfficialSite) {
    return {
      identityMatch: params.identityMatch,
      geographyMatch: params.geographyMatch,
      identityBreakdown: params.identityBreakdown ?? null,
      geographyBreakdown: params.geographyBreakdown ?? null,
    };
  }
  const idBreak: ToolTraceIdentityMatchBreakdown | null = params.identityBreakdown
    ? {
        ...params.identityBreakdown,
        label: "exact",
        identity_match_reason: "confirmed_official_website_signal",
      }
    : null;
  const geoBreak: ToolTraceGeographyMatchBreakdown | null = params.geographyBreakdown
    ? {
        ...params.geographyBreakdown,
        label: params.geographyMatch === "mismatch" ? "partial" : params.geographyBreakdown.label,
        geography_match_reason:
          params.geographyMatch === "mismatch"
            ? "bumped_to_partial_with_confirmed_official_site"
            : params.geographyBreakdown.geography_match_reason,
      }
    : null;
  return {
    identityMatch: "exact",
    geographyMatch: params.geographyMatch === "mismatch" ? "partial" : params.geographyMatch,
    identityBreakdown: idBreak,
    geographyBreakdown: geoBreak,
  };
}

function collectMatches(
  text: string,
  regex: RegExp,
  normalize?: (value: string) => string | null,
): string[] {
  const matches: string[] = [];
  for (const match of text.matchAll(regex)) {
    const raw = match[1] ?? match[0] ?? "";
    const value = normalize ? normalize(raw) : raw.trim();
    if (value) {
      matches.push(value);
    }
  }
  return normalizeUniqueStrings(matches);
}

function normalizePhoneCandidate(value: string): string | null {
  const digits = value.replace(/\D+/g, "");
  const normalized = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (normalized.length !== 10) {
    return null;
  }
  return `(${normalized.slice(0, 3)}) ${normalized.slice(3, 6)} ${normalized.slice(6)}`;
}

function extractSignalCandidates(params: {
  bodyText: string;
  sourceUrl: string | null;
  sourceKind: ToolTraceSourceKind;
}): {
  signalsFound: ToolTraceSignalName[];
  signalsMissing: ToolTraceSignalName[];
  usableForFields: Array<
    Extract<ToolTraceResolvedField, "official_website" | "email" | "phone" | "contact_name">
  >;
  fieldCandidates: ToolTraceFieldCandidates | null;
  invalid_candidate_values: ToolTraceInvalidCandidateValue[];
  field_candidate_validations: ToolTraceFieldCandidateValidation[];
  field_noise_flags: string[];
  noise_detected: boolean;
  parse_artifact_detected: boolean;
} {
  const bodyText = params.bodyText;
  const fieldCandidates: ToolTraceFieldCandidates = {};
  const invalid_candidate_values: ToolTraceInvalidCandidateValue[] = [];
  const field_candidate_validations: ToolTraceFieldCandidateValidation[] = [];
  const field_noise_flags: string[] = [];
  let parse_artifact_detected = false;
  if (/\{\s*"[a-z_]+"\s*:/i.test(bodyText) || bodyText.includes("__proto__")) {
    parse_artifact_detected = true;
  }

  const canonicalOfficialWebsite =
    params.sourceKind === "official_site" && params.sourceUrl
      ? (() => {
          const host = hostnameFromUrl(params.sourceUrl ?? "");
          return host ? `https://${host}/` : params.sourceUrl;
        })()
      : null;
  const officialWebsite =
    params.sourceKind === "official_site" && canonicalOfficialWebsite
      ? [canonicalOfficialWebsite]
      : undefined;
  if (officialWebsite?.length) {
    fieldCandidates.official_website = officialWebsite;
  }
  const rawPhoneMatches = [
    ...bodyText.matchAll(/(\+?1?[\s.(-]*\d{3}[\s.)-]*\d{3}[\s.-]*\d{4})/g),
  ].map((m) => m[1] ?? m[0]);
  const phones: string[] = [];
  for (const raw of rawPhoneMatches) {
    const normalized = normalizePhoneCandidate(raw);
    if (normalized) {
      phones.push(normalized);
      field_candidate_validations.push({
        value: normalized,
        field: "phone",
        is_valid: true,
        validation_reason: null,
      });
    } else {
      invalid_candidate_values.push({
        value: raw.trim(),
        field: "phone",
        invalid_reason: "not_10_digit_us_phone",
      });
      field_candidate_validations.push({
        value: raw.trim(),
        field: "phone",
        is_valid: false,
        validation_reason: "not_10_digit_us_phone",
      });
    }
  }
  if (phones.length) {
    fieldCandidates.phone = normalizeUniqueStrings(phones);
  }

  const emails = collectMatches(
    bodyText,
    /\b([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\b/gi,
    (value) => value.toLowerCase(),
  );
  for (const e of emails) {
    field_candidate_validations.push({
      value: e,
      field: "email",
      is_valid: true,
      validation_reason: null,
    });
  }
  if (emails.length) {
    fieldCandidates.email = emails;
  }

  const licenseRaw = [
    ...bodyText.matchAll(
      /\b(?:license|lic(?:ense)?\.?)\s*(?:number|no\.?|#)?\s*[:#-]?\s*([A-Z0-9-]{1,12})\b/gi,
    ),
  ];
  const licenses: string[] = [];
  for (const m of licenseRaw) {
    const token = (m[1] ?? "").trim();
    if (token.length >= 5) {
      licenses.push(token);
      field_candidate_validations.push({
        value: token,
        field: "license",
        is_valid: true,
        validation_reason: null,
      });
    } else if (token.length > 0) {
      invalid_candidate_values.push({
        value: token,
        field: "license",
        invalid_reason: "license_fragment_too_short",
      });
      field_candidate_validations.push({
        value: token,
        field: "license",
        is_valid: false,
        validation_reason: "license_fragment_too_short",
      });
      field_noise_flags.push("invalid_license_fragment");
    }
  }
  if (licenses.length) {
    fieldCandidates.license = licenses;
  }

  const addresses = collectMatches(
    bodyText,
    /\b(\d{1,6}\s+[A-Z0-9][A-Z0-9\s.#-]{3,80}\b(?:st|street|ave|avenue|rd|road|dr|drive|way|blvd|lane|ln|ct|court)\b(?:\s+(?:ste|suite|unit|#)\s*[A-Z0-9-]+)?)\b/gi,
  );
  for (const addr of addresses) {
    let valid = true;
    let reason: string | null = null;
    if (/\breviews?\b/i.test(addr) || /\d+\s*Reviews?\s*-/i.test(addr)) {
      valid = false;
      reason = "review_text_in_address";
      invalid_candidate_values.push({
        value: addr,
        field: "address",
        invalid_reason: "review_text_in_address",
      });
      field_noise_flags.push("review_text_in_address");
    }
    field_candidate_validations.push({
      value: addr,
      field: "address",
      is_valid: valid,
      validation_reason: reason,
    });
  }
  if (addresses.length) {
    fieldCandidates.address = addresses;
  }

  const owners = collectMatches(
    bodyText,
    /\b(?:owner|license holder|principal|president|ceo|founder|contact)\s*[:-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})/gi,
  );
  if (owners.length) {
    fieldCandidates.owner_name = owners;
    fieldCandidates.contact_name = owners;
  }
  const cities = collectMatches(
    bodyText,
    /\b(redwood city|san mateo|brisbane|daly city|south san francisco|san francisco|los angeles|san jose|oakland)\b/gi,
    (value) => value.toLowerCase(),
  );
  if (cities.length) {
    fieldCandidates.city = cities;
  }
  const businessNames = collectMatches(
    bodyText,
    /\b(?:business name|company|contractor)\s*[:-]\s*([A-Z0-9][A-Z0-9 '&+.-]{2,80})/gi,
    (value) => value.trim(),
  );
  if (businessNames.length) {
    fieldCandidates.business_name = businessNames;
  }

  const signalsFound = SIGNAL_NAMES.filter(
    (signal) => Array.isArray(fieldCandidates[signal]) && fieldCandidates[signal].length > 0,
  );
  const signalsMissing = SIGNAL_NAMES.filter((signal) => !signalsFound.includes(signal));
  const usableForFields: Array<
    Extract<ToolTraceResolvedField, "official_website" | "email" | "phone" | "contact_name">
  > = [];
  if (fieldCandidates.official_website?.length) {
    usableForFields.push("official_website");
  }
  if (fieldCandidates.email?.length) {
    usableForFields.push("email");
  }
  if (fieldCandidates.phone?.length) {
    usableForFields.push("phone");
  }
  if (fieldCandidates.contact_name?.length || fieldCandidates.owner_name?.length) {
    usableForFields.push("contact_name");
  }

  const noise_detected =
    field_noise_flags.length > 0 ||
    invalid_candidate_values.length > 3 ||
    (params.sourceKind !== "official_site" && signalsFound.length === 0 && bodyText.length > 400);

  return {
    signalsFound,
    signalsMissing,
    usableForFields,
    fieldCandidates: Object.keys(fieldCandidates).length > 0 ? fieldCandidates : null,
    invalid_candidate_values,
    field_candidate_validations,
    field_noise_flags,
    noise_detected,
    parse_artifact_detected,
  };
}

function normalizeRoutingChain(rawResult: unknown): {
  providerUsed: string | null;
  providerChainAttempted: string[] | null;
} {
  const structured = extractStructuredPayload(rawResult);
  const providerUsed =
    typeof structured?.routing === "object" &&
    structured.routing &&
    !Array.isArray(structured.routing) &&
    typeof (structured.routing as { selectedProvider?: unknown }).selectedProvider === "string"
      ? (structured.routing as { selectedProvider: string }).selectedProvider || null
      : typeof structured?.provider === "string"
        ? structured.provider
        : null;
  const attempts = extractRoutingAttempts(rawResult);
  return {
    providerUsed: providerUsed?.trim() || null,
    providerChainAttempted: attempts
      ? normalizeUniqueStrings(attempts.map((entry) => entry.provider))
      : null,
  };
}

export function classifyQueryPattern(query: string | undefined): string | null {
  if (!query || typeof query !== "string") {
    return null;
  }
  const q = query.toLowerCase();
  const hasLicense = /\b(cslb|license|lic)\b/i.test(q);
  const hasPhone =
    /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(q) || /\(\d{3}\)\s*\d{3}[-.\s]?\d{4}/.test(q);
  const hasEmail = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(q);
  const hasAddress =
    /\d+\s+[\w\s]+(?:st|street|ave|avenue|rd|road|dr|drive|way|blvd|ln|lane)\b/i.test(q);
  const hasOwner = /\b(owner|principal|president|ceo|founder|contact)\b/i.test(q);
  const hasWebsite = /\b(website|site|homepage|official)\b/i.test(q);
  const hasCity = /\b(redwood|daly|san francisco|los angeles|san jose|oakland|san mateo)\b/i.test(
    q,
  );
  const hasName = /\b[a-z]{3,}\s+[a-z]{3,}\b/i.test(q);

  if (hasLicense && hasName) {
    return "license_plus_name";
  }
  if (hasPhone) {
    return "phone_lookup";
  }
  if (hasAddress && hasName) {
    return "address_plus_name";
  }
  if (hasName && hasOwner) {
    return "name_plus_owner";
  }
  if (hasName && hasEmail) {
    return "name_plus_email";
  }
  if (hasName && hasWebsite) {
    return "name_plus_website";
  }
  if (hasName && hasCity) {
    return "name_plus_city";
  }
  if (hasName) {
    return "name_plus_website";
  }
  if (hasAddress) {
    return "address_plus_name";
  }
  if (hasEmail) {
    return "name_plus_email";
  }
  return "phone_lookup";
}

type WebSearchExtract = {
  provider: string | null;
  count: number;
  topDomains: string[];
  search_candidates: ToolTraceSearchCandidate[] | null;
  discovered_by_query: string | null;
};

function extractWebSearchFields(result: unknown, input: unknown): WebSearchExtract {
  const structured = extractStructuredPayload(result);
  let provider: string | null = null;
  let count = 0;
  const domains: string[] = [];
  const searchCandidates: ToolTraceSearchCandidate[] = [];
  const discoveredByQuery =
    structured && typeof structured.query === "string" && structured.query.trim()
      ? structured.query.trim()
      : (readQueryFromInput(input) ?? null);

  if (structured) {
    const p = structured.provider;
    if (typeof p === "string" && p.trim()) {
      provider = p.trim().toLowerCase();
    }
    const c = structured.count;
    if (typeof c === "number" && Number.isFinite(c)) {
      count = Math.max(0, Math.floor(c));
    }
    const results = structured.results;
    if (Array.isArray(results)) {
      const qp = classifyQueryPattern(discoveredByQuery ?? undefined);
      let rank = 0;
      for (const item of results.slice(0, 20)) {
        if (!item || typeof item !== "object") {
          continue;
        }
        const r = item as Record<string, unknown>;
        const url = typeof r.url === "string" ? r.url : typeof r.link === "string" ? r.link : "";
        if (!url.trim()) {
          continue;
        }
        rank += 1;
        const h = hostnameFromUrl(url);
        const predictedKind = predictSourceKindForSearch(h);
        const predictedType = classifyCandidateType(h);
        const canon = canonicalizeDomain(url) ?? h?.toLowerCase() ?? "";
        const title =
          typeof r.title === "string"
            ? r.title
            : typeof r.name === "string"
              ? r.name
              : typeof r.snippet === "string"
                ? r.snippet.slice(0, 120)
                : null;
        const snippet =
          typeof r.snippet === "string"
            ? r.snippet
            : typeof r.description === "string"
              ? r.description
              : null;
        searchCandidates.push({
          url,
          domain: h ?? canon,
          canonical_domain: canon || (h ?? ""),
          title,
          rank,
          snippet,
          query_pattern: qp,
          discovered_by_query: discoveredByQuery,
          predicted_source_kind: predictedKind,
          predicted_candidate_type: predictedType,
          classification_reason: buildClassificationReason(h, predictedKind),
        });
        if (h) {
          domains.push(h);
        }
      }
    }
  }

  return {
    provider,
    count,
    topDomains: [...new Set(domains)].slice(0, 5),
    search_candidates: searchCandidates.length > 0 ? searchCandidates : null,
    discovered_by_query: discoveredByQuery,
  };
}

function deriveFetchReasonCodes(params: {
  fetchUrl: string | null;
  cachedCandidates: ToolTraceSearchCandidate[];
  input: unknown;
}): string[] | null {
  const { fetchUrl, cachedCandidates, input } = params;
  if (!fetchUrl) {
    return null;
  }
  const canon = canonicalizeDomain(fetchUrl);
  if (!canon) {
    return ["unparseable_url"];
  }
  const codes = new Set<string>();
  const match = cachedCandidates.find((c) => c.canonical_domain === canon);
  const query = readQueryFromInput(input)?.toLowerCase() ?? "";
  const qTokens = tokenizeIdentityTerms(query);

  if (match) {
    if (match.rank <= 3) {
      codes.add("high_search_rank");
    } else if (match.rank <= 10) {
      codes.add("mid_search_rank");
    }
    if (match.predicted_source_kind === "official_site") {
      codes.add("official_domain_pattern");
    }
    if (match.predicted_source_kind === "directory") {
      codes.add("directory_fallback");
    }
    if (match.predicted_source_kind === "aggregator") {
      codes.add("aggregator_serp_row");
    }
    if (qTokens.some((t) => t.length >= 4 && match.domain.toLowerCase().includes(t))) {
      codes.add("exact_name_match");
    }
  } else {
    codes.add("not_in_recent_search_results");
    if (qTokens.some((t) => t.length >= 4 && canon.includes(t))) {
      codes.add("query_term_in_domain");
    }
  }

  if (/\b\d{1,6}\s+[a-z]/i.test(query) && canon) {
    codes.add("address_or_location_query_context");
  }
  if (/\b(license|lic|cslb)\b/i.test(query)) {
    codes.add("license_match");
  }
  if (/\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(query)) {
    codes.add("phone_match");
  }

  return codes.size > 0 ? [...codes] : null;
}

type WebFetchExtract = {
  httpStatus: number | null;
  sourceUrl: string | null;
  domain: string | null;
  canonical_domain: string | null;
  candidateType: ToolTraceCandidateType;
  sourceKind: ToolTraceSourceKind;
  trustTier: ToolTraceTrustTier;
  identityMatch: ToolTraceIdentityMatch;
  geographyMatch: ToolTraceGeographyMatch;
  identity_match_breakdown: ToolTraceIdentityMatchBreakdown | null;
  geography_match_breakdown: ToolTraceGeographyMatchBreakdown | null;
  official_site_evidence: ToolTraceOfficialSiteEvidence | null;
  providerUsed: string | null;
  providerChainAttempted: string[] | null;
  extractorUsed: string | null;
  extractorChainAttempted: string[] | null;
  signalsFound: ToolTraceSignalName[];
  signalsMissing: ToolTraceSignalName[];
  usableForFields: Array<
    Extract<ToolTraceResolvedField, "official_website" | "email" | "phone" | "contact_name">
  >;
  fieldCandidates: ToolTraceFieldCandidates | null;
  invalid_candidate_values: ToolTraceInvalidCandidateValue[];
  field_candidate_validations: ToolTraceFieldCandidateValidation[];
  field_noise_flags: string[];
  noise_detected: boolean;
  parse_artifact_detected: boolean;
  extraction_confidence: number | null;
  completeness_score: number | null;
};

function extractWebFetchFields(result: unknown, input: unknown): WebFetchExtract {
  const structured = extractStructuredPayload(result);
  let httpStatus: number | null = null;
  let url = "";

  if (structured) {
    const s = structured.status;
    if (typeof s === "number" && Number.isFinite(s)) {
      httpStatus = Math.floor(s);
    }
    const u = structured.url ?? structured.finalUrl;
    if (typeof u === "string") {
      url = u;
    }
  }

  if (!url && input && typeof input === "object" && !Array.isArray(input)) {
    const u = (input as Record<string, unknown>).url;
    if (typeof u === "string") {
      url = u;
    }
  }

  const domain = hostnameFromUrl(url);
  const canonical_domain = canonicalizeDomain(url);
  const sourceKind = classifySourceKind(domain);
  const bodyText = extractToolResultText(sanitizeToolResult(result))?.trim() ?? "";
  const routing = normalizeRoutingChain(result);
  const extractorUsed =
    typeof structured?.extractor === "string" && structured.extractor.trim()
      ? structured.extractor.trim().toLowerCase()
      : routing.providerUsed;
  const query = readQueryFromInput(input);
  const identityBreakdown = buildIdentityMatchBreakdown({
    query,
    host: domain,
    bodyText,
    sourceKind,
  });
  const geographyBreakdown = buildGeographyMatchBreakdown({
    query,
    bodyText,
    sourceKind,
  });
  const signals = extractSignalCandidates({
    bodyText,
    sourceUrl: url || null,
    sourceKind,
  });
  const strengthenedMatches = strengthenConfirmedOfficialSiteMatches({
    sourceKind,
    usableForFields: signals.usableForFields,
    identityMatch: identityBreakdown.label,
    geographyMatch: geographyBreakdown.label,
    identityBreakdown,
    geographyBreakdown,
  });
  const officialEvidence = buildOfficialSiteEvidence({
    host: domain,
    bodyText,
    sourceKind,
    query,
  });
  const signalCount = signals.signalsFound.length;
  const extraction_confidence =
    bodyText.length > 0
      ? Math.min(0.99, 0.15 + signalCount * 0.12 + (signals.usableForFields.length > 0 ? 0.25 : 0))
      : null;
  const completeness_score =
    bodyText.length > 0
      ? Math.min(1, signalCount / 5 + (httpStatus !== null && httpStatus < 300 ? 0.2 : 0))
      : null;

  return {
    httpStatus,
    sourceUrl: url || null,
    domain,
    canonical_domain,
    candidateType: classifyCandidateType(domain),
    sourceKind,
    trustTier: classifyTrustTier(sourceKind),
    identityMatch: strengthenedMatches.identityMatch,
    geographyMatch: strengthenedMatches.geographyMatch,
    identity_match_breakdown: strengthenedMatches.identityBreakdown,
    geography_match_breakdown: strengthenedMatches.geographyBreakdown,
    official_site_evidence: officialEvidence,
    providerUsed: routing.providerUsed,
    providerChainAttempted: routing.providerChainAttempted,
    extractorUsed,
    extractorChainAttempted: routing.providerChainAttempted,
    signalsFound: signals.signalsFound,
    signalsMissing: signals.signalsMissing,
    usableForFields: signals.usableForFields,
    fieldCandidates: signals.fieldCandidates,
    invalid_candidate_values: signals.invalid_candidate_values,
    field_candidate_validations: signals.field_candidate_validations,
    field_noise_flags: signals.field_noise_flags,
    noise_detected: signals.noise_detected,
    parse_artifact_detected: signals.parse_artifact_detected,
    extraction_confidence,
    completeness_score,
  };
}

type BrowserExtract = {
  sourceUrl: string | null;
  domain: string | null;
  canonical_domain: string | null;
  hasPageData: boolean;
  sourceKind: ToolTraceSourceKind;
  trustTier: ToolTraceTrustTier;
  identityMatch: ToolTraceIdentityMatch;
  geographyMatch: ToolTraceGeographyMatch;
  identity_match_breakdown: ToolTraceIdentityMatchBreakdown | null;
  geography_match_breakdown: ToolTraceGeographyMatchBreakdown | null;
  official_site_evidence: ToolTraceOfficialSiteEvidence | null;
  providerUsed: string;
  providerChainAttempted: string[];
  extractorUsed: string;
  extractorChainAttempted: string[];
  signalsFound: ToolTraceSignalName[];
  signalsMissing: ToolTraceSignalName[];
  usableForFields: Array<
    Extract<ToolTraceResolvedField, "official_website" | "email" | "phone" | "contact_name">
  >;
  fieldCandidates: ToolTraceFieldCandidates | null;
  invalid_candidate_values: ToolTraceInvalidCandidateValue[];
  field_candidate_validations: ToolTraceFieldCandidateValidation[];
  field_noise_flags: string[];
  noise_detected: boolean;
  parse_artifact_detected: boolean;
  extraction_confidence: number | null;
  completeness_score: number | null;
};

function extractBrowserFields(result: unknown, input: unknown): BrowserExtract {
  const structured = extractStructuredPayload(result);
  const text = extractToolResultText(sanitizeToolResult(result))?.trim() ?? "";
  let url =
    typeof structured?.url === "string"
      ? structured.url
      : typeof structured?.finalUrl === "string"
        ? structured.finalUrl
        : "";
  if (!url && Array.isArray(structured?.tabs)) {
    const firstTab = structured.tabs.find(
      (tab): tab is Record<string, unknown> =>
        Boolean(tab) &&
        typeof tab === "object" &&
        !Array.isArray(tab) &&
        typeof (tab as { url?: unknown }).url === "string",
    );
    if (firstTab && typeof firstTab.url === "string") {
      url = firstTab.url;
    }
  }
  if (!url && input && typeof input === "object" && !Array.isArray(input)) {
    const maybeUrl = (input as Record<string, unknown>).url;
    if (typeof maybeUrl === "string") {
      url = maybeUrl;
    }
  }
  const domain = hostnameFromUrl(url);
  const canonical_domain = canonicalizeDomain(url);
  const sourceKind = classifySourceKind(domain);
  const hasPageData =
    Boolean(url) ||
    typeof structured?.targetId === "string" ||
    typeof structured?.title === "string" ||
    (Array.isArray(structured?.tabs) && structured.tabs.length > 0);
  const query = readQueryFromInput(input);
  const identityBreakdown = buildIdentityMatchBreakdown({
    query,
    host: domain,
    bodyText: text,
    sourceKind,
  });
  const geographyBreakdown = buildGeographyMatchBreakdown({
    query,
    bodyText: text,
    sourceKind,
  });
  const signals = extractSignalCandidates({
    bodyText: text,
    sourceUrl: url || null,
    sourceKind,
  });
  const strengthenedMatches = strengthenConfirmedOfficialSiteMatches({
    sourceKind,
    usableForFields: signals.usableForFields,
    identityMatch: identityBreakdown.label,
    geographyMatch: geographyBreakdown.label,
    identityBreakdown,
    geographyBreakdown,
  });
  const officialEvidence = buildOfficialSiteEvidence({
    host: domain,
    bodyText: text,
    sourceKind,
    query,
  });
  const signalCount = signals.signalsFound.length;
  const extraction_confidence =
    text.length > 0
      ? Math.min(0.99, 0.15 + signalCount * 0.12 + (signals.usableForFields.length > 0 ? 0.25 : 0))
      : null;
  const completeness_score =
    text.length > 0 ? Math.min(1, signalCount / 5 + (hasPageData ? 0.15 : 0)) : null;
  return {
    sourceUrl: url || null,
    domain,
    canonical_domain,
    hasPageData,
    sourceKind,
    trustTier: classifyTrustTier(sourceKind),
    identityMatch: strengthenedMatches.identityMatch,
    geographyMatch: strengthenedMatches.geographyMatch,
    identity_match_breakdown: strengthenedMatches.identityBreakdown,
    geography_match_breakdown: strengthenedMatches.geographyBreakdown,
    official_site_evidence: officialEvidence,
    providerUsed: "browser",
    providerChainAttempted: ["browser"],
    extractorUsed: "browser",
    extractorChainAttempted: ["browser"],
    signalsFound: signals.signalsFound,
    signalsMissing: signals.signalsMissing,
    usableForFields: signals.usableForFields,
    fieldCandidates: signals.fieldCandidates,
    invalid_candidate_values: signals.invalid_candidate_values,
    field_candidate_validations: signals.field_candidate_validations,
    field_noise_flags: signals.field_noise_flags,
    noise_detected: signals.noise_detected,
    parse_artifact_detected: signals.parse_artifact_detected,
    extraction_confidence,
    completeness_score,
  };
}

function readQueryFromInput(input: unknown): string | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return undefined;
  }
  const q = (input as Record<string, unknown>).query;
  return typeof q === "string" ? q : undefined;
}

function resolveWebSearchOutcome(params: {
  phase: string;
  toolStatus?: string;
  errorMessage?: string;
  isErrorFlag: boolean;
  extract: WebSearchExtract;
  approvalBlocked: boolean;
}): {
  status: ToolTraceLifecycleStatus;
  result_state: ToolTraceResultState | null;
  errorType: string | null;
  failure_class: ToolTraceFailureClass | null;
} {
  if (params.phase !== "result") {
    return { status: "started", result_state: null, errorType: null, failure_class: null };
  }

  if (params.approvalBlocked) {
    return {
      status: "failed",
      result_state: "blocked",
      errorType: classifyErrorType({
        status: "approval-pending",
        errorMessage: params.errorMessage,
        isError: true,
      }),
      failure_class: "blocked_or_forbidden",
    };
  }

  const { count, topDomains, search_candidates } = params.extract;
  const hasResults =
    count > 0 ||
    topDomains.length > 0 ||
    (Array.isArray(search_candidates) && search_candidates.length > 0);

  if (hasResults) {
    return {
      status: "completed",
      result_state: "results_found",
      errorType: null,
      failure_class: null,
    };
  }

  const jsonInner = params.errorMessage ? tryParseJsonObject(params.errorMessage) : null;
  const innerCount =
    jsonInner && typeof jsonInner.count === "number" ? Math.max(0, Math.floor(jsonInner.count)) : 0;
  if (innerCount > 0) {
    return {
      status: "completed",
      result_state: "results_found",
      errorType: null,
      failure_class: null,
    };
  }

  const jsonStatus =
    jsonInner && typeof jsonInner.status === "string" ? jsonInner.status.toLowerCase() : undefined;

  const treatAsFailure =
    params.isErrorFlag ||
    params.toolStatus === "error" ||
    jsonStatus === "error" ||
    (Boolean(params.errorMessage?.trim()) && innerCount === 0 && !hasResults);

  if (!treatAsFailure && count === 0) {
    return {
      status: "completed",
      result_state: "no_results",
      errorType: null,
      failure_class: null,
    };
  }

  const et = classifyErrorType({
    status: params.toolStatus,
    errorMessage: params.errorMessage,
    isError: treatAsFailure,
  });

  const msg = params.errorMessage?.toLowerCase() ?? "";
  let fc: ToolTraceFailureClass | null = "http_error";
  if (msg.includes("timeout") || et === "timeout") {
    fc = "timeout";
  } else if (msg.includes("parse")) {
    fc = "parse_error";
  } else if (msg.includes("blocked")) {
    fc = "blocked_or_forbidden";
  }

  return {
    status: "failed",
    result_state: classifyWebSearchProviderResult({
      result: { count: 0, results: [] },
      threw: true,
      errorMessage: params.errorMessage,
      topDomains,
    }),
    errorType: et,
    failure_class: fc,
  };
}

function resolveWebFetchOutcome(params: {
  phase: string;
  toolStatus?: string;
  errorMessage?: string;
  isErrorFlag: boolean;
  extract: WebFetchExtract;
  approvalBlocked: boolean;
  rawResult: unknown;
}): {
  status: ToolTraceLifecycleStatus;
  result_state: ToolTraceResultState | null;
  errorType: string | null;
  failure_class: ToolTraceFailureClass | null;
} {
  if (params.phase !== "result") {
    return { status: "started", result_state: null, errorType: null, failure_class: null };
  }

  if (params.approvalBlocked) {
    return {
      status: "failed",
      result_state: "blocked",
      errorType: classifyErrorType({
        status: "approval-pending",
        errorMessage: params.errorMessage,
        isError: true,
      }),
      failure_class: "blocked_or_forbidden",
    };
  }

  const { httpStatus } = params.extract;
  const bodyText = extractToolResultText(sanitizeToolResult(params.rawResult))?.trim() ?? "";
  const msg = params.errorMessage?.toLowerCase() ?? "";

  const hasContactSignals =
    params.extract.usableForFields.length > 0 ||
    (params.extract.fieldCandidates != null &&
      Object.keys(params.extract.fieldCandidates).length > 0) ||
    /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/.test(bodyText) ||
    /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(bodyText) ||
    /\b(license|lic\.|contractor|bonded|insured)\b/i.test(bodyText);

  const okHttp = httpStatus !== null && httpStatus >= 200 && httpStatus < 300;
  const failedHttp = httpStatus !== null && httpStatus >= 400;

  if (okHttp) {
    return {
      status: "completed",
      result_state: hasContactSignals ? "results_found" : "no_results",
      errorType: null,
      failure_class: hasContactSignals ? null : "no_usable_signals",
    };
  }

  if (params.isErrorFlag || params.toolStatus === "error" || failedHttp || params.errorMessage) {
    const et = classifyErrorType({
      status: params.toolStatus,
      errorMessage: params.errorMessage,
      isError: true,
    });
    let rs: ToolTraceResultState = "http_error";
    if (httpStatus === 404) {
      rs = "no_results";
    }
    let fc: ToolTraceFailureClass = "http_error";
    if (httpStatus === 404) {
      fc = "extractor_no_results";
    } else if (msg.includes("timeout") || msg.includes("timed out") || et === "timeout") {
      fc = "timeout";
    } else if (msg.includes("parse")) {
      fc = "parse_error";
    } else if (httpStatus === 403 || msg.includes("forbidden")) {
      fc = "blocked_or_forbidden";
    }
    return {
      status: "failed",
      result_state: rs,
      errorType: et,
      failure_class: fc,
    };
  }

  return {
    status: "completed",
    result_state: bodyText.length > 0 ? "results_found" : "no_results",
    errorType: null,
    failure_class: bodyText.length > 0 ? null : "no_usable_signals",
  };
}

function resolveGenericOutcome(params: {
  phase: string;
  toolStatus?: string;
  errorMessage?: string;
  isErrorFlag: boolean;
  approvalBlocked: boolean;
  hasNonEmptyOutput: boolean;
}): {
  status: ToolTraceLifecycleStatus;
  result_state: ToolTraceResultState | null;
  errorType: string | null;
} {
  if (params.phase !== "result") {
    return { status: "started", result_state: null, errorType: null };
  }

  if (params.approvalBlocked) {
    return {
      status: "failed",
      result_state: "blocked",
      errorType: classifyErrorType({
        status: "approval-pending",
        errorMessage: params.errorMessage,
        isError: true,
      }),
    };
  }

  const et = classifyErrorType({
    status: params.toolStatus,
    errorMessage: params.errorMessage,
    isError: params.isErrorFlag,
  });

  if (params.isErrorFlag || et) {
    return {
      status: "failed",
      result_state: params.errorMessage?.toLowerCase().includes("parse")
        ? "parse_error"
        : "no_results",
      errorType: et,
    };
  }

  return {
    status: "completed",
    result_state: params.hasNonEmptyOutput ? "results_found" : "no_results",
    errorType: null,
  };
}

function resolveBrowserOutcome(params: {
  phase: string;
  toolStatus?: string;
  errorMessage?: string;
  isErrorFlag: boolean;
  approvalBlocked: boolean;
  hasNonEmptyOutput: boolean;
  extract: BrowserExtract;
}): {
  status: ToolTraceLifecycleStatus;
  result_state: ToolTraceResultState | null;
  errorType: string | null;
  failure_class: ToolTraceFailureClass | null;
} {
  if (params.phase !== "result") {
    return { status: "started", result_state: null, errorType: null, failure_class: null };
  }

  if (params.approvalBlocked) {
    return {
      status: "failed",
      result_state: "blocked",
      errorType: classifyErrorType({
        status: "approval-pending",
        errorMessage: params.errorMessage,
        isError: true,
      }),
      failure_class: "blocked_or_forbidden",
    };
  }

  if (params.extract.hasPageData || params.hasNonEmptyOutput) {
    return {
      status: "completed",
      result_state: "results_found",
      errorType: null,
      failure_class: null,
    };
  }

  const et = classifyErrorType({
    status: params.toolStatus,
    errorMessage: params.errorMessage,
    isError: params.isErrorFlag,
  });
  const msg = params.errorMessage?.toLowerCase() ?? "";
  let fc: ToolTraceFailureClass | null = "no_usable_signals";
  if (msg.includes("timeout") || et === "timeout") {
    fc = "timeout";
  } else if (msg.includes("parse")) {
    fc = "parse_error";
  } else if (msg.includes("blocked") || msg.includes("forbidden")) {
    fc = "blocked_or_forbidden";
  }
  return {
    status: et ? "failed" : "completed",
    result_state: et ? "no_results" : "no_results",
    errorType: et,
    failure_class: fc,
  };
}

function buildNormalizedFields(params: {
  tool: string;
  phase: string;
  input: unknown;
  rawResult: unknown;
  outcome: { status: ToolTraceLifecycleStatus; result_state: ToolTraceResultState | null };
  fetchReasonCodes: string[] | null;
  failure_class: ToolTraceFailureClass | null;
}): Omit<
  ToolTraceEvent,
  | "runId"
  | "contractorId"
  | "tool"
  | "status"
  | "result_state"
  | "input"
  | "normalized_output_summary"
  | "error_type"
  | "timestamp"
  | "step_number"
  | "routing_attempts"
> {
  const query = readQueryFromInput(params.input);
  const query_pattern =
    params.tool === "web_search" || params.tool === "web_fetch"
      ? classifyQueryPattern(query)
      : null;

  const emptyTail = {
    search_candidates: null as ToolTraceSearchCandidate[] | null,
    canonical_domain: null as string | null,
    fetch_reason_codes: null as string[] | null,
    identity_match_breakdown: null as ToolTraceIdentityMatchBreakdown | null,
    geography_match_breakdown: null as ToolTraceGeographyMatchBreakdown | null,
    official_site_evidence: null as ToolTraceOfficialSiteEvidence | null,
    invalid_candidate_values: null as ToolTraceInvalidCandidateValue[] | null,
    field_candidate_validations: null as ToolTraceFieldCandidateValidation[] | null,
    field_noise_flags: null as string[] | null,
    noise_detected: null as boolean | null,
    parse_artifact_detected: null as boolean | null,
    extraction_confidence: null as number | null,
    completeness_score: null as number | null,
    truncated: null as boolean | null,
    truncation_ratio: null as number | null,
    important_sections_removed: null as string[] | null,
    request: null as Record<string, unknown> | null,
    retrieval_result: null as Record<string, unknown> | null,
    extraction_result: null as Record<string, unknown> | null,
    evaluation_result: null as Record<string, unknown> | null,
  };

  if (params.tool === "web_search" && params.rawResult && params.phase === "result") {
    const ex = extractWebSearchFields(params.rawResult, params.input);
    const routing = normalizeRoutingChain(params.rawResult);
    return {
      ...emptyTail,
      query_pattern,
      result_count: ex.count,
      provider: ex.provider,
      provider_used: routing.providerUsed ?? ex.provider,
      provider_chain_attempted: routing.providerChainAttempted,
      top_domains: ex.topDomains.length ? ex.topDomains : null,
      http_status: null,
      source_url: null,
      domain: null,
      canonical_domain: null,
      candidate_type: null,
      source_kind: null,
      trust_tier: null,
      identity_match: null,
      geography_match: null,
      extractor_used: null,
      extractor_chain_attempted: null,
      signals_found: null,
      signals_missing: null,
      usable_for_fields: null,
      field_candidates: null,
      search_candidates: ex.search_candidates,
      fetch_reason_codes: null,
      failure_class: params.failure_class,
    };
  }

  if (params.tool === "web_fetch" && params.rawResult && params.phase === "result") {
    const ex = extractWebFetchFields(params.rawResult, params.input);
    return {
      query_pattern,
      result_count: null,
      provider: null,
      provider_used: ex.providerUsed,
      provider_chain_attempted: ex.providerChainAttempted,
      top_domains: null,
      http_status: ex.httpStatus,
      source_url: ex.sourceUrl,
      domain: ex.domain,
      canonical_domain: ex.canonical_domain,
      candidate_type: ex.candidateType,
      source_kind: ex.sourceKind,
      trust_tier: ex.trustTier,
      identity_match: ex.identityMatch,
      geography_match: ex.geographyMatch,
      identity_match_breakdown: ex.identity_match_breakdown,
      geography_match_breakdown: ex.geography_match_breakdown,
      official_site_evidence: ex.official_site_evidence,
      extractor_used: ex.extractorUsed,
      extractor_chain_attempted: ex.extractorChainAttempted,
      signals_found: ex.signalsFound,
      signals_missing: ex.signalsMissing,
      usable_for_fields: ex.usableForFields,
      field_candidates: ex.fieldCandidates,
      field_candidate_validations: ex.field_candidate_validations.length
        ? ex.field_candidate_validations
        : null,
      invalid_candidate_values: ex.invalid_candidate_values.length
        ? ex.invalid_candidate_values
        : null,
      field_noise_flags: ex.field_noise_flags.length ? ex.field_noise_flags : null,
      noise_detected: ex.noise_detected,
      parse_artifact_detected: ex.parse_artifact_detected,
      extraction_confidence: ex.extraction_confidence,
      completeness_score: ex.completeness_score,
      search_candidates: null,
      fetch_reason_codes: params.fetchReasonCodes,
      failure_class: params.failure_class,
      truncated: null,
      truncation_ratio: null,
      important_sections_removed: null,
      request: ex.sourceUrl ? { url: ex.sourceUrl } : null,
      retrieval_result: {
        http_status: ex.httpStatus,
        result_state: params.outcome.result_state,
      },
      extraction_result: {
        field_candidates: ex.fieldCandidates,
        signals_found: ex.signalsFound,
        extraction_confidence: ex.extraction_confidence,
      },
      evaluation_result: {
        identity_match: ex.identityMatch,
        geography_match: ex.geographyMatch,
        trust_tier: ex.trustTier,
      },
    };
  }

  if (params.tool === "browser" && params.rawResult && params.phase === "result") {
    const ex = extractBrowserFields(params.rawResult, params.input);
    return {
      query_pattern: null,
      result_count: null,
      provider: null,
      provider_used: ex.providerUsed,
      provider_chain_attempted: ex.providerChainAttempted,
      top_domains: null,
      http_status: null,
      source_url: ex.sourceUrl,
      domain: ex.domain,
      canonical_domain: ex.canonical_domain,
      candidate_type: classifyCandidateType(ex.domain),
      source_kind: ex.sourceKind,
      trust_tier: ex.trustTier,
      identity_match: ex.identityMatch,
      geography_match: ex.geographyMatch,
      identity_match_breakdown: ex.identity_match_breakdown,
      geography_match_breakdown: ex.geography_match_breakdown,
      official_site_evidence: ex.official_site_evidence,
      extractor_used: ex.extractorUsed,
      extractor_chain_attempted: ex.extractorChainAttempted,
      signals_found: ex.signalsFound,
      signals_missing: ex.signalsMissing,
      usable_for_fields: ex.usableForFields,
      field_candidates: ex.fieldCandidates,
      field_candidate_validations: ex.field_candidate_validations.length
        ? ex.field_candidate_validations
        : null,
      invalid_candidate_values: ex.invalid_candidate_values.length
        ? ex.invalid_candidate_values
        : null,
      field_noise_flags: ex.field_noise_flags.length ? ex.field_noise_flags : null,
      noise_detected: ex.noise_detected,
      parse_artifact_detected: ex.parse_artifact_detected,
      extraction_confidence: ex.extraction_confidence,
      completeness_score: ex.completeness_score,
      search_candidates: null,
      fetch_reason_codes: null,
      failure_class: params.failure_class,
      truncated: null,
      truncation_ratio: null,
      important_sections_removed: null,
      request: ex.sourceUrl ? { url: ex.sourceUrl } : null,
      retrieval_result: {
        result_state: params.outcome.result_state,
        has_page_data: ex.hasPageData,
      },
      extraction_result: {
        field_candidates: ex.fieldCandidates,
        signals_found: ex.signalsFound,
      },
      evaluation_result: {
        identity_match: ex.identityMatch,
        geography_match: ex.geographyMatch,
      },
    };
  }

  return {
    query_pattern,
    result_count: null,
    provider: null,
    provider_used: null,
    provider_chain_attempted: null,
    top_domains: null,
    http_status: null,
    source_url: null,
    domain: null,
    canonical_domain: null,
    candidate_type: null,
    source_kind: null,
    trust_tier: null,
    identity_match: null,
    geography_match: null,
    identity_match_breakdown: null,
    geography_match_breakdown: null,
    official_site_evidence: null,
    extractor_used: null,
    extractor_chain_attempted: null,
    signals_found: null,
    signals_missing: null,
    usable_for_fields: null,
    field_candidates: null,
    field_candidate_validations: null,
    invalid_candidate_values: null,
    field_noise_flags: null,
    noise_detected: null,
    parse_artifact_detected: null,
    extraction_confidence: null,
    completeness_score: null,
    search_candidates: null,
    fetch_reason_codes: null,
    failure_class: params.failure_class,
    truncated: null,
    truncation_ratio: null,
    important_sections_removed: null,
    request: null,
    retrieval_result: null,
    extraction_result: null,
    evaluation_result: null,
  };
}

export function createToolTraceRecorder(params: {
  cfg: OpenClawConfig;
  env?: Record<string, string | undefined>;
  filePath?: string;
  writer?: QueuedFileWriter;
}): ToolTraceRecorder | null {
  if (params.cfg.diagnostics?.enabled !== true) {
    return null;
  }
  const filePath = params.filePath ?? `${resolveStateDir(params.env)}/logs/tool-trace.jsonl`;
  const writer = params.writer ?? getQueuedFileWriter(writers, filePath);
  const stepByRun = new Map<string, number>();
  const inputByToolCall = new Map<string, unknown>();
  const lastFingerprintByKey = new Map<string, string>();
  const searchCandidatesByRun = new Map<string, ToolTraceSearchCandidate[]>();

  return {
    filePath,
    record: (evt, opts = {}) => {
      if (!evt || evt.stream !== "tool" || !evt.data || typeof evt.data !== "object") {
        return;
      }
      const data = evt.data;
      const tool = typeof data.name === "string" ? data.name.trim() : "";
      if (!tool) {
        return;
      }
      const phase = typeof data.phase === "string" ? data.phase.trim().toLowerCase() : "";
      const toolCallId = typeof data.toolCallId === "string" ? data.toolCallId : undefined;
      const runId = opts.runId?.trim() || evt.runId;
      const runContext = getAgentRunContext(runId) ?? getAgentRunContext(evt.runId);
      const contractorId = runContext?.contractorId ?? null;

      const inputKey = toolCallId ? `${runId}:${toolCallId}` : undefined;
      if (phase === "start" && Object.prototype.hasOwnProperty.call(data, "args") && inputKey) {
        inputByToolCall.set(inputKey, normalizeTraceValue(sanitizeDiagnosticPayload(data.args)));
      }
      const input = inputKey ? (inputByToolCall.get(inputKey) ?? null) : null;

      const rawResult =
        phase === "result" ? data.result : phase === "update" ? data.partialResult : undefined;
      const sanitized = rawResult ? sanitizeToolResult(rawResult) : undefined;
      const toolStatus = readToolStatus(rawResult);
      const errorMessage = sanitized ? extractToolErrorMessage(sanitized) : undefined;
      const isErrorFlag = data.isError === true;

      const approvalBlocked =
        toolStatus === "approval-pending" || toolStatus === "approval-unavailable";

      const webSearchEx =
        rawResult && tool === "web_search" ? extractWebSearchFields(rawResult, input) : null;
      const webFetchEx =
        rawResult && tool === "web_fetch" ? extractWebFetchFields(rawResult, input) : null;
      const browserEx =
        rawResult && tool === "browser" ? extractBrowserFields(rawResult, input) : null;

      const normalizedOutputSummary = rawResult ? summarizeToolResult(rawResult) : null;
      const rawTextForTrunc = sanitized ? (extractToolResultText(sanitized) ?? null) : null;
      const truncMeta = computeSummaryTruncation(rawTextForTrunc, normalizedOutputSummary);
      const hasNonEmptyOutput = Boolean(normalizedOutputSummary?.trim());
      const routingAttempts =
        phase === "result" && (tool === "web_search" || tool === "web_fetch")
          ? extractRoutingAttempts(rawResult)
          : null;

      let lifecycle: ToolTraceLifecycleStatus;
      let resultState: ToolTraceResultState | null;
      let errorType: string | null;
      let failureClass: ToolTraceFailureClass | null = null;

      if (tool === "web_search" && webSearchEx) {
        const o = resolveWebSearchOutcome({
          phase,
          toolStatus,
          errorMessage,
          isErrorFlag,
          extract: webSearchEx,
          approvalBlocked,
        });
        lifecycle = phase === "result" ? o.status : "started";
        resultState = o.result_state;
        errorType = o.errorType;
        failureClass = o.failure_class;
      } else if (tool === "web_fetch" && webFetchEx && rawResult) {
        const o = resolveWebFetchOutcome({
          phase,
          toolStatus,
          errorMessage,
          isErrorFlag,
          extract: webFetchEx,
          approvalBlocked,
          rawResult,
        });
        lifecycle = phase === "result" ? o.status : "started";
        resultState = o.result_state;
        errorType = o.errorType;
        failureClass = o.failure_class;
      } else if (tool === "browser" && browserEx) {
        const o = resolveBrowserOutcome({
          phase,
          toolStatus,
          errorMessage,
          isErrorFlag,
          approvalBlocked,
          hasNonEmptyOutput,
          extract: browserEx,
        });
        lifecycle = phase === "result" ? o.status : "started";
        resultState = o.result_state;
        errorType = o.errorType;
        failureClass = o.failure_class;
      } else {
        const o = resolveGenericOutcome({
          phase,
          toolStatus,
          errorMessage,
          isErrorFlag,
          approvalBlocked,
          hasNonEmptyOutput,
        });
        lifecycle = phase === "result" ? o.status : "started";
        resultState = o.result_state;
        errorType = o.errorType;
        failureClass = null;
      }

      const cachedSearch = searchCandidatesByRun.get(runId) ?? [];
      const fetchReasonCodes =
        tool === "web_fetch" && phase === "result" && webFetchEx
          ? deriveFetchReasonCodes({
              fetchUrl: webFetchEx.sourceUrl,
              cachedCandidates: cachedSearch,
              input,
            })
          : null;

      const normFields = buildNormalizedFields({
        tool,
        phase,
        input,
        rawResult,
        outcome: { status: lifecycle, result_state: resultState },
        fetchReasonCodes,
        failure_class: failureClass,
      });

      if (tool === "web_search" && phase === "result" && webSearchEx?.search_candidates?.length) {
        const merged = [...cachedSearch, ...webSearchEx.search_candidates];
        searchCandidatesByRun.set(runId, merged.slice(-200));
      }

      const fingerprintPayload = {
        runId,
        contractorId,
        tool,
        status: lifecycle,
        result_state: resultState,
        ...normFields,
        input,
        normalized_output_summary: normalizedOutputSummary,
        error_type: errorType,
        phase,
        routing_attempts: routingAttempts,
      };
      const fingerprint = safeJsonStringify(fingerprintPayload);
      if (!fingerprint) {
        return;
      }
      const dedupeKey = `${runId}:${toolCallId ?? "no-id"}:${phase || lifecycle}`;
      if (lastFingerprintByKey.get(dedupeKey) === fingerprint) {
        return;
      }
      lastFingerprintByKey.set(dedupeKey, fingerprint);

      const stepNumber = (stepByRun.get(runId) ?? 0) + 1;
      stepByRun.set(runId, stepNumber);
      const event: ToolTraceEvent = {
        runId,
        contractorId,
        tool,
        status: lifecycle,
        result_state: resultState,
        query_pattern: normFields.query_pattern,
        result_count: normFields.result_count,
        provider: normFields.provider,
        provider_used: normFields.provider_used,
        provider_chain_attempted: normFields.provider_chain_attempted,
        top_domains: normFields.top_domains,
        search_candidates: normFields.search_candidates,
        http_status: normFields.http_status,
        source_url: normFields.source_url,
        domain: normFields.domain,
        canonical_domain: normFields.canonical_domain,
        candidate_type: normFields.candidate_type,
        source_kind: normFields.source_kind,
        trust_tier: normFields.trust_tier,
        identity_match: normFields.identity_match,
        geography_match: normFields.geography_match,
        identity_match_breakdown: normFields.identity_match_breakdown,
        geography_match_breakdown: normFields.geography_match_breakdown,
        official_site_evidence: normFields.official_site_evidence,
        extractor_used: normFields.extractor_used,
        extractor_chain_attempted: normFields.extractor_chain_attempted,
        signals_found: normFields.signals_found,
        signals_missing: normFields.signals_missing,
        usable_for_fields: normFields.usable_for_fields,
        field_candidates: normFields.field_candidates,
        field_candidate_validations: normFields.field_candidate_validations,
        invalid_candidate_values: normFields.invalid_candidate_values,
        field_noise_flags: normFields.field_noise_flags,
        noise_detected: normFields.noise_detected,
        parse_artifact_detected: normFields.parse_artifact_detected,
        extraction_confidence: normFields.extraction_confidence,
        completeness_score: normFields.completeness_score,
        failure_class: normFields.failure_class,
        fetch_reason_codes: normFields.fetch_reason_codes,
        truncated: truncMeta.truncated,
        truncation_ratio: truncMeta.truncation_ratio,
        important_sections_removed: truncMeta.important_sections_removed,
        request: normFields.request,
        retrieval_result: normFields.retrieval_result,
        extraction_result: normFields.extraction_result,
        evaluation_result: normFields.evaluation_result,
        input,
        normalized_output_summary: normalizedOutputSummary,
        error_type: errorType,
        timestamp: new Date(evt.ts).toISOString(),
        step_number: stepNumber,
        routing_attempts: routingAttempts,
      };
      const line = safeJsonStringify(event);
      if (line) {
        writer.write(`${line}\n`);
      }
      if (phase === "result" && inputKey) {
        inputByToolCall.delete(inputKey);
      }
    },
  };
}
