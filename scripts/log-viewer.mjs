#!/usr/bin/env node
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_PORT = Number.parseInt(process.env.OPENCLAW_LOG_VIEWER_PORT ?? "4891", 10) || 4891;

function resolveLogsDir() {
  const explicit = process.env.OPENCLAW_LOG_VIEWER_DIR?.trim();
  if (explicit) {
    return explicit;
  }
  const configDir = process.env.OPENCLAW_CONFIG_DIR?.trim();
  if (configDir) {
    return path.join(configDir, "logs");
  }
  return path.join(os.homedir(), ".openclaw", "logs");
}

const LOGS_DIR = resolveLogsDir();
const here = path.dirname(fileURLToPath(import.meta.url));
const appHtmlPath = path.join(here, "log-viewer-assets", "index.html");

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function sendText(res, statusCode, body, contentType = "text/plain; charset=utf-8") {
  res.writeHead(statusCode, {
    "content-type": contentType,
    "cache-control": "no-store",
  });
  res.end(body);
}

async function safeReadDir(dirPath) {
  try {
    return await fs.readdir(dirPath, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function listLogFiles() {
  const entries = await safeReadDir(LOGS_DIR);
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    const fullPath = path.join(LOGS_DIR, entry.name);
    const stat = await fs.stat(fullPath);
    files.push({
      name: entry.name,
      size: stat.size,
      modifiedAt: stat.mtime.toISOString(),
      type: entry.name.endsWith(".jsonl") ? "jsonl" : entry.name.endsWith(".log") ? "log" : "other",
    });
  }
  return files.toSorted((left, right) => right.modifiedAt.localeCompare(left.modifiedAt));
}

async function readLogFile(fileName) {
  if (path.basename(fileName) !== fileName) {
    throw new Error("Invalid file name.");
  }
  const fullPath = path.join(LOGS_DIR, fileName);
  return fs.readFile(fullPath, "utf8");
}

async function listManagedLogFileNames() {
  const files = await listLogFiles();
  return files
    .filter((file) => file.type === "jsonl" || file.type === "log")
    .map((file) => file.name);
}

async function truncateManagedLogs() {
  const fileNames = await listManagedLogFileNames();
  await Promise.all(
    fileNames.map((fileName) =>
      fs.truncate(path.join(LOGS_DIR, fileName), 0).catch(() => undefined),
    ),
  );
  return { files: fileNames, count: fileNames.length };
}

async function deleteManagedLogs() {
  const fileNames = await listManagedLogFileNames();
  await Promise.all(
    fileNames.map((fileName) =>
      fs.rm(path.join(LOGS_DIR, fileName), { force: true }).catch(() => undefined),
    ),
  );
  const filesToRecreate = new Set([...fileNames, "tool-trace.jsonl"]);
  await Promise.all(
    [...filesToRecreate].map((fileName) =>
      fs
        .mkdir(LOGS_DIR, { recursive: true })
        .then(() => fs.writeFile(path.join(LOGS_DIR, fileName), "", "utf8"))
        .catch(() => undefined),
    ),
  );
  return { files: fileNames, count: fileNames.length };
}

function compactSummary(value, maxLength = 240) {
  if (value == null) {
    return null;
  }
  const text =
    typeof value === "string"
      ? value
      : (() => {
          try {
            return JSON.stringify(value);
          } catch {
            return String(value);
          }
        })();
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > maxLength ? `${oneLine.slice(0, maxLength - 1)}…` : oneLine;
}

/** Stable contract version for downstream SpecAgent (this repo does not implement SpecAgent). */
const SPEC_AGENT_ENRICHMENT_SCHEMA_VERSION = "openclaw.specAgent.enrichment.v3";
const RESOLVED_FIELDS = ["official_website", "email", "phone", "contact_name"];
const _SIGNAL_FIELDS = ["phone", "email", "license", "address", "owner_name"];
const DIRECTORY_HOST_HINTS = [
  "manta.com",
  "yelp.com",
  "bbb.org",
  "buzzfile.com",
  "buildzoom.com",
  "mapquest.com",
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

const trustTierScore = { high: 3, medium: 2, low: 1 };
const identityMatchScore = { exact: 4, partial: 3, weak: 2, mismatch: 1 };
const geographyMatchScore = { exact: 3, partial: 2, mismatch: 1 };
const sourceKindScore = {
  official_site: 5,
  government: 4,
  directory: 2,
  community: 2,
  social: 1,
  unknown: 1,
};

function classifySourceKind(host) {
  if (!host || typeof host !== "string") {
    return "unknown";
  }
  const lower = host.toLowerCase();
  if (lower.endsWith(".gov") || lower.endsWith(".gov.uk") || lower.includes(".gov.")) {
    return "government";
  }
  if (DIRECTORY_HOST_HINTS.some((hint) => lower.includes(hint))) {
    return "directory";
  }
  if (SOCIAL_HOST_HINTS.some((hint) => lower.includes(hint))) {
    return "social";
  }
  if (COMMUNITY_HOST_HINTS.some((hint) => lower.includes(hint))) {
    return "community";
  }
  if (PEOPLE_LOOKUP_HOST_HINTS.some((hint) => lower.includes(hint))) {
    return "community";
  }
  return "official_site";
}

function classifyCandidateType(host) {
  if (!host || typeof host !== "string") {
    return "unknown";
  }
  const lower = host.toLowerCase();
  if (PEOPLE_LOOKUP_HOST_HINTS.some((hint) => lower.includes(hint))) {
    return "people_lookup";
  }
  const sourceKind = classifySourceKind(lower);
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

function sourceKindFromCandidateType(candidateType, host) {
  if (candidateType === "official_site") {
    return "official_site";
  }
  if (candidateType === "directory") {
    return "directory";
  }
  if (candidateType === "social_profile") {
    return "social";
  }
  if (candidateType === "community_profile") {
    return "community";
  }
  if (host) {
    return classifySourceKind(host);
  }
  return "unknown";
}

function hostnameFromMaybeUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return (
      value
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .replace(/^www\./, "") || null
    );
  }
}

function canonicalHomepageUrl(value) {
  const host = hostnameFromMaybeUrl(value);
  return host ? `https://${host}/` : null;
}

function isHomepageUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }
  try {
    const url = new URL(value);
    return url.pathname === "/" || url.pathname === "";
  } catch {
    return !value.includes("/", value.indexOf("//") + 2);
  }
}

function canonicalCandidateKeyForField(candidate, field) {
  if (field === "official_website") {
    return (
      canonicalHomepageUrl(candidate?.value ?? candidate?.source_url ?? candidate?.source) ??
      candidateKey(candidate)
    );
  }
  return candidateKey(candidate);
}

function strengthenOfficialSiteConfidence(
  candidateType,
  sourceKind,
  resultState,
  usableForFields,
  identityMatch,
  geographyMatch,
) {
  const confirmedOfficialSite =
    candidateType === "official_site" &&
    (sourceKind === "official_site" || sourceKind === "government") &&
    resultState === "results_found" &&
    Array.isArray(usableForFields) &&
    usableForFields.includes("official_website");
  if (!confirmedOfficialSite) {
    return { identity_match: identityMatch, geography_match: geographyMatch };
  }
  return {
    identity_match: identityMatch === "exact" ? "exact" : "exact",
    geography_match: geographyMatch === "exact" ? "exact" : "partial",
  };
}

function inferLegacyResultState(event) {
  const usableForFields = Array.isArray(event.usable_for_fields) ? event.usable_for_fields : [];
  const fieldCandidates =
    event.field_candidates &&
    typeof event.field_candidates === "object" &&
    !Array.isArray(event.field_candidates)
      ? event.field_candidates
      : null;
  const hasCandidateValues =
    fieldCandidates != null &&
    Object.values(fieldCandidates).some(
      (values) =>
        Array.isArray(values) && values.some((value) => typeof value === "string" && value.trim()),
    );
  const okHttp =
    typeof event.http_status === "number" && event.http_status >= 200 && event.http_status < 300;
  if (
    event.result_state === "no_results" &&
    okHttp &&
    (usableForFields.length > 0 || hasCandidateValues)
  ) {
    return "results_found";
  }
  if (event.result_state) {
    return event.result_state;
  }
  const status = typeof event.status === "string" ? event.status : "";
  if (status === "blocked") {
    return "blocked";
  }
  if (status === "failed" || status === "error") {
    return "no_results";
  }
  if (status === "completed") {
    return "results_found";
  }
  return null;
}

function normalizeStringList(values) {
  return [
    ...new Set(
      (values ?? [])
        .filter((value) => typeof value === "string" && value.trim())
        .map((value) => value.trim()),
    ),
  ];
}

function _sourceKindFromEvent(event) {
  return typeof event.source_kind === "string" ? event.source_kind : "unknown";
}

function scoreCandidateBreakdown(candidate, field) {
  const trust = trustTierScore[candidate.trust_tier] ?? 1;
  const identity = identityMatchScore[candidate.identity_match] ?? 1;
  const geography = geographyMatchScore[candidate.geography_match] ?? 1;
  const sourceKind = sourceKindScore[candidate.source_kind] ?? 1;
  const officialBoost =
    field === "official_website" && candidate.source_kind === "official_site" ? 3 : 0;
  const penalty_score = 0;
  const cross_source_confirmation_score = 0;
  const total = trust * 100 + sourceKind * 10 + identity * 5 + geography + officialBoost;
  return {
    candidate_score_total: total,
    candidate_score_breakdown: {
      source_type_score: sourceKind,
      identity_score: identity,
      geography_score: geography,
      field_support_score: trust,
      cross_source_confirmation_score,
      penalty_score,
    },
  };
}

function _scoreCandidate(candidate, field) {
  return scoreCandidateBreakdown(candidate, field).candidate_score_total;
}

function _describeCandidateRejection(candidate, field) {
  return `${candidate.source} was not selected for ${field} because it had weaker evidence (${candidate.source_kind}/${candidate.trust_tier}, identity ${candidate.identity_match}, geography ${candidate.geography_match}).`;
}

function _evidenceStrength(score) {
  if (score >= 250) {
    return "strong";
  }
  if (score >= 180) {
    return "medium";
  }
  return "weak";
}

function normalizeUrlFromDomain(domain) {
  if (typeof domain !== "string" || !domain.trim()) {
    return null;
  }
  const host = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  return host ? `https://${host}/` : null;
}

function readInputUrl(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const url = input.url;
  return typeof url === "string" && url.trim() ? url.trim() : null;
}

function extractSummaryStringField(summary, fieldName) {
  if (typeof summary !== "string" || !summary.trim()) {
    return null;
  }
  const escapedField = fieldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = summary.match(new RegExp(`"${escapedField}"\\s*:\\s*"([^"]+)"`, "i"));
  return match?.[1]?.trim() || null;
}

function deriveEventSourceUrl(event) {
  return (
    (typeof event.source_url === "string" && event.source_url.trim()
      ? event.source_url.trim()
      : null) ??
    readInputUrl(event.input) ??
    extractSummaryStringField(event.normalized_output_summary, "url") ??
    extractSummaryStringField(event.normalized_output_summary, "finalUrl") ??
    normalizeUrlFromDomain(event.domain ?? null)
  );
}

function deriveEventProvider(event) {
  return (
    (typeof event.provider_used === "string" && event.provider_used.trim()
      ? event.provider_used.trim()
      : null) ??
    (typeof event.provider === "string" && event.provider.trim() ? event.provider.trim() : null) ??
    extractSummaryStringField(event.normalized_output_summary, "provider")
  );
}

function deriveEventExtractor(event) {
  return (
    (typeof event.extractor_used === "string" && event.extractor_used.trim()
      ? event.extractor_used.trim()
      : null) ?? extractSummaryStringField(event.normalized_output_summary, "extractor")
  );
}

