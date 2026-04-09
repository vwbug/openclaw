import type { WebToolResultState } from "../web-tools/result-state.js";

/** Lifecycle only: in-flight steps use `started`; terminal outcomes use `completed` or `failed`. */
export type ToolTraceLifecycleStatus = "started" | "completed" | "failed";

/** Analytic outcome for the step (orthogonal to lifecycle). */
export type ToolTraceResultState = WebToolResultState;

export type ToolTraceCandidateType =
  | "official_site"
  | "directory"
  | "social_profile"
  | "community_profile"
  | "people_lookup"
  | "unknown";

export type ToolTraceSourceKind =
  | "official_site"
  | "government"
  | "directory"
  | "social"
  | "community"
  | "unknown";

/** Discovery-time prediction for search SERP rows (SpecBuilder-oriented). */
export type ToolTracePredictedSourceKind =
  | "official_site"
  | "directory"
  | "social"
  | "community"
  | "aggregator"
  | "noise";

export type ToolTraceTrustTier = "high" | "medium" | "low";
export type ToolTraceIdentityMatch = "exact" | "partial" | "weak" | "mismatch";
export type ToolTraceGeographyMatch = "exact" | "partial" | "mismatch";

export type ToolTraceSignalName =
  | "phone"
  | "email"
  | "license"
  | "address"
  | "owner_name"
  | "business_name"
  | "city";

export type ToolTraceResolvedField =
  | "official_website"
  | "email"
  | "phone"
  | "contact_name"
  | "license"
  | "address"
  | "owner_name"
  | "business_name"
  | "city";

export type ToolTraceFieldCandidates = Partial<Record<ToolTraceResolvedField, string[]>>;

export type ToolTraceInvalidCandidateValue = {
  value: string;
  field: ToolTraceResolvedField | ToolTraceSignalName;
  invalid_reason: string;
};

export type ToolTraceFieldCandidateValidation = {
  value: string;
  field: ToolTraceResolvedField | ToolTraceSignalName;
  is_valid: boolean;
  validation_reason: string | null;
};

export type ToolTraceIdentityMatchComponents = {
  name_exact: boolean;
  name_partial: boolean;
  license_match: boolean;
  phone_match: boolean;
  address_match: boolean;
};

export type ToolTraceIdentityMatchBreakdown = {
  label: ToolTraceIdentityMatch;
  observed_business_names: string[];
  normalized_business_name: string | null;
  identity_match_reason: string;
  identity_match_components: ToolTraceIdentityMatchComponents;
};

export type ToolTraceGeographyMatchBreakdown = {
  label: ToolTraceGeographyMatch;
  input_city: string | null;
  input_state: string | null;
  observed_city_values: string[];
  observed_state_values: string[];
  geography_match_reason: string;
};

export type ToolTraceOfficialSiteEvidence = {
  domain_brand_match: boolean;
  business_name_match: boolean;
  contact_signal_present: boolean;
  address_signal_present: boolean;
  self_branded_content_present: boolean;
  directory_pattern_absent: boolean;
};

/** Finer-grained failure than WebToolResultState (diagnostics only). */
export type ToolTraceFailureClass =
  | "http_error"
  | "parse_error"
  | "extractor_no_results"
  | "no_usable_signals"
  | "blocked_or_forbidden"
  | "timeout";

export type ToolTraceSearchCandidate = {
  url: string;
  domain: string;
  canonical_domain: string;
  title: string | null;
  rank: number;
  snippet: string | null;
  query_pattern: string | null;
  discovered_by_query: string | null;
  predicted_source_kind: ToolTracePredictedSourceKind;
  predicted_candidate_type: ToolTraceCandidateType;
  classification_reason: string;
};

export type ToolTraceRoutingAttempt = {
  provider: string;
  result_state: ToolTraceResultState;
  skipped?: boolean;
  /** Populated when multiple providers were tried. */
  from_provider?: string | null;
  to_provider?: string | null;
  escalation_trigger?: ToolTraceResultState | null;
  escalation_outcome?: ToolTraceResultState | null;
};

export type ToolTraceEvent = {
  runId: string;
  contractorId: string | null;
  tool: string;
  status: ToolTraceLifecycleStatus;
  /** Present for `result` phase; null for `start`/`update` when not applicable. */
  result_state: ToolTraceResultState | null;
  query_pattern: string | null;
  result_count: number | null;
  provider: string | null;
  provider_used: string | null;
  provider_chain_attempted: string[] | null;
  top_domains: string[] | null;
  /** Structured SERP rows when the provider returns a `results` array. */
  search_candidates: ToolTraceSearchCandidate[] | null;
  http_status: number | null;
  source_url: string | null;
  domain: string | null;
  /** Normalized host: lowercase, no protocol, no `www`, no trailing slash. */
  canonical_domain: string | null;
  candidate_type: ToolTraceCandidateType | null;
  source_kind: ToolTraceSourceKind | null;
  trust_tier: ToolTraceTrustTier | null;
  identity_match: ToolTraceIdentityMatch | null;
  geography_match: ToolTraceGeographyMatch | null;
  identity_match_breakdown: ToolTraceIdentityMatchBreakdown | null;
  geography_match_breakdown: ToolTraceGeographyMatchBreakdown | null;
  extractor_used: string | null;
  extractor_chain_attempted: string[] | null;
  signals_found: ToolTraceSignalName[] | null;
  signals_missing: ToolTraceSignalName[] | null;
  usable_for_fields: Array<
    Extract<ToolTraceResolvedField, "official_website" | "email" | "phone" | "contact_name">
  > | null;
  field_candidates: ToolTraceFieldCandidates | null;
  field_candidate_validations: ToolTraceFieldCandidateValidation[] | null;
  invalid_candidate_values: ToolTraceInvalidCandidateValue[] | null;
  official_site_evidence: ToolTraceOfficialSiteEvidence | null;
  extraction_confidence: number | null;
  completeness_score: number | null;
  noise_detected: boolean | null;
  parse_artifact_detected: boolean | null;
  field_noise_flags: string[] | null;
  failure_class: ToolTraceFailureClass | null;
  truncated: boolean | null;
  truncation_ratio: number | null;
  important_sections_removed: string[] | null;
  /** Heuristic codes for why this URL was fetched vs prior search candidates. */
  fetch_reason_codes: string[] | null;
  input: unknown;
  normalized_output_summary: string | null;
  error_type: string | null;
  timestamp: string;
  step_number: number;
  /** Populated when web_search / web_fetch include `routing.attempts` in structured results. */
  routing_attempts: ToolTraceRoutingAttempt[] | null;
  /** Optional nested sections for fetch/browser (additive; mirrors flat fields). */
  request?: Record<string, unknown> | null;
  retrieval_result?: Record<string, unknown> | null;
  extraction_result?: Record<string, unknown> | null;
  evaluation_result?: Record<string, unknown> | null;
};

export type ToolTraceRecorder = {
  filePath: string;
  record: (
    evt: import("../infra/agent-events.js").AgentEventPayload,
    opts?: { runId?: string },
  ) => void;
};