function candidateKey(candidate) {
  return candidate?.source_url ?? candidate?.source ?? candidate?.candidate_url ?? "unknown";
}

function normalizedConfidence(score, topScore) {
  if (!Number.isFinite(score) || score <= 0) {
    return 0.2;
  }
  if (!Number.isFinite(topScore) || topScore <= 0) {
    return 0.5;
  }
  const ratio = Math.max(0, Math.min(1, score / topScore));
  return Math.max(0.2, Math.min(0.99, 0.35 + ratio * 0.64));
}

function evidenceStrengthFromConfidence(confidence) {
  if (confidence >= 0.85) {
    return "strong";
  }
  if (confidence >= 0.6) {
    return "medium";
  }
  return "weak";
}

function buildAggregatedRejectionReason(field, candidate, winner) {
  const values = [...candidate.values];
  const valueText = values.length ? ` Values seen: ${values.join(" | ")}.` : "";
  return `${candidate.source} was rejected for ${field} because it ranked below ${winner.source} (score ${candidate.score} vs ${winner.score}; ${candidate.source_kind}/${candidate.trust_tier}, identity ${candidate.identity_match}, geography ${candidate.geography_match}).${valueText}`;
}

function buildWhySelectedReason(field, winner, runnerUp) {
  let margin = "";
  if (runnerUp) {
    if (winner.score !== runnerUp.score) {
      margin = ` It outranked ${runnerUp.source} (${winner.score} vs ${runnerUp.score}).`;
    } else if (
      field === "official_website" &&
      isHomepageUrl(winner.source_url ?? winner.source) &&
      !isHomepageUrl(runnerUp.source_url ?? runnerUp.source)
    ) {
      margin = ` It won the tie-break over ${runnerUp.source} because canonical homepage URLs outrank subpages when evidence scores tie (${winner.score} vs ${runnerUp.score}).`;
    } else {
      margin = ` It won the tie-break over ${runnerUp.source} using deterministic canonical ordering after a score tie (${winner.score} vs ${runnerUp.score}).`;
    }
  }
  return `Selected ${winner.source} for ${field} because it had the strongest combined evidence (${winner.source_kind}/${winner.trust_tier}, identity ${winner.identity_match}, geography ${winner.geography_match}).${margin}`;
}

function groupCandidatesForField(pool, field) {
  const grouped = new Map();
  for (const entry of pool) {
    const key = canonicalCandidateKeyForField(entry, field);
    const scored = scoreCandidateBreakdown(entry, field);
    const score = scored.candidate_score_total;
    const existing = grouped.get(key) ?? {
      key,
      source: entry.source,
      source_url: entry.source_url ?? entry.source ?? null,
      source_kind: entry.source_kind,
      trust_tier: entry.trust_tier,
      identity_match: entry.identity_match,
      geography_match: entry.geography_match,
      candidate_type: entry.candidate_type,
      values: new Set(),
      score,
      score_breakdown: scored.candidate_score_breakdown,
      bestEntry: entry,
      occurrences: 0,
    };
    existing.values.add(entry.value);
    existing.occurrences += 1;
    if (score > existing.score) {
      existing.score = score;
      existing.score_breakdown = scored.candidate_score_breakdown;
      existing.bestEntry = entry;
      existing.source = entry.source;
      existing.source_url = entry.source_url ?? entry.source ?? null;
      existing.source_kind = entry.source_kind;
      existing.trust_tier = entry.trust_tier;
      existing.identity_match = entry.identity_match;
      existing.geography_match = entry.geography_match;
      existing.candidate_type = entry.candidate_type;
    }
    grouped.set(key, existing);
  }
  const ranked = [...grouped.values()].toSorted((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }
    if (field === "official_website") {
      const leftHomepage = isHomepageUrl(left.source_url ?? left.source);
      const rightHomepage = isHomepageUrl(right.source_url ?? right.source);
      if (leftHomepage !== rightHomepage) {
        return Number(rightHomepage) - Number(leftHomepage);
      }
      const leftLength = (left.source_url ?? left.source ?? "").length;
      const rightLength = (right.source_url ?? right.source ?? "").length;
      if (leftLength !== rightLength) {
        return leftLength - rightLength;
      }
    }
    return (left.source_url ?? left.source ?? "").localeCompare(
      right.source_url ?? right.source ?? "",
    );
  });
  const topScore = ranked[0]?.score ?? 0;
  const tieEpsilon = 1;
  const tieDetected =
    ranked.length > 1 && Math.abs((ranked[0]?.score ?? 0) - (ranked[1]?.score ?? 0)) <= tieEpsilon;
  return ranked.map((candidate, index) => {
    const conf = normalizedConfidence(candidate.score, topScore);
    const field_signal_strength = {
      [field]: {
        confidence_score: conf,
        source_weight: sourceKindScore[candidate.source_kind] ?? 1,
        identity_weight: identityMatchScore[candidate.identity_match] ?? 1,
        geography_weight: geographyMatchScore[candidate.geography_match] ?? 1,
        supporting_signals: [`trust:${candidate.trust_tier}`, `source:${candidate.source_kind}`],
      },
    };
    return {
      ...candidate,
      rank: index + 1,
      confidence: conf,
      evidence_strength: evidenceStrengthFromConfidence(conf),
      candidate_score_breakdown: candidate.score_breakdown,
      tie_break:
        tieDetected && index <= 1
          ? {
              tie_detected: true,
              tie_candidates: ranked.slice(0, 2).map((c) => c.source_url ?? c.source),
              tie_break_rule_applied:
                field === "official_website"
                  ? "canonical_homepage_url_over_subpage"
                  : "lexicographic_url",
              tie_break_winner: ranked[0]?.source_url ?? ranked[0]?.source ?? null,
            }
          : null,
      field_signal_strength,
      evaluation_gate_passed: candidate.score >= topScore * 0.5,
      evaluation_gate_reason:
        candidate.score >= topScore * 0.5
          ? "meets_minimum_score_ratio"
          : "below_minimum_score_ratio",
    };
  });
}

function decisionFieldOrder(field) {
  const idx = RESOLVED_FIELDS.indexOf(field);
  return idx >= 0 ? idx : RESOLVED_FIELDS.length;
}

function decisionStageOrder(stage) {
  if (stage === "lifecycle") {
    return 0;
  }
  if (stage === "evaluation") {
    return 1;
  }
  if (stage === "final_selection") {
    return 2;
  }
  return 3;
}

function sortDecisionLog(decisions) {
  decisions.sort((left, right) => {
    const fieldDelta = decisionFieldOrder(left.field) - decisionFieldOrder(right.field);
    if (fieldDelta !== 0) {
      return fieldDelta;
    }
    const stageDelta =
      decisionStageOrder(left.decision_stage) - decisionStageOrder(right.decision_stage);
    if (stageDelta !== 0) {
      return stageDelta;
    }
    return (left.candidate_rank ?? 999) - (right.candidate_rank ?? 999);
  });
  return decisions;
}

function isConfidentWinner(field, winner) {
  if (!winner) {
    return false;
  }
  if (field === "official_website") {
    return (
      (winner.source_kind === "official_site" || winner.source_kind === "government") &&
      winner.identity_match !== "mismatch"
    );
  }
  if (field === "email") {
    return (
      winner.identity_match === "exact" ||
      winner.identity_match === "partial" ||
      winner.source_kind === "official_site" ||
      winner.source_kind === "government"
    );
  }
  if (field === "phone") {
    return (
      winner.source_kind === "official_site" ||
      winner.source_kind === "government" ||
      (winner.source_kind === "directory" && winner.identity_match !== "mismatch")
    );
  }
  if (field === "contact_name") {
    return (
      winner.identity_match === "exact" ||
      (winner.identity_match === "partial" &&
        ["official_site", "government"].includes(winner.source_kind))
    );
  }
  return true;
}

function buildCrossSourceConfirmations(entries) {
  const byFieldValue = new Map();
  for (const e of entries) {
    for (const field of ["phone", "email"]) {
      const vals = e.field_candidates?.[field] ?? [];
      for (const v of vals) {
        const k = `${field}:${String(v).toLowerCase().trim()}`;
        const list = byFieldValue.get(k) ?? [];
        list.push({ source_kind: e.source_kind, source: e.source });
        byFieldValue.set(k, list);
      }
    }
  }
  const out = [];
  for (const [k, list] of byFieldValue) {
    const kinds = new Set(list.map((l) => l.source_kind));
    if (kinds.size < 2) {
      continue;
    }
    const sep = k.indexOf(":");
    const field = k.slice(0, sep);
    const value = k.slice(sep + 1);
    out.push({
      field,
      value,
      cross_source_confirmed: true,
      supporting_sources: [...new Set(list.map((l) => l.source))],
      supporting_source_types: [...kinds],
    });
  }
  return out;
}

function computeQueryEffectiveness(run) {
  const rows = [];
  for (const ev of run.events ?? []) {
    if (ev.tool !== "web_search") {
      continue;
    }
    const sc = Array.isArray(ev.search_candidates) ? ev.search_candidates : [];
    const domains = sc
      .map((c) => (c.canonical_domain ?? c.domain ?? "").toLowerCase())
      .filter(Boolean);
    const unique = new Set(domains);
    const noise = sc.filter((c) => c.predicted_source_kind === "noise").length;
    const official = sc.some(
      (c) =>
        c.predicted_source_kind === "official_site" ||
        c.predicted_candidate_type === "official_site",
    );
    const dup = Math.max(0, domains.length - unique.size);
    rows.push({
      query_pattern: ev.query_pattern ?? null,
      step_number: ev.step_number ?? null,
      produced_candidate_count: sc.length,
      produced_unique_domains: unique.size,
      produced_fetchable_candidates: sc.filter((c) => c.predicted_source_kind !== "noise").length,
      produced_official_site_candidate: official,
      noise_ratio: sc.length ? noise / sc.length : 0,
      duplicate_ratio: sc.length ? dup / sc.length : 0,
    });
  }
  return rows;
}

function inferUnresolvedReason(field, pool, discoveredCandidates) {
  if (!Array.isArray(pool) || pool.length === 0) {
    if (field === "official_website") {
      return "no_verified_official_site";
    }
    if (field === "email") {
      return "no_email_extracted";
    }
    if (field === "phone") {
      return "no_business_phone_verified";
    }
    if (field === "contact_name") {
      return "no_verified_contact_name";
    }
    return "no_candidate_values";
  }
  const onlyNoisySources = pool.every(
    (entry) =>
      ["directory", "community", "social"].includes(entry.source_kind) ||
      entry.candidate_type === "people_lookup",
  );
  if (field === "phone" && onlyNoisySources) {
    return "noisy_phone_results_only";
  }
  if (
    field === "official_website" &&
    discoveredCandidates.every((entry) => entry.candidate_type !== "official_site")
  ) {
    return "no_verified_official_site";
  }
  if (onlyNoisySources) {
    return "directory_only_evidence";
  }
  return "identity_not_strong_enough";
}

function canonicalDomainFromEvent(event) {
  if (typeof event.canonical_domain === "string" && event.canonical_domain.trim()) {
    return event.canonical_domain.trim().toLowerCase();
  }
  const raw = deriveEventSourceUrl(event) ?? event.domain ?? "";
  if (!raw || typeof raw !== "string") {
    return null;
  }
  try {
    const u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return (
      String(raw)
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split("/")[0]
        ?.toLowerCase() ?? null
    );
  }
}

function buildCandidateEntries(run) {
  const entries = [];
  const discoveredCandidates = [];
  const fetchedCandidates = [];
  for (const event of run.events ?? []) {
    if (
      event.tool === "web_search" &&
      Array.isArray(event.search_candidates) &&
      event.search_candidates.length > 0
    ) {
      for (const sc of event.search_candidates) {
        const url = typeof sc.url === "string" ? sc.url : null;
        if (!url?.trim()) {
          continue;
        }
        const domain =
          typeof sc.canonical_domain === "string" && sc.canonical_domain.trim()
            ? sc.canonical_domain.trim().toLowerCase()
            : typeof sc.domain === "string"
              ? sc.domain.toLowerCase()
              : null;
        discoveredCandidates.push({
          url,
          domain: domain ?? "",
          canonical_domain: domain,
          candidate_type: sc.predicted_candidate_type ?? classifyCandidateType(domain ?? url),
          source_kind:
            sc.predicted_source_kind === "official_site"
              ? "official_site"
              : sc.predicted_source_kind === "directory"
                ? "directory"
                : sc.predicted_source_kind === "social"
                  ? "social"
                  : sc.predicted_source_kind === "community"
                    ? "community"
                    : sc.predicted_source_kind === "aggregator" ||
                        sc.predicted_source_kind === "noise"
                      ? "directory"
                      : classifySourceKind(domain ?? url),
          query_pattern: sc.query_pattern ?? event.query_pattern ?? null,
          discovered_by_query: sc.discovered_by_query ?? null,
          classification_reason: sc.classification_reason ?? null,
          rank: typeof sc.rank === "number" ? sc.rank : null,
          provider: event.provider_used ?? event.provider ?? null,
        });
      }
    } else if (event.tool === "web_search" && Array.isArray(event.top_domains)) {
      for (const domain of event.top_domains) {
        const url = normalizeUrlFromDomain(domain);
        if (!url) {
          continue;
        }
        const cd = canonicalDomainFromEvent({ domain, source_url: url });
        discoveredCandidates.push({
          url,
          domain: domain.toLowerCase(),
          canonical_domain: cd,
          candidate_type: classifyCandidateType(domain),
          source_kind: classifySourceKind(domain),
          query_pattern: event.query_pattern ?? null,
          provider: event.provider_used ?? event.provider ?? null,
        });
      }
    }
    const source_url = deriveEventSourceUrl(event);
    const providerUsed = deriveEventProvider(event);
    const extractorUsed = deriveEventExtractor(event);
    const source =
      source_url ?? event.domain ?? providerUsed ?? event.provider ?? event.tool ?? null;
    const candidateType =
      typeof event.candidate_type === "string"
        ? event.candidate_type
        : classifyCandidateType(event.domain ?? source_url ?? null);
    const sourceKind =
      typeof event.source_kind === "string"
        ? event.source_kind
        : sourceKindFromCandidateType(candidateType, event.domain ?? source_url ?? null);
    const resultState = inferLegacyResultState(event);
    const fieldCandidatesBase =
      event.field_candidates && typeof event.field_candidates === "object"
        ? { ...event.field_candidates }
        : {};
    if (Array.isArray(fieldCandidatesBase.official_website)) {
      fieldCandidatesBase.official_website = normalizeStringList(
        fieldCandidatesBase.official_website.map((value) => canonicalHomepageUrl(value) ?? value),
      );
    }
    if (
      source_url &&
      candidateType === "official_site" &&
      (!Array.isArray(fieldCandidatesBase.official_website) ||
        fieldCandidatesBase.official_website.length === 0)
    ) {
      fieldCandidatesBase.official_website = [canonicalHomepageUrl(source_url) ?? source_url];
    }
    const fieldCandidates =
      Object.keys(fieldCandidatesBase).length > 0 ? fieldCandidatesBase : null;
    const usableForFields = Array.isArray(event.usable_for_fields)
      ? [...event.usable_for_fields]
      : [];
    if (
      candidateType === "official_site" &&
      source_url &&
      !usableForFields.includes("official_website")
    ) {
      usableForFields.push("official_website");
    }
    const strengthenedMatch = strengthenOfficialSiteConfidence(
      candidateType,
      sourceKind,
      resultState,
      usableForFields,
      event.identity_match ??
        (sourceKind === "official_site" || sourceKind === "government" ? "partial" : "weak"),
      event.geography_match ??
        (sourceKind === "official_site" || sourceKind === "government" ? "partial" : "mismatch"),
    );
    if (!source && !fieldCandidates) {
      continue;
    }
    entries.push({
      step_number: event.step_number ?? null,
      tool: event.tool ?? null,
      source,
      source_url,
      source_kind: sourceKind,
      trust_tier:
        event.trust_tier ??
        (sourceKind === "official_site" || sourceKind === "government"
          ? "high"
          : sourceKind === "unknown"
            ? "medium"
            : "low"),
      identity_match: strengthenedMatch.identity_match,
      geography_match: strengthenedMatch.geography_match,
      candidate_type: candidateType,
      field_candidates: fieldCandidates ?? {},
      usable_for_fields: usableForFields,
      signals_found: Array.isArray(event.signals_found) ? event.signals_found : [],
      signals_missing: Array.isArray(event.signals_missing) ? event.signals_missing : [],
      status: event.status ?? null,
      result_state: resultState,
      provider_used: providerUsed,
      extractor_used: extractorUsed,
    });
    if (event.tool === "web_fetch" && source_url) {
      fetchedCandidates.push({
        candidate_url: source_url,
        canonical_candidate_url: canonicalHomepageUrl(source_url) ?? source_url,
        source_kind: sourceKind,
        candidate_type: candidateType,
        has_signals:
          (Array.isArray(event.signals_found) && event.signals_found.length > 0) ||
          (candidateType === "official_site" && source_url != null),
        usable_for_fields: usableForFields,
        result_state: resultState,
        status: event.status ?? null,
        fetch_reason_codes: Array.isArray(event.fetch_reason_codes)
          ? event.fetch_reason_codes
          : null,
      });
    }
  }
  return { entries, discoveredCandidates, fetchedCandidates };
}

function normalizeEventForExport(event) {
  const source_url = deriveEventSourceUrl(event);
  const candidateType =
    typeof event.candidate_type === "string"
      ? event.candidate_type
      : classifyCandidateType(event.domain ?? source_url ?? null);
  const sourceKind =
    typeof event.source_kind === "string"
      ? event.source_kind
      : sourceKindFromCandidateType(candidateType, event.domain ?? source_url ?? null);
  const resultState = inferLegacyResultState(event);
  const usableForFields = Array.isArray(event.usable_for_fields)
    ? [...event.usable_for_fields]
    : [];
  const fieldCandidates =
    event.field_candidates &&
    typeof event.field_candidates === "object" &&
    !Array.isArray(event.field_candidates)
      ? { ...event.field_candidates }
      : null;
  if (candidateType === "official_site" && source_url) {
    const canonicalUrl = canonicalHomepageUrl(source_url) ?? source_url;
    if (!usableForFields.includes("official_website")) {
      usableForFields.push("official_website");
    }
    if (fieldCandidates) {
      fieldCandidates.official_website = normalizeStringList(
        (Array.isArray(fieldCandidates.official_website)
          ? fieldCandidates.official_website
          : [canonicalUrl]
        ).map((value) => canonicalHomepageUrl(value) ?? value),
      );
    }
  }
  const strengthenedMatch = strengthenOfficialSiteConfidence(
    candidateType,
    sourceKind,
    resultState,
    usableForFields,
    event.identity_match ??
      (sourceKind === "official_site" || sourceKind === "government" ? "partial" : "weak"),
    event.geography_match ??
      (sourceKind === "official_site" || sourceKind === "government" ? "partial" : "mismatch"),
  );
  return {
    ...event,
    result_state: resultState,
    source_url,
    candidate_type: candidateType,
    source_kind: sourceKind,
    identity_match: strengthenedMatch.identity_match,
    geography_match: strengthenedMatch.geography_match,
    usable_for_fields:
      usableForFields.length > 0 ? usableForFields : (event.usable_for_fields ?? null),
    field_candidates: fieldCandidates ?? event.field_candidates ?? null,
  };
}

function resolveFieldResolutions(run) {
  const {
    entries: candidates,
    discoveredCandidates,
    fetchedCandidates,
  } = buildCandidateEntries(run);
  const field_resolution = {};
  const decisions = [];
  const conflicts = [];
  const candidate_pools = {};
  const selectedSources = new Set();
  const resolution_summary = {};
  const lifecycleMap = new Map();
  const candidateOutcomes = [];

  const touchLifecycle = (key, seed = {}) => {
    const existing = lifecycleMap.get(key) ?? {
      candidate_url: key,
      source_kind: seed.source_kind ?? "unknown",
      candidate_type: seed.candidate_type ?? "unknown",
      lifecycle: new Set(),
      evaluated_fields: new Set(),
      candidate_scores: {},
      decisions: [],
      rejection_reasons: new Set(),
      unresolved_reasons: new Set(),
      selected_fields: new Set(),
    };
    if (seed.source_kind && existing.source_kind === "unknown") {
      existing.source_kind = seed.source_kind;
    }
    if (seed.candidate_type && existing.candidate_type === "unknown") {
      existing.candidate_type = seed.candidate_type;
    }
    lifecycleMap.set(key, existing);
    return existing;
  };

  for (const discovered of discoveredCandidates) {
    const entry = touchLifecycle(discovered.url, discovered);
    entry.lifecycle.add("discovered");
  }

  const fetchedByCandidate = new Map();
  for (const fetched of fetchedCandidates) {
    const key = fetched.canonical_candidate_url ?? fetched.candidate_url;
    const existing = fetchedByCandidate.get(key) ?? fetched;
    const merged = {
      ...existing,
      has_signals: existing.has_signals || fetched.has_signals,
      usable_for_fields: normalizeStringList([
        ...(existing.usable_for_fields ?? []),
        ...(fetched.usable_for_fields ?? []),
      ]),
      result_state:
        existing.result_state === "results_found" ? existing.result_state : fetched.result_state,
      status: existing.status === "completed" ? existing.status : fetched.status,
    };
    fetchedByCandidate.set(key, merged);
  }

  for (const fetched of fetchedByCandidate.values()) {
    const status =
      fetched.result_state === "results_found" && fetched.has_signals
        ? "promising"
        : fetched.result_state === "results_found"
          ? "inconclusive"
          : "rejected";
    const entry = touchLifecycle(fetched.candidate_url, fetched);
    entry.lifecycle.add("fetched");
    if (status === "rejected") {
      entry.rejection_reasons.add(`fetch_${fetched.result_state ?? "failed"}`);
    }
    if (status === "inconclusive") {
      entry.unresolved_reasons.add("no_field_usable_signals");
    }
    decisions.push({
      decision_type: status === "rejected" ? "reject_candidate" : "select_candidate_for_fetch",
      decision_code: status === "rejected" ? "reject_candidate" : "select_candidate_for_fetch",
      reason_codes: status === "rejected" ? ["fetch_failed"] : ["high_search_rank"],
      decision_stage: "lifecycle",
      field: null,
      candidate_url: fetched.candidate_url,
      fetch_reason_codes: Array.isArray(fetched.fetch_reason_codes)
        ? fetched.fetch_reason_codes
        : null,
      selected_value: null,
      selected_source: fetched.candidate_url,
      rejected_source: status === "rejected" ? fetched.candidate_url : null,
      reason:
        status === "rejected"
          ? `Candidate fetch failed with ${fetched.result_state ?? "unknown"}.`
          : "Candidate selected for fetch investigation.",
      evidence_strength:
        status === "promising" ? "strong" : status === "inconclusive" ? "medium" : "medium",
      candidate_score: null,
      candidate_rank: null,
    });
  }

  for (const field of RESOLVED_FIELDS) {
    const pool = [];
    for (const candidate of candidates) {
      const values = candidate.field_candidates?.[field] ?? [];
      for (const value of values) {
        pool.push({ ...candidate, field, value });
      }
    }

    const candidate_count = pool.length;
    const investigatedCandidateCount = new Set(
      pool.map((entry) => entry.source_url ?? entry.source),
    ).size;
    const discoveredCandidateCount = new Set(discoveredCandidates.map((entry) => entry.url)).size;
    const rawDiscoveredCandidates = [...new Set(discoveredCandidates.map((entry) => entry.url))];
    if (!candidate_count) {
      const unresolved_reason = inferUnresolvedReason(field, pool, discoveredCandidates);
      field_resolution[field] = {
        status: "unresolved",
        winning_source: null,
        candidate_count: 0,
        raw_candidate_value_count: 0,
        evaluated_candidate_count: 0,
        investigated_candidate_count: 0,
        discovered_candidate_count: discoveredCandidateCount,
        unresolved_code: unresolved_reason,
        unresolved_reason,
        likely_best_candidate: null,
        likely_best_candidate_reason: null,
        rejection_reasons: ["No candidate values were captured in tool traces."],
        final_decision_summary: `No confident ${field} candidate found.`,
        raw_discovered_candidates: rawDiscoveredCandidates,
        normalized_evaluated_candidates: [],
        candidate_rankings: [],
      };
      resolution_summary[field] = `unresolved:${unresolved_reason}`;
      decisions.push({
        decision_type: "final_decision_summary",
        decision_stage: "final_selection",
        field,
        candidate_url: null,
        selected_value: null,
        selected_source: null,
        rejected_source: null,
        reason: unresolved_reason,
        evidence_strength: "weak",
        candidate_score: null,
        candidate_rank: null,
      });
      continue;
    }

    const rankedCandidates = groupCandidatesForField(pool, field);
    const winner = rankedCandidates[0];
    const runnerUp = rankedCandidates[1] ?? null;
    const winnerScore = winner.score;
    const winnerValue = [...winner.values][0] ?? null;
    const confident = isConfidentWinner(field, winner.bestEntry);
    const normalizedEvaluatedCandidates = rankedCandidates.map(
      (candidate) => candidate.source_url ?? candidate.source ?? null,
    );
    const evaluatedCandidateCount = normalizedEvaluatedCandidates.filter(Boolean).length;
    if (confident) {
      selectedSources.add(winner.source);
      selectedSources.add(
        canonicalHomepageUrl(winner.source_url ?? winner.source) ?? winner.source,
      );
    }

    const rejection_reasons = [];
    for (const candidate of rankedCandidates) {
      const lifecycleEntry = touchLifecycle(candidate.key, candidate);
      lifecycleEntry.lifecycle.add("evaluated");
      lifecycleEntry.evaluated_fields.add(field);
      lifecycleEntry.candidate_scores[field] = candidate.score;
      lifecycleEntry.decisions.push(`${field}:${candidate.rank}`);
    }

    for (const rejected of rankedCandidates.slice(1)) {
      const aggregatedReason = buildAggregatedRejectionReason(field, rejected, winner);
      rejection_reasons.push(aggregatedReason);
      const lifecycleEntry = touchLifecycle(rejected.key, rejected);
      lifecycleEntry.lifecycle.add("rejected");
      lifecycleEntry.rejection_reasons.add(aggregatedReason);
      decisions.push({
        decision_type: "reject_candidate",
        decision_stage: "evaluation",
        field,
        decision_code: "reject_candidate",
        reason_codes: ["weaker_source_type"],
        candidate_url: rejected.source_url ?? rejected.source ?? null,
        selected_value: winnerValue,
        selected_source: winner.source,
        rejected_source: rejected.source,
        rejection_code: "duplicate_of_stronger_candidate",
        reason: aggregatedReason,
        evidence_strength: rejected.evidence_strength,
        candidate_score: rejected.score,
        candidate_rank: rejected.rank,
      });
    }

    const distinctValues = [...new Set(pool.map((entry) => entry.value))];
    if (distinctValues.length > 1) {
      const supporting_source_count_by_value = {};
      for (const v of distinctValues) {
        supporting_source_count_by_value[v] = pool.filter((entry) => entry.value === v).length;
      }
      conflicts.push({
        field,
        values: pool.map((entry) => ({ value: entry.value, source: entry.source })),
        selected_value: winnerValue,
        selection_reason: buildWhySelectedReason(field, winner, runnerUp),
        distinct_value_count: distinctValues.length,
        supporting_source_count_by_value,
        selected_value_support_count: supporting_source_count_by_value[winnerValue] ?? 0,
        rejected_value_support_count:
          candidate_count - (supporting_source_count_by_value[winnerValue] ?? 0),
      });
    }

    field_resolution[field] = {
      status: confident ? "resolved" : "unresolved",
      winning_source: confident ? winner.source : null,
      candidate_count: evaluatedCandidateCount,
      raw_candidate_value_count: candidate_count,
      evaluated_candidate_count: evaluatedCandidateCount,
      investigated_candidate_count: investigatedCandidateCount,
      discovered_candidate_count: rawDiscoveredCandidates.length,
      unresolved_reason: confident
        ? null
        : inferUnresolvedReason(field, pool, discoveredCandidates),
      unresolved_code: confident ? null : inferUnresolvedReason(field, pool, discoveredCandidates),
      likely_best_candidate: winner.source,
      likely_best_candidate_reason: `Top score ${winnerScore} from ${winner.source_kind}/${winner.trust_tier}.`,
      rejection_reasons,
      final_decision_summary: confident
        ? buildWhySelectedReason(field, winner, runnerUp)
        : `Field remained unresolved because ${inferUnresolvedReason(field, pool, discoveredCandidates)}.`,
      raw_discovered_candidates: rawDiscoveredCandidates,
      normalized_evaluated_candidates: normalizedEvaluatedCandidates,
      candidate_rankings: rankedCandidates.map((candidate) => ({
        candidate_url: candidate.source_url ?? candidate.source ?? null,
        candidate_score: candidate.score,
        candidate_score_breakdown:
          candidate.candidate_score_breakdown ?? candidate.score_breakdown ?? null,
        candidate_rank: candidate.rank,
        evidence_strength: candidate.evidence_strength,
        candidate_values: [...candidate.values],
        tie_break: candidate.tie_break ?? null,
        field_signal_strength: candidate.field_signal_strength ?? null,
        evaluation_gate_passed: candidate.evaluation_gate_passed ?? null,
        evaluation_gate_reason: candidate.evaluation_gate_reason ?? null,
      })),
    };
    if (confident) {
      resolution_summary[field] = `resolved:${winnerValue}`;
      const lifecycleEntry = touchLifecycle(winner.key, winner);
      lifecycleEntry.lifecycle.add("selected");
      lifecycleEntry.selected_fields.add(field);
      decisions.push({
        decision_type: "final_decision_summary",
        decision_stage: "final_selection",
        field,
        candidate_url: winner.source_url ?? winner.source ?? null,
        selected_value: winnerValue,
        selected_source: winner.source,
        rejected_source: null,
        reason: buildWhySelectedReason(field, winner, runnerUp),
        evidence_strength: winner.evidence_strength,
        candidate_score: winner.score,
        candidate_rank: winner.rank,
      });
    } else {
      const unresolvedReason = inferUnresolvedReason(field, pool, discoveredCandidates);
      resolution_summary[field] = `unresolved:${unresolvedReason}`;
      decisions.push({
        decision_type: "final_decision_summary",
        decision_stage: "final_selection",
        field,
        candidate_url: winner.source_url ?? winner.source ?? null,
        selected_value: null,
        selected_source: null,
        rejected_source: winner.source,
        reason: unresolvedReason,
        evidence_strength: winner.evidence_strength,
        candidate_score: winner.score,
        candidate_rank: winner.rank,
      });
      const lifecycleEntry = touchLifecycle(winner.key, winner);
      lifecycleEntry.unresolved_reasons.add(unresolvedReason);
    }
  }

  const discoveredDomains = [...new Set(discoveredCandidates.map((entry) => entry.domain))];
  if (discoveredDomains.length > 1) {
    candidate_pools.official_website = {
      pool_type: "discovered_domains",
      values: discoveredCandidates.map((entry) => ({ value: entry.url, source: entry.domain })),
      note: "Search discovered multiple candidate domains before final field resolution.",
    };
  }

  for (const lifecycleEntry of lifecycleMap.values()) {
    const stages = [
      "discovered",
      "deduped",
      "selected_for_fetch",
      "fetched",
      "evaluated",
      "selected",
      "rejected",
    ].filter((stage) => lifecycleEntry.lifecycle.has(stage));
    const candidate_status = lifecycleEntry.selected_fields.size
      ? "selected"
      : lifecycleEntry.lifecycle.has("rejected")
        ? "rejected"
        : lifecycleEntry.lifecycle.has("evaluated") || lifecycleEntry.lifecycle.has("fetched")
          ? "inconclusive"
          : "inconclusive";
    let candidate_role = "discovered_candidate";
    if (candidate_status === "selected") {
      candidate_role = "winning_candidate";
    } else if (lifecycleEntry.lifecycle.has("evaluated")) {
      candidate_role = candidate_status === "rejected" ? "evaluated_candidate" : "final_contender";
    } else if (lifecycleEntry.lifecycle.has("fetched")) {
      candidate_role = "evaluated_candidate";
    }
    candidateOutcomes.push({
      candidate_url: lifecycleEntry.candidate_url,
      candidate_status,
      candidate_role,
      rejection_reason: [...lifecycleEntry.rejection_reasons].join(" | ") || null,
      unresolved_reason: [...lifecycleEntry.unresolved_reasons].join(" | ") || null,
      source_kind: lifecycleEntry.source_kind,
      candidate_type: lifecycleEntry.candidate_type,
      lifecycle: stages,
      evaluated_fields: [...lifecycleEntry.evaluated_fields].toSorted((a, b) =>
        String(a).localeCompare(String(b)),
      ),
      candidate_scores: lifecycleEntry.candidate_scores,
      selected_fields: [...lifecycleEntry.selected_fields].toSorted((a, b) =>
        String(a).localeCompare(String(b)),
      ),
    });
  }

  decisions.sort((left, right) => {
    const fieldDelta = decisionFieldOrder(left.field) - decisionFieldOrder(right.field);
    if (fieldDelta !== 0) {
      return fieldDelta;
    }
    const stageDelta =
      decisionStageOrder(left.decision_stage) - decisionStageOrder(right.decision_stage);
    if (stageDelta !== 0) {
      return stageDelta;
    }
    return (left.candidate_rank ?? 999) - (right.candidate_rank ?? 999);
  });

  const seenDecisionKeys = new Set();
  const dedupedDecisions = decisions.filter((d) => {
    const k = `${d.decision_type ?? ""}|${d.field ?? ""}|${d.candidate_url ?? ""}|${d.decision_stage ?? ""}|${d.rejected_source ?? ""}|${d.reason ?? ""}`;
    if (seenDecisionKeys.has(k)) {
      return false;
    }
    seenDecisionKeys.add(k);
    return true;
  });

  const cross_source_confirmations = buildCrossSourceConfirmations(candidates);

  return {
    field_resolution,
    decisions: dedupedDecisions,
    conflicts,
    candidates,
    selectedSources,
    discoveredCandidates,
    candidateOutcomes,
    candidate_pools,
    resolution_summary,
    cross_source_confirmations,
  };
}

/**
 * Heuristic run-level summary from normalized tool-trace steps.
 * @param {{ events: object[], runId: string, contractorId: string | null, startedAt: string | null, endedAt: string | null, steps: number }} run
 */
function buildTraceSummary(run, fieldResolutionResult) {
  const events = run.events ?? [];
  const queryPatterns = new Set();
  const successfulStrategies = new Set();
  const failedStrategies = new Set();
  const sourcesAttempted = new Set();
  const observations = [];
  const httpStatusHits = [];
  const directoryHosts = [];
  const routingChains = new Set();
  const selectedProviders = new Set();
  const selectedExtractors = new Set();
  const officialSiteCandidatesDiscovered = new Set();
  const directoryCandidatesDiscovered = new Set();
  const noisyCandidatesDiscovered = new Set();
  const officialSiteCandidatesRejected = [];
  let fetchedCandidateCount = 0;
  let escalatedProviderCount = 0;
  let escalatedExtractorCount = 0;

  for (const ev of events) {
    const tool = typeof ev.tool === "string" ? ev.tool : "";
    const lifecycle = typeof ev.status === "string" ? ev.status : "";
    const rs = inferLegacyResultState(ev);
    const providerUsed = deriveEventProvider(ev);
    const extractorUsed = deriveEventExtractor(ev);
    const sourceUrl = deriveEventSourceUrl(ev);
    const candidateType =
      typeof ev.candidate_type === "string"
        ? ev.candidate_type
        : classifyCandidateType(ev.domain ?? sourceUrl ?? null);

    if (typeof ev.query_pattern === "string" && ev.query_pattern.trim()) {
      queryPatterns.add(ev.query_pattern.trim());
    }

    if (providerUsed) {
      selectedProviders.add(providerUsed.toLowerCase());
      sourcesAttempted.add(`${tool}:provider:${providerUsed.toLowerCase()}`);
    }
    if (Array.isArray(ev.top_domains)) {
      for (const d of ev.top_domains) {
        if (typeof d === "string" && d.trim()) {
          const domain = d.trim().toLowerCase();
          const url = normalizeUrlFromDomain(domain);
          const candidateType = classifyCandidateType(domain);
          sourcesAttempted.add(`search_result_domain:${domain}`);
          if (candidateType === "official_site") {
            officialSiteCandidatesDiscovered.add(url ?? domain);
          } else if (candidateType === "directory") {
            directoryCandidatesDiscovered.add(url ?? domain);
          } else {
            noisyCandidatesDiscovered.add(url ?? domain);
          }
        }
      }
    }
    if (Array.isArray(ev.search_candidates)) {
      for (const sc of ev.search_candidates) {
        const rawUrl = typeof sc.url === "string" ? sc.url : "";
        if (!rawUrl.trim()) {
          continue;
        }
        const host = (sc.canonical_domain ?? sc.domain ?? "").toLowerCase();
        const url = normalizeUrlFromDomain(host) ?? rawUrl;
        const isOfficial =
          sc.predicted_source_kind === "official_site" ||
          sc.predicted_candidate_type === "official_site" ||
          classifyCandidateType(host || rawUrl) === "official_site";
        sourcesAttempted.add(`search_candidate:${host || url}`);
        if (isOfficial) {
          officialSiteCandidatesDiscovered.add(url);
        } else if (
          sc.predicted_source_kind === "directory" ||
          classifyCandidateType(host || rawUrl) === "directory"
        ) {
          directoryCandidatesDiscovered.add(url);
        } else {
          noisyCandidatesDiscovered.add(url);
        }
      }
    }
    if (typeof ev.domain === "string" && ev.domain.trim()) {
      const host = ev.domain.trim().toLowerCase();
      sourcesAttempted.add(`web_fetch_host:${host}`);
      if (
        candidateType === "directory" ||
        candidateType === "social_profile" ||
        candidateType === "community_profile" ||
        candidateType === "people_lookup"
      ) {
        directoryHosts.push(host);
      }
    }
    if (extractorUsed) {
      sourcesAttempted.add(`${tool}:extractor:${extractorUsed.toLowerCase()}`);
    }
    if (Array.isArray(ev.provider_chain_attempted)) {
      for (const provider of ev.provider_chain_attempted) {
        if (typeof provider === "string" && provider.trim()) {
          sourcesAttempted.add(`${tool}_provider_chain:${provider.trim().toLowerCase()}`);
        }
      }
    }
    if (Array.isArray(ev.extractor_chain_attempted)) {
      for (const extractor of ev.extractor_chain_attempted) {
        if (typeof extractor === "string" && extractor.trim()) {
          sourcesAttempted.add(`${tool}_extractor_chain:${extractor.trim().toLowerCase()}`);
        }
      }
    }

    if (Array.isArray(ev.routing_attempts) && ev.routing_attempts.length > 0) {
      const chain = ev.routing_attempts
        .map((a) => {
          const p = typeof a.provider === "string" ? a.provider : "?";
          const rs = typeof a.result_state === "string" ? a.result_state : "?";
          const sk = a.skipped ? " (skipped)" : "";
          return `${p} → ${rs}${sk}`;
        })
        .join(" · ");
      routingChains.add(chain);
      for (const a of ev.routing_attempts) {
        if (typeof a.provider === "string" && a.provider.trim()) {
          sourcesAttempted.add(`${tool}_routing:${a.provider.trim().toLowerCase()}`);
        }
      }
      if (ev.tool === "web_search" && ev.routing_attempts.length > 1) {
        escalatedProviderCount += ev.routing_attempts.length - 1;
      }
      if (ev.tool === "web_fetch" && ev.routing_attempts.length > 1) {
        escalatedExtractorCount += ev.routing_attempts.length - 1;
      }
    }

    if (tool === "web_search") {
      const provider = providerUsed ?? "unknown";
      const queryPattern =
        typeof ev.query_pattern === "string" && ev.query_pattern ? ev.query_pattern : "unknown";
      const topDomains = Array.isArray(ev.top_domains)
        ? ev.top_domains.filter((domain) => typeof domain === "string")
        : [];
      const domainKinds = topDomains.map((domain) => classifyCandidateType(domain));
      const domainClass =
        domainKinds.length === 0
          ? "none"
          : domainKinds.every((kind) => kind === "directory")
            ? "directory_heavy"
            : domainKinds.every((kind) => kind === "people_lookup")
              ? "people_lookup_heavy"
              : domainKinds.some((kind) => kind === "official_site")
                ? "official_present"
                : "mixed";
      if (lifecycle === "completed" && rs === "results_found") {
        successfulStrategies.add(`web_search:results_found:${provider}:${domainClass}`);
        if (domainClass === "directory_heavy" || domainClass === "people_lookup_heavy") {
          failedStrategies.add(`web_search:noisy_results:${provider}:${queryPattern}`);
        }
      } else if (rs && rs !== "results_found") {
        failedStrategies.add(`web_search:${rs}:${provider}:${queryPattern}`);
      }
    }

    if (tool === "web_fetch") {
      const extractor = extractorUsed ?? providerUsed ?? "unknown";
      const domain =
        typeof ev.domain === "string" && ev.domain ? ev.domain.toLowerCase() : "unknown";
      const domainClass = candidateType ?? classifyCandidateType(domain);
      if (lifecycle === "completed" && rs === "results_found" && extractor) {
        selectedExtractors.add(extractor.toLowerCase());
      }
      if (sourceUrl || typeof ev.domain === "string") {
        fetchedCandidateCount += 1;
      }
      if (lifecycle === "completed" && rs === "results_found") {
        successfulStrategies.add(`web_fetch:results_found:${extractor}:${domainClass}`);
        if (!Array.isArray(ev.usable_for_fields) || ev.usable_for_fields.length === 0) {
          failedStrategies.add(`web_fetch:no_usable_signals:${extractor}:${domain}`);
        }
      } else if (rs && rs !== "results_found") {
        failedStrategies.add(`web_fetch:${rs}:${extractor}:${domain}`);
      }
      if (typeof ev.http_status === "number" && ev.http_status >= 400) {
        httpStatusHits.push(ev.http_status);
      }
      if (ev.geography_match === "mismatch") {
        failedStrategies.add("official_site_search:mismatched_geography");
      }
    }

    if (tool === "browser" && lifecycle === "completed" && rs === "results_found") {
      selectedExtractors.add("browser");
      successfulStrategies.add("tool:browser:output");
    }
    if (tool === "browser" && rs !== "results_found" && lifecycle === "failed") {
      failedStrategies.add("tool:browser:failed");
    }

    if (
      tool !== "web_search" &&
      tool !== "web_fetch" &&
      tool !== "browser" &&
      lifecycle === "completed" &&
      rs === "results_found"
    ) {
      successfulStrategies.add(`tool:${tool}:output`);
    }
    if (
      tool !== "web_search" &&
      tool !== "web_fetch" &&
      tool !== "browser" &&
      lifecycle === "failed"
    ) {
      failedStrategies.add(`tool:${tool}:failed`);
    }
  }

  if (directoryHosts.length >= 3) {
    observations.push("Directory/social-heavy fetch pattern; consider official-site strategy.");
  }
  const badLoop = httpStatusHits.filter((code) => code === 403 || code === 404).length;
  if (badLoop >= 2) {
    observations.push("Repeated HTTP 403/404 on fetch steps.");
  }

  const fetchMix = {
    official_site: 0,
    directory: 0,
    social: 0,
    community: 0,
    people_lookup: 0,
    unknown: 0,
  };
  for (const ev of events) {
    if (ev.tool !== "web_fetch") {
      continue;
    }
    const ct =
      typeof ev.candidate_type === "string"
        ? ev.candidate_type
        : classifyCandidateType(ev.domain ?? deriveEventSourceUrl(ev));
    if (ct === "official_site") {
      fetchMix.official_site += 1;
    } else if (ct === "directory") {
      fetchMix.directory += 1;
    } else if (ct === "social_profile") {
      fetchMix.social += 1;
    } else if (ct === "community_profile") {
      fetchMix.community += 1;
    } else if (ct === "people_lookup") {
      fetchMix.people_lookup += 1;
    } else {
      fetchMix.unknown += 1;
    }
  }
  const operational_findings = {
    fetch_mix: fetchMix,
    official_site_found_after_query_pattern:
      officialSiteCandidatesDiscovered.size > 0 ? "present_in_search_top_domains" : "none",
    error_rates: {
      http_403_404_loop_count: badLoop,
    },
    domain_fetch_outcomes: directoryHosts.length,
  };

  for (const chain of routingChains) {
    observations.push(`Web tool routing: ${String(chain)}`);
  }
  const resolvedStatuses = fieldResolutionResult.field_resolution;
  const fields_found_count = RESOLVED_FIELDS.filter(
    (field) => resolvedStatuses[field]?.status === "resolved",
  ).length;
  const fields_missing_count = RESOLVED_FIELDS.length - fields_found_count;
  const official_site_found =
    resolvedStatuses.official_website?.status === "resolved" ||
    fieldResolutionResult.candidates.some(
      (candidate) =>
        candidate.candidate_type === "official_site" &&
        candidate.result_state === "results_found" &&
        (candidate.source_url || candidate.source),
    );
  const directory_fallback_used =
    fieldResolutionResult.candidates.some(
      (candidate) =>
        ["directory", "social", "community"].includes(candidate.source_kind) ||
        candidate.candidate_type === "people_lookup",
    ) ||
    fieldResolutionResult.discoveredCandidates.some(
      (candidate) => candidate.candidate_type !== "official_site",
    );
  const strongest_source_type =
    fieldResolutionResult.candidates
      .filter((candidate) => fieldResolutionResult.selectedSources.has(candidate.source))
      .toSorted(
        (left, right) =>
          (sourceKindScore[right.source_kind] ?? 0) - (sourceKindScore[left.source_kind] ?? 0),
      )[0]?.source_kind ?? "unknown";
  const contradictory_fields = [
    ...new Set(fieldResolutionResult.conflicts.map((conflict) => conflict.field)),
  ];
  const selectedSourceUrls = new Set(
    [...fieldResolutionResult.selectedSources]
      .map((value) => canonicalHomepageUrl(value) ?? value)
      .filter(Boolean),
  );
  for (const candidateUrl of officialSiteCandidatesDiscovered) {
    if (!selectedSourceUrls.has(candidateUrl)) {
      officialSiteCandidatesRejected.push({
        url: candidateUrl,
        reason: "not_selected_as_confident_source",
      });
    }
  }
  const official_site_candidates_rejected_count = officialSiteCandidatesRejected.length;
  const usable_candidates_count = fieldResolutionResult.candidates.filter(
    (candidate) =>
      Array.isArray(candidate.usable_for_fields) && candidate.usable_for_fields.length > 0,
  ).length;

  const query_effectiveness = computeQueryEffectiveness(run);
  const discoveredUrls = fieldResolutionResult.discoveredCandidates.map((d) => d.url);
  const evaluatedUrls = new Set(
    fieldResolutionResult.candidates.map((c) => c.source_url ?? c.source).filter(Boolean),
  );
  const funnel = {
    discovered_candidate_count: discoveredUrls.length,
    deduped_candidate_count: new Set(
      fieldResolutionResult.discoveredCandidates.map(
        (d) => d.canonical_domain ?? d.domain ?? d.url,
      ),
    ).size,
    selected_for_fetch_count: fetchedCandidateCount,
    fetch_success_count: fieldResolutionResult.candidates.filter(
      (c) => c.tool === "web_fetch" && inferLegacyResultState(c) === "results_found",
    ).length,
    evaluated_candidate_count: fieldResolutionResult.candidates.length,
    selected_candidate_count: fieldResolutionResult.selectedSources.size,
  };

  const domain_noise_summary = [];
  const domainAgg = new Map();
  for (const ev of events) {
    const dom = typeof ev.canonical_domain === "string" ? ev.canonical_domain : ev.domain;
    if (!dom || typeof dom !== "string") {
      continue;
    }
    const key = dom.toLowerCase();
    const row = domainAgg.get(key) ?? {
      domain: key,
      times_seen: 0,
      times_fetched: 0,
      usable_signal_count: 0,
      noise_classification: "unknown",
    };
    row.times_seen += 1;
    if (ev.tool === "web_fetch") {
      row.times_fetched += 1;
    }
    if (Array.isArray(ev.usable_for_fields) && ev.usable_for_fields.length > 0) {
      row.usable_signal_count += 1;
    }
    const ct =
      typeof ev.candidate_type === "string"
        ? ev.candidate_type
        : classifyCandidateType(ev.domain ?? "");
    row.noise_classification =
      ct === "official_site"
        ? "low_noise"
        : ct === "directory" || ct === "people_lookup"
          ? "high_noise"
          : "medium_noise";
    domainAgg.set(key, row);
  }
  for (const v of domainAgg.values()) {
    domain_noise_summary.push(v);
  }
  domain_noise_summary.sort((a, b) => b.times_seen - a.times_seen);

  const search_rounds = [];
  let round = 0;
  let lastPattern = null;
  for (const ev of events) {
    if (ev.tool !== "web_search" || ev.status !== "completed") {
      continue;
    }
    const qp = ev.query_pattern ?? "unknown";
    if (qp !== lastPattern) {
      round += 1;
      lastPattern = qp;
      search_rounds.push({
        search_round: round,
        round_goal: `search:${qp}`,
        queries: [qp],
        candidate_count: Array.isArray(ev.search_candidates)
          ? ev.search_candidates.length
          : (ev.top_domains?.length ?? 0),
      });
    } else if (search_rounds.length > 0) {
      const cur = search_rounds[search_rounds.length - 1];
      if (!cur.queries.includes(qp)) {
        cur.queries.push(qp);
      }
      cur.candidate_count += Array.isArray(ev.search_candidates)
        ? ev.search_candidates.length
        : (ev.top_domains?.length ?? 0);
    }
  }

  const investigation_gaps = [];
  for (const field of RESOLVED_FIELDS) {
    const fr = fieldResolutionResult.field_resolution[field];
    if (fr?.status !== "unresolved") {
      continue;
    }
    const notFetched = discoveredUrls.filter((u) => !evaluatedUrls.has(u));
    investigation_gaps.push({
      field,
      high_priority_candidates_not_fetched: notFetched.slice(0, 5),
      reason_not_fetched: notFetched.length
        ? "candidate_urls_not_selected_for_web_fetch"
        : "no_discovered_urls",
    });
  }

  const builder_summary = {
    repeatable_failures: [...failedStrategies].slice(0, 12),
    likely_tool_opportunities: observations.slice(0, 8),
    likely_skill_opportunities: [],
    highest_noise_sources: domain_noise_summary
      .filter((d) => d.noise_classification === "high_noise")
      .slice(0, 8),
    highest_value_queries: query_effectiveness.slice(0, 8),
    highest_value_signals: fieldResolutionResult.cross_source_confirmations?.slice(0, 8) ?? [],
  };

  let outcome = "partial_resolved";
  let outcome_reason = "At least one target field resolved; additional fields remain unresolved.";
  const importantFieldsResolved =
    resolvedStatuses.official_website?.status === "resolved" &&
    resolvedStatuses.phone?.status === "resolved" &&
    resolvedStatuses.email?.status === "resolved";
  const meaningfulInvestigation =
    fieldResolutionResult.discoveredCandidates.length > 0 ||
    fieldResolutionResult.candidates.length > 0 ||
    fetchedCandidateCount > 0;
  if (fields_found_count === 0) {
    if (meaningfulInvestigation) {
      outcome = "unresolved";
      outcome_reason = "Investigation completed, but no target fields were confidently resolved.";
    } else {
      outcome = "failed_execution";
      outcome_reason = "Tooling failed before meaningful candidate investigation.";
    }
  } else if (fields_found_count === RESOLVED_FIELDS.length || importantFieldsResolved) {
    outcome = "resolved";
    outcome_reason =
      fields_found_count === RESOLVED_FIELDS.length
        ? "All target fields were resolved."
        : "All expected high-confidence fields were resolved.";
  }

  return {
    queryPatterns: [...queryPatterns].toSorted((a, b) => String(a).localeCompare(String(b))),
    successfulStrategies: [...successfulStrategies].toSorted((a, b) =>
      String(a).localeCompare(String(b)),
    ),
    failedStrategies: [...failedStrategies].toSorted((a, b) => String(a).localeCompare(String(b))),
    sourcesAttempted: [...sourcesAttempted].toSorted((a, b) => String(a).localeCompare(String(b))),
    outcome,
    outcome_reason,
    fields_found_count,
    fields_missing_count,
    official_site_found,
    directory_fallback_used,
    strongest_source_type,
    selected_providers: [...selectedProviders].toSorted((a, b) =>
      String(a).localeCompare(String(b)),
    ),
    selected_extractors: [...selectedExtractors].toSorted((a, b) =>
      String(a).localeCompare(String(b)),
    ),
    contradictory_fields,
    official_site_candidates_rejected_count,
    official_site_candidates_discovered: [...officialSiteCandidatesDiscovered].toSorted((a, b) =>
      String(a).localeCompare(String(b)),
    ),
    official_site_candidates_rejected: officialSiteCandidatesRejected,
    directory_candidates_discovered: [...directoryCandidatesDiscovered].toSorted((a, b) =>
      String(a).localeCompare(String(b)),
    ),
    noisy_candidates_discovered: [...noisyCandidatesDiscovered].toSorted((a, b) =>
      String(a).localeCompare(String(b)),
    ),
    fetched_candidate_count: fetchedCandidateCount,
    official_site_candidates_discovered_count: officialSiteCandidatesDiscovered.size,
    directory_candidates_count: directoryCandidatesDiscovered.size,
    noisy_candidates_count: noisyCandidatesDiscovered.size,
    escalated_provider_count: escalatedProviderCount,
    escalated_extractor_count: escalatedExtractorCount,
    usable_candidates_count,
    observations,
    operational_findings,
    query_effectiveness,
    funnel,
    domain_noise_summary,
    search_rounds,
    investigation_gaps,
    builder_summary,
  };
}

function buildToolTraceEnvelope(run) {
  return {
    runId: run.runId,
    contractorId: run.contractorId ?? null,
    startedAt: run.startedAt ?? null,
    endedAt: run.endedAt ?? null,
    steps: (run.events ?? []).map((event) => normalizeEventForExport(event)),
  };
}

function attachEnrichment(run) {
  const fieldResolutionResult = resolveFieldResolutions(run);
  const toolTrace = buildToolTraceEnvelope(run);
  const traceSummary = buildTraceSummary(run, fieldResolutionResult);
  const decision_log = [...fieldResolutionResult.decisions];
  for (const event of run.events ?? []) {
    if (!Array.isArray(event.routing_attempts) || event.routing_attempts.length <= 1) {
      continue;
    }
    const decision_type = event.tool === "web_fetch" ? "escalate_extractor" : "escalate_provider";
    for (const attempt of event.routing_attempts.slice(0, -1)) {
      decision_log.push({
        decision_type,
        decision_stage: "lifecycle",
        field: null,
        candidate_url: null,
        selected_value: null,
        selected_source: event.provider_used ?? event.extractor_used ?? null,
        rejected_source: attempt.provider ?? null,
        reason: `Escalated after ${attempt.provider} returned ${attempt.result_state}.`,
        evidence_strength:
          attempt.result_state === "http_error" || attempt.result_state === "blocked"
            ? "strong"
            : "medium",
        candidate_score: null,
        candidate_rank: null,
      });
    }
  }
  sortDecisionLog(decision_log);
  const rawDisc = fieldResolutionResult.discoveredCandidates.map((d) => d.url);
  const evalUrls = [
    ...new Set(
      fieldResolutionResult.candidates.map((c) => c.source_url ?? c.source).filter(Boolean),
    ),
  ];
  const mergedPools = {
    ...fieldResolutionResult.candidate_pools,
    raw_discovered_candidates: rawDisc,
    canonical_candidates: rawDisc,
    deduped_candidates: [
      ...new Set(
        fieldResolutionResult.discoveredCandidates.map((d) => d.canonical_domain ?? d.url),
      ),
    ],
    evaluated_candidates: evalUrls,
    final_ranked_candidates: evalUrls,
  };

  return {
    ...run,
    enrichment: {
      outcome: traceSummary.outcome,
      fields_found_count: traceSummary.fields_found_count,
      fields_missing_count: traceSummary.fields_missing_count,
      official_site_found: traceSummary.official_site_found,
      directory_fallback_used: traceSummary.directory_fallback_used,
      decision_log,
      field_resolution: fieldResolutionResult.field_resolution,
      conflicts: fieldResolutionResult.conflicts,
      candidate_outcomes: fieldResolutionResult.candidateOutcomes,
      candidate_pools: mergedPools,
      resolution_summary: fieldResolutionResult.resolution_summary,
      cross_source_confirmations: fieldResolutionResult.cross_source_confirmations ?? [],
      builder_summary: traceSummary.builder_summary ?? null,
      reviewed_by_human: false,
      review_status: "pending",
      review_notes: "",
      toolTrace,
      traceSummary,
    },
  };
}

function buildRunJsonl(run) {
  return run.events.map((event) => JSON.stringify(event)).join("\n");
}

const SPEC_DESIGN_INPUT_SCHEMA_VERSION = "openclaw.specDesignInput.v1";

/**
 * @param {unknown} step
 * @returns {number | null}
 */
function parseStepTimestampMs(step) {
  if (!step || typeof step !== "object") {
    return null;
  }
  const ts = /** @type {{ timestamp?: unknown }} */ (step).timestamp;
  if (typeof ts !== "string") {
    return null;
  }
  const ms = Date.parse(ts);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * @param {unknown} step
 * @returns {boolean}
 */
function isToolTraceStepFailure(step) {
  if (!step || typeof step !== "object") {
    return true;
  }
  const s = /** @type {{ status?: unknown; result_state?: unknown }} */ (step);
  if (typeof s.status === "string" && s.status !== "completed") {
    return true;
  }
  const rs = s.result_state;
  if (rs === "no_results" || rs === "http_error" || rs === "parse_error") {
    return true;
  }
  return false;
}

/**
 * @param {unknown[]} steps
 * @returns {Map<string, number[]>}
 */
function collectInterStepDurationsByTool(steps) {
  /** @type {Map<string, number[]>} */
  const byTool = new Map();
  for (let i = 0; i < steps.length - 1; i++) {
    const a = steps[i];
    const b = steps[i + 1];
    if (!a || !b || typeof a !== "object" || typeof b !== "object") {
      continue;
    }
    const toolA = /** @type {{ tool?: unknown }} */ (a).tool;
    const toolB = /** @type {{ tool?: unknown }} */ (b).tool;
    const ta = typeof toolA === "string" && toolA.trim() ? toolA.trim() : "unknown";
    const tb = typeof toolB === "string" && toolB.trim() ? toolB.trim() : "unknown";
    if (ta !== tb) {
      continue;
    }
    const t0 = parseStepTimestampMs(a);
    const t1 = parseStepTimestampMs(b);
    if (t0 == null || t1 == null || t1 <= t0) {
      continue;
    }
    const list = byTool.get(ta) ?? [];
    list.push(t1 - t0);
    byTool.set(ta, list);
  }
  return byTool;
}

/**
 * @param {number[]} values
 * @returns {number | null}
 */
function meanPositive(values) {
  if (!values.length) {
    return null;
  }
  const sum = values.reduce((acc, n) => acc + n, 0);
  return Math.round(sum / values.length);
}

/**
 * Deterministic distillation of a SpecAgent enrichment export for tool/skill spec authoring.
 * @param {Record<string, unknown> | null | undefined} specAgentPayload Output of {@link buildSpecAgentEnrichmentExport}
 */
function buildSpecDesignInput(specAgentPayload) {
  const generatedAt = new Date().toISOString();
  if (!specAgentPayload || typeof specAgentPayload !== "object") {
    return {
      schemaVersion: SPEC_DESIGN_INPUT_SCHEMA_VERSION,
      generatedAt,
      source_run: null,
      tool_catalog: [],
      traceSummary: null,
      builder_summary: null,
      field_resolution: {},
      conflicts: [],
      resolution_summary: {},
      cross_source_confirmations: [],
      decision_log_patterns: [],
      candidate_lifecycle_funnel: null,
      stats: {
        original_step_count: 0,
        distilled_tool_types: 0,
        original_decision_count: 0,
        distilled_decision_types: 0,
        compression_ratio: "—",
      },
    };
  }

  const run =
    /** @type {{ runId?: unknown; contractorId?: unknown; startedAt?: unknown; endedAt?: unknown }} */ (
      specAgentPayload.run ?? {}
    );
  const enrichment = /** @type {Record<string, unknown>} */ (specAgentPayload.enrichment ?? {});
  const toolTrace = /** @type {{ steps?: unknown[] }} */ (enrichment.toolTrace ?? {});
  const steps = Array.isArray(toolTrace.steps) ? toolTrace.steps : [];
  const durationByTool = collectInterStepDurationsByTool(steps);

  /** @type {Map<string, unknown[]>} */
  const byTool = new Map();
  for (const step of steps) {
    if (!step || typeof step !== "object") {
      continue;
    }
    const t = /** @type {{ tool?: unknown }} */ (step).tool;
    const key = typeof t === "string" && t.trim() ? t.trim() : "unknown";
    if (!byTool.has(key)) {
      byTool.set(key, []);
    }
    byTool.get(key)?.push(step);
  }

  const toolKeys = [...byTool.keys()].toSorted((a, b) => String(a).localeCompare(String(b)));
  /** @type {Array<{ tool: string; example_step: unknown; usage: { total: number; success: number; failure: number; avg_duration_ms: number | null } }>} */
  const tool_catalog = [];
  for (const tool of toolKeys) {
    const list = byTool.get(tool) ?? [];
    const total = list.length;
    const failure = list.filter((s) => isToolTraceStepFailure(s)).length;
    const success = total - failure;
    const example_step = list.find((s) => !isToolTraceStepFailure(s)) ?? list[0] ?? null;
    const avg_duration_ms = meanPositive(durationByTool.get(tool) ?? []);
    tool_catalog.push({
      tool,
      example_step,
      usage: { total, success, failure, avg_duration_ms },
    });
  }

  const decisionLogRaw = enrichment.decision_log;
  const decisionLog = Array.isArray(decisionLogRaw) ? decisionLogRaw : [];
  /** @type {Map<string, unknown[]>} */
  const decisionsByType = new Map();
  for (const d of decisionLog) {
    if (!d || typeof d !== "object") {
      continue;
    }
    const dt =
      typeof (/** @type {{ decision_type?: unknown }} */ (d).decision_type) === "string"
        ? /** @type {{ decision_type: string }} */ (d).decision_type
        : "unknown";
    if (!decisionsByType.has(dt)) {
      decisionsByType.set(dt, []);
    }
    decisionsByType.get(dt)?.push(d);
  }
  const decisionTypes = [...decisionsByType.keys()].toSorted((a, b) =>
    String(a).localeCompare(String(b)),
  );
  const decision_log_patterns = decisionTypes.map((decision_type) => {
    const list = decisionsByType.get(decision_type) ?? [];
    return {
      decision_type,
      example: list[0] ?? null,
      count: list.length,
    };
  });

  const original_step_count = steps.length;
  const distilled_tool_types = tool_catalog.length;
  const original_decision_count = decisionLog.length;
  const distilled_decision_types = decision_log_patterns.length;
  const compression_ratio =
    distilled_tool_types > 0
      ? `~${Math.max(1, Math.round(original_step_count / distilled_tool_types))}x`
      : "—";

  const rawTraceSummary =
    enrichment.traceSummary && typeof enrichment.traceSummary === "object"
      ? /** @type {Record<string, unknown>} */ (enrichment.traceSummary)
      : null;

  let trimmedTraceSummary = rawTraceSummary;
  if (rawTraceSummary) {
    const { builder_summary: _bs, ...rest } = rawTraceSummary;
    const qe = rest.query_effectiveness;
    if (Array.isArray(qe)) {
      rest.query_effectiveness = qe.filter(
        (entry) =>
          entry &&
          typeof entry === "object" &&
          /** @type {{ produced_candidate_count?: unknown }} */ (entry).produced_candidate_count !==
            0,
      );
    }
    trimmedTraceSummary = rest;
  }

  const rawPools =
    enrichment.candidate_pools && typeof enrichment.candidate_pools === "object"
      ? /** @type {Record<string, unknown>} */ (enrichment.candidate_pools)
      : null;

  let trimmedPools = rawPools;
  if (rawPools) {
    /** @type {Record<string, unknown>} */
    const cleaned = {};
    for (const [key, pool] of Object.entries(rawPools)) {
      if (!pool || typeof pool !== "object") {
        cleaned[key] = pool;
        continue;
      }
      const p = /** @type {Record<string, unknown>} */ (pool);
      if (Array.isArray(p.values)) {
        const seen = new Set();
        p.values = p.values.filter((entry) => {
          if (!entry || typeof entry !== "object") {
            return true;
          }
          const v = /** @type {{ value?: unknown }} */ (entry).value;
          const k = typeof v === "string" ? v : JSON.stringify(v);
          if (seen.has(k)) {
            return false;
          }
          seen.add(k);
          return true;
        });
      }
      if (Array.isArray(p.raw_discovered_candidates)) {
        p.raw_discovered_candidates = [...new Set(p.raw_discovered_candidates)];
      }
      if (Array.isArray(p.canonical_candidates)) {
        p.canonical_candidates = [...new Set(p.canonical_candidates)];
      }
      cleaned[key] = p;
    }
    trimmedPools = cleaned;
  }

  return {
    schemaVersion: SPEC_DESIGN_INPUT_SCHEMA_VERSION,
    generatedAt,
    source_run: {
      runId: typeof run.runId === "string" ? run.runId : null,
      contractorId: typeof run.contractorId === "string" ? run.contractorId : null,
      startedAt: typeof run.startedAt === "string" ? run.startedAt : null,
      endedAt: typeof run.endedAt === "string" ? run.endedAt : null,
    },
    tool_catalog,
    traceSummary: trimmedTraceSummary,
    builder_summary: enrichment.builder_summary ?? null,
    field_resolution: enrichment.field_resolution ?? {},
    conflicts: Array.isArray(enrichment.conflicts) ? enrichment.conflicts : [],
    resolution_summary: enrichment.resolution_summary ?? {},
    cross_source_confirmations: Array.isArray(enrichment.cross_source_confirmations)
      ? enrichment.cross_source_confirmations
      : [],
    decision_log_patterns,
    candidate_lifecycle_funnel: trimmedPools,
    stats: {
      original_step_count,
      distilled_tool_types,
      original_decision_count,
      distilled_decision_types,
      compression_ratio,
    },
  };
}

/**
 * Single-run payload for external SpecAgent consumers.
 * @param {ReturnType<typeof attachEnrichment>} run
 */
function buildSpecAgentEnrichmentExport(run) {
  const fieldResolutionResult = resolveFieldResolutions(run);
  const traceSummary =
    run.enrichment?.traceSummary ?? buildTraceSummary(run, fieldResolutionResult);
  const toolTrace = run.enrichment?.toolTrace ?? buildToolTraceEnvelope(run);
  return {
    schemaVersion: SPEC_AGENT_ENRICHMENT_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    run: {
      runId: run.runId,
      contractorId: run.contractorId ?? null,
      startedAt: run.startedAt ?? null,
      endedAt: run.endedAt ?? null,
    },
    enrichment: {
      outcome: run.enrichment?.outcome ?? traceSummary.outcome,
      fields_found_count: run.enrichment?.fields_found_count ?? traceSummary.fields_found_count,
      fields_missing_count:
        run.enrichment?.fields_missing_count ?? traceSummary.fields_missing_count,
      official_site_found: run.enrichment?.official_site_found ?? traceSummary.official_site_found,
      directory_fallback_used:
        run.enrichment?.directory_fallback_used ?? traceSummary.directory_fallback_used,
      toolTrace,
      traceSummary,
      decision_log: run.enrichment?.decision_log ?? fieldResolutionResult.decisions,
      field_resolution: run.enrichment?.field_resolution ?? fieldResolutionResult.field_resolution,
      conflicts: run.enrichment?.conflicts ?? fieldResolutionResult.conflicts,
      candidate_outcomes:
        run.enrichment?.candidate_outcomes ?? fieldResolutionResult.candidateOutcomes,
      candidate_pools: run.enrichment?.candidate_pools ?? fieldResolutionResult.candidate_pools,
      resolution_summary:
        run.enrichment?.resolution_summary ?? fieldResolutionResult.resolution_summary,
      cross_source_confirmations:
        run.enrichment?.cross_source_confirmations ??
        fieldResolutionResult.cross_source_confirmations ??
        [],
      builder_summary: run.enrichment?.builder_summary ?? traceSummary.builder_summary ?? null,
      reviewed_by_human: run.enrichment?.reviewed_by_human ?? false,
      review_status: run.enrichment?.review_status ?? "pending",
      review_notes: run.enrichment?.review_notes ?? "",
    },
  };
}

function summarizeRunForList(run) {
  return {
    entryId: run.entryId ?? run.runId,
    runId: run.runId,
    occurrence: run.occurrence ?? 1,
    contractorId: run.contractorId,
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    steps: run.steps,
    tools: run.tools,
    statuses: run.statuses,
    providers: run.providers,
    preview: run.preview,
    enrichment: {
      traceSummary: run.enrichment.traceSummary,
      toolTrace: {
        runId: run.runId,
        contractorId: run.contractorId ?? null,
        startedAt: run.startedAt ?? null,
        endedAt: run.endedAt ?? null,
        stepCount: run.events.length,
      },
    },
  };
}

async function parseToolTraceRuns() {
  const filePath = path.join(LOGS_DIR, "tool-trace.jsonl");
  let content = "";
  try {
    content = await fs.readFile(filePath, "utf8");
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const runs = new Map();
  const latestEntryIdByRunId = new Map();
  const occurrenceCountByRunId = new Map();
  for (const line of content.split("\n")) {
    if (!line.trim()) {
      continue;
    }
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    const runId = typeof event.runId === "string" ? event.runId : null;
    if (!runId) {
      continue;
    }
    let entryId = latestEntryIdByRunId.get(runId) ?? runId;
    let existing = runs.get(entryId) ?? null;
    const stepNumber = Number(event.step_number) || 0;
    const eventTs = typeof event.timestamp === "string" ? Date.parse(event.timestamp) : Number.NaN;
    const shouldSplitOccurrence =
      existing &&
      ((stepNumber > 0 && existing.lastStepNumber > 0 && stepNumber <= existing.lastStepNumber) ||
        (Number.isFinite(eventTs) &&
          Number.isFinite(existing.lastTimestampMs) &&
          eventTs < existing.lastTimestampMs));
    if (!existing || shouldSplitOccurrence) {
      const occurrence = (occurrenceCountByRunId.get(runId) ?? 0) + 1;
      occurrenceCountByRunId.set(runId, occurrence);
      entryId = occurrence === 1 ? runId : `${runId}#${occurrence}`;
      latestEntryIdByRunId.set(runId, entryId);
      existing = {
        entryId,
        runId,
        occurrence,
        contractorId: event.contractorId ?? null,
        startedAt: event.timestamp ?? null,
        endedAt: event.timestamp ?? null,
        steps: 0,
        tools: new Set(),
        statuses: new Set(),
        providerHints: new Set(),
        events: [],
        lastStepNumber: 0,
        lastTimestampMs: Number.NaN,
      };
    }

    existing.contractorId ??= event.contractorId ?? null;
    existing.startedAt =
      existing.startedAt && event.timestamp
        ? existing.startedAt < event.timestamp
          ? existing.startedAt
          : event.timestamp
        : (existing.startedAt ?? event.timestamp ?? null);
    existing.endedAt =
      existing.endedAt && event.timestamp
        ? existing.endedAt > event.timestamp
          ? existing.endedAt
          : event.timestamp
        : (existing.endedAt ?? event.timestamp ?? null);
    existing.steps = Math.max(existing.steps, stepNumber);
    if (typeof event.tool === "string") {
      existing.tools.add(event.tool);
    }
    if (typeof event.status === "string") {
      existing.statuses.add(event.status);
    }

    const summary =
      typeof event.normalized_output_summary === "string" ? event.normalized_output_summary : null;
    if (summary) {
      const providerMatch = summary.match(/"provider"\s*:\s*"([^"]+)"/i);
      if (providerMatch?.[1]) {
        existing.providerHints.add(providerMatch[1]);
      }
    }

    existing.events.push(event);
    existing.lastStepNumber = stepNumber || existing.lastStepNumber;
    existing.lastTimestampMs = Number.isFinite(eventTs) ? eventTs : existing.lastTimestampMs;
    runs.set(entryId, existing);
  }

  return [...runs.values()]
    .map((run) => ({
      entryId: run.entryId,
      runId: run.runId,
      occurrence: run.occurrence,
      contractorId: run.contractorId,
      startedAt: run.startedAt,
      endedAt: run.endedAt,
      steps: run.steps,
      tools: [...run.tools],
      statuses: [...run.statuses],
      providers: [...run.providerHints],
      events: run.events,
      preview: run.events.slice(0, 3).map((event) => ({
        step: event.step_number ?? null,
        tool: event.tool ?? null,
        status: event.status ?? null,
        result_state: event.result_state ?? null,
        summary: compactSummary(event.normalized_output_summary),
      })),
    }))
    .map((run) => attachEnrichment(run))
    .toSorted((left, right) => (right.startedAt ?? "").localeCompare(left.startedAt ?? ""));
}

async function getRun(runId) {
  const runs = await parseToolTraceRuns();
  return runs.find((run) => (run.entryId ?? run.runId) === runId) ?? null;
}

function buildCopySummary(run) {
  const ts = run.enrichment?.traceSummary;
  const traceSummaryBlock = ts
    ? [
        "--- traceSummary ---",
        `outcome: ${ts.outcome}`,
        `outcome_reason: ${ts.outcome_reason ?? "—"}`,
        `fields_found_count: ${ts.fields_found_count ?? 0}`,
        `fields_missing_count: ${ts.fields_missing_count ?? 0}`,
        `official_site_found: ${String(ts.official_site_found ?? false)}`,
        `directory_fallback_used: ${String(ts.directory_fallback_used ?? false)}`,
        `queryPatterns: ${ts.queryPatterns.join(" | ") || "—"}`,
        `successfulStrategies: ${ts.successfulStrategies.join(" | ") || "—"}`,
        `failedStrategies: ${ts.failedStrategies.join(" | ") || "—"}`,
        `sourcesAttempted: ${ts.sourcesAttempted.join(" | ") || "—"}`,
        `selected_providers: ${ts.selected_providers?.join(" | ") || "—"}`,
        `selected_extractors: ${ts.selected_extractors?.join(" | ") || "—"}`,
        `contradictory_fields: ${ts.contradictory_fields?.join(" | ") || "—"}`,
        `observations: ${ts.observations.join(" · ") || "—"}`,
      ].join("\n")
    : "";

  const header = [
    `runId: ${run.runId}`,
    `contractorId: ${run.contractorId ?? ""}`,
    `startedAt: ${run.startedAt ?? ""}`,
    `endedAt: ${run.endedAt ?? ""}`,
    `steps: ${run.steps}`,
    `tools: ${run.tools.join(", ")}`,
    `providers: ${run.providers.join(", ")}`,
  ].join("\n");

  const events = run.events
    .map((event) =>
      [
        `step ${event.step_number ?? "?"}`,
        `${event.tool ?? "unknown"}`,
        `${event.status ?? "unknown"}`,
        event.result_state != null ? `result_state:${event.result_state}` : "",
        Array.isArray(event.routing_attempts) && event.routing_attempts.length
          ? `routing:${event.routing_attempts.map((a) => `${a.provider}→${a.result_state}`).join(",")}`
          : "",
        event.provider_used ? `provider_used:${event.provider_used}` : "",
        event.extractor_used ? `extractor_used:${event.extractor_used}` : "",
        compactSummary(event.normalized_output_summary, 320) ?? "",
      ]
        .filter(Boolean)
        .join(" | "),
    )
    .join("\n");

  return [traceSummaryBlock, `${header}\n\n--- steps ---\n${events}`.trim()]
    .filter(Boolean)
    .join("\n\n");
}

function buildMultiSpecAgentExport(runIds, runsById) {
  const runs = runIds.map((id) => runsById.get(id)).filter(Boolean);
  return {
    schemaVersion: SPEC_AGENT_ENRICHMENT_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    runs: runs.map((run) => buildSpecAgentEnrichmentExport(run)),
  };
}

async function handleApi(req, res, pathname, searchParams) {
  if (pathname === "/api/health") {
    const toolTracePath = path.join(LOGS_DIR, "tool-trace.jsonl");
    let toolTraceBytes = 0;
    try {
      const st = await fs.stat(toolTracePath);
      toolTraceBytes = st.size;
    } catch {
      toolTraceBytes = 0;
    }
    sendJson(res, 200, {
      ok: true,
      logsDir: LOGS_DIR,
      toolTracePath,
      toolTraceBytes,
      specAgentExportSupported: true,
    });
    return;
  }

  if (pathname === "/api/files") {
    sendJson(res, 200, { logsDir: LOGS_DIR, files: await listLogFiles() });
    return;
  }

  if (pathname === "/api/logs/truncate") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed." });
      return;
    }
    sendJson(res, 200, {
      ok: true,
      action: "truncate",
      ...(await truncateManagedLogs()),
    });
    return;
  }

  if (pathname === "/api/logs/delete") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed." });
      return;
    }
    sendJson(res, 200, {
      ok: true,
      action: "delete",
      ...(await deleteManagedLogs()),
    });
    return;
  }

  if (pathname === "/api/file") {
    const fileName = searchParams.get("name");
    if (!fileName) {
      sendJson(res, 400, { error: "Missing name." });
      return;
    }
    const content = await readLogFile(fileName);
    sendJson(res, 200, {
      name: fileName,
      content,
    });
    return;
  }

  if (pathname === "/api/spec-agent-export") {
    const raw = searchParams.get("runIds") ?? "";
    const runIds = raw
      .split(/[,]+/)
      .map((id) => id.trim())
      .filter(Boolean);
    if (runIds.length === 0) {
      sendJson(res, 400, { error: "Missing runIds (comma-separated)." });
      return;
    }
    const runs = await parseToolTraceRuns();
    const runsById = new Map(runs.map((r) => [r.entryId ?? r.runId, r]));
    const missing = runIds.filter((id) => !runsById.has(id));
    if (missing.length) {
      sendJson(res, 404, { error: "Unknown runId(s).", missing });
      return;
    }
    sendJson(res, 200, buildMultiSpecAgentExport(runIds, runsById));
    return;
  }

  if (pathname === "/api/runs") {
    const runs = await parseToolTraceRuns();
    sendJson(res, 200, {
      logsDir: LOGS_DIR,
      runs: runs.map((r) => summarizeRunForList(r)),
    });
    return;
  }

  if (pathname.startsWith("/api/runs/")) {
    const [, , , runKey, action] = pathname.split("/");
    if (!runKey) {
      sendJson(res, 400, { error: "Missing runId." });
      return;
    }
    const run = await getRun(runKey);
    if (!run) {
      sendJson(res, 404, { error: "Run not found." });
      return;
    }
    if (!action) {
      sendJson(res, 200, run);
      return;
    }
    if (action === "extract") {
      const specAgentEnrichment = buildSpecAgentEnrichmentExport(run);
      sendJson(res, 200, {
        runId: run.runId,
        entryId: run.entryId ?? run.runId,
        jsonl: buildRunJsonl(run),
        summary: buildCopySummary(run),
        specAgentEnrichment,
        specDesignInput: buildSpecDesignInput(specAgentEnrichment),
      });
      return;
    }
    if (action === "spec-agent") {
      sendJson(res, 200, buildSpecAgentEnrichmentExport(run));
      return;
    }
  }

  sendJson(res, 404, { error: "Not found." });
}

async function handleRequest(req, res) {
  if (!req.url) {
    sendJson(res, 400, { error: "Missing URL." });
    return;
  }
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname.startsWith("/api/")) {
    try {
      await handleApi(req, res, url.pathname, url.searchParams);
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : "Unknown error.",
      });
    }
    return;
  }

  try {
    const html = await fs.readFile(appHtmlPath, "utf8");
    sendText(res, 200, html, "text/html; charset=utf-8");
  } catch (error) {
    sendText(
      res,
      500,
      error instanceof Error ? error.message : "Failed to load app.",
      "text/plain; charset=utf-8",
    );
  }
}

function main() {
  const server = http.createServer((req, res) => {
    void handleRequest(req, res);
  });

  server.listen(DEFAULT_PORT, "127.0.0.1", () => {
    process.stdout.write(
      `OpenClaw log viewer running at http://127.0.0.1:${DEFAULT_PORT}\nUsing logs dir: ${LOGS_DIR}\n`,
    );
  });
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main();
}

export {
  SPEC_AGENT_ENRICHMENT_SCHEMA_VERSION,
  SPEC_DESIGN_INPUT_SCHEMA_VERSION,
  attachEnrichment,
  buildSpecAgentEnrichmentExport,
  buildSpecDesignInput,
  buildTraceSummary,
  parseToolTraceRuns,
  resolveFieldResolutions,
  computeQueryEffectiveness,
};
