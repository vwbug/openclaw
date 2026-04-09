# SpecAgent enrichment input contract (OpenClaw)

This repository **does not** implement SpecAgent. It emits a stable JSON payload for external tools that consume enrichment traces.

## Schema version

- **Constant:** `openclaw.specAgent.enrichment.v3` (additive over v2; v2 payloads remain readable)
- **Field:** `schemaVersion` on every export object

## Endpoints (log viewer)

| Method | Path                                    | Description                                                    |
| ------ | --------------------------------------- | -------------------------------------------------------------- |
| GET    | `/api/runs/:runId/spec-agent`           | Single-run contract JSON                                       |
| GET    | `/api/spec-agent-export?runIds=id1,id2` | Batch contract JSON (`runs[]`)                                 |
| GET    | `/api/runs/:runId/extract`              | Includes `specAgentEnrichment` plus `jsonl` and flat `summary` |

## Single-run shape

```json
{
  "schemaVersion": "openclaw.specAgent.enrichment.v3",
  "generatedAt": "<ISO-8601>",
  "run": {
    "runId": "string",
    "contractorId": "string | null",
    "startedAt": "string | null",
    "endedAt": "string | null"
  },
  "enrichment": {
    "outcome": "resolved | partial_resolved | unresolved | failed_execution",
    "fields_found_count": 0,
    "fields_missing_count": 4,
    "official_site_found": false,
    "directory_fallback_used": false,
    "toolTrace": {
      "runId": "string",
      "contractorId": "string | null",
      "startedAt": "string | null",
      "endedAt": "string | null",
      "steps": ["<ToolTraceEvent-like objects from tool-trace.jsonl>"]
    },
    "traceSummary": {
      "queryPatterns": ["string"],
      "successfulStrategies": ["string"],
      "failedStrategies": ["string"],
      "sourcesAttempted": ["string"],
      "outcome": "resolved | partial_resolved | unresolved | failed_execution",
      "outcome_reason": "string",
      "fields_found_count": 0,
      "fields_missing_count": 4,
      "official_site_found": false,
      "directory_fallback_used": false,
      "selected_providers": ["string"],
      "selected_extractors": ["string"],
      "strongest_source_type": "official_site | government | directory | social | community | unknown",
      "contradictory_fields": ["phone"],
      "official_site_candidates_discovered": ["https://example.com/"],
      "official_site_candidates_rejected": [{ "url": "https://example.com/", "reason": "string" }],
      "directory_candidates_discovered": ["https://manta.com/..."],
      "noisy_candidates_discovered": ["https://facebook.com/..."],
      "fetched_candidate_count": 0,
      "official_site_candidates_discovered_count": 0,
      "official_site_candidates_rejected_count": 0,
      "directory_candidates_count": 0,
      "noisy_candidates_count": 0,
      "escalated_provider_count": 0,
      "escalated_extractor_count": 0,
      "usable_candidates_count": 0,
      "observations": ["string"],
      "operational_findings": {
        "fetch_mix": {
          "official_site": 0,
          "directory": 0,
          "social": 0,
          "community": 0,
          "people_lookup": 0,
          "unknown": 0
        },
        "official_site_found_after_query_pattern": "string",
        "error_rates": { "http_403_404_loop_count": 0 },
        "domain_fetch_outcomes": 0
      },
      "query_effectiveness": [
        {
          "query_pattern": "string | null",
          "step_number": 0,
          "produced_candidate_count": 0,
          "produced_unique_domains": 0,
          "produced_fetchable_candidates": 0,
          "produced_official_site_candidate": false,
          "noise_ratio": 0,
          "duplicate_ratio": 0
        }
      ],
      "funnel": {
        "discovered_candidate_count": 0,
        "deduped_candidate_count": 0,
        "selected_for_fetch_count": 0,
        "fetch_success_count": 0,
        "evaluated_candidate_count": 0,
        "selected_candidate_count": 0
      },
      "domain_noise_summary": [
        {
          "domain": "string",
          "times_seen": 0,
          "times_fetched": 0,
          "usable_signal_count": 0,
          "noise_classification": "string"
        }
      ],
      "search_rounds": [
        { "search_round": 1, "round_goal": "string", "queries": ["string"], "candidate_count": 0 }
      ],
      "investigation_gaps": [
        {
          "field": "string",
          "high_priority_candidates_not_fetched": ["string"],
          "reason_not_fetched": "string"
        }
      ],
      "builder_summary": {
        "repeatable_failures": ["string"],
        "likely_tool_opportunities": ["string"],
        "likely_skill_opportunities": ["string"],
        "highest_noise_sources": [{}],
        "highest_value_queries": [{}],
        "highest_value_signals": [{}]
      }
    },
    "decision_log": [
      {
        "decision_type": "final_decision_summary | reject_candidate | select_candidate_for_fetch | escalate_provider | escalate_extractor",
        "decision_stage": "lifecycle | evaluation | final_selection",
        "field": "phone | email | contact_name | official_website | null",
        "candidate_url": "string | null",
        "selected_value": "string | null",
        "selected_source": "string | null",
        "rejected_source": "string | null",
        "reason": "string",
        "decision_code": "string | null",
        "reason_codes": ["string"],
        "rejection_code": "string | null",
        "evidence_strength": "strong | medium | weak",
        "candidate_score": "number | null",
        "candidate_rank": "number | null"
      }
    ],
    "field_resolution": {
      "official_website": {
        "status": "resolved | unresolved",
        "winning_source": "string | null",
        "candidate_count": 0,
        "raw_candidate_value_count": 0,
        "evaluated_candidate_count": 0,
        "investigated_candidate_count": 0,
        "discovered_candidate_count": 0,
        "unresolved_reason": "string | null",
        "likely_best_candidate": "string | null",
        "likely_best_candidate_reason": "string | null",
        "rejection_reasons": ["string"],
        "final_decision_summary": "string",
        "raw_discovered_candidates": ["string"],
        "normalized_evaluated_candidates": ["string | null"],
        "unresolved_code": "string | null",
        "candidate_rankings": [
          {
            "candidate_url": "string | null",
            "candidate_score": 0,
            "candidate_score_breakdown": {
              "source_type_score": 0,
              "identity_score": 0,
              "geography_score": 0,
              "field_support_score": 0,
              "cross_source_confirmation_score": 0,
              "penalty_score": 0
            },
            "candidate_rank": 1,
            "evidence_strength": "strong | medium | weak",
            "candidate_values": ["string"],
            "tie_break": "object | null",
            "field_signal_strength": "object | null",
            "evaluation_gate_passed": "boolean | null",
            "evaluation_gate_reason": "string | null"
          }
        ]
      },
      "email": "<same shape>",
      "phone": "<same shape>",
      "contact_name": "<same shape>"
    },
    "conflicts": [
      {
        "field": "phone",
        "values": [{ "value": "string", "source": "string" }],
        "selected_value": "string",
        "selection_reason": "string",
        "distinct_value_count": 0,
        "supporting_source_count_by_value": {},
        "selected_value_support_count": 0,
        "rejected_value_support_count": 0
      }
    ],
    "cross_source_confirmations": [
      {
        "field": "phone | email",
        "value": "string",
        "cross_source_confirmed": true,
        "supporting_sources": ["string"],
        "supporting_source_types": ["official_site", "directory"]
      }
    ],
    "builder_summary": {
      "repeatable_failures": ["string"],
      "likely_tool_opportunities": ["string"],
      "likely_skill_opportunities": [],
      "highest_noise_sources": [],
      "highest_value_queries": [],
      "highest_value_signals": []
    },
    "candidate_outcomes": [
      {
        "candidate_url": "string",
        "candidate_status": "selected | rejected | inconclusive",
        "rejection_reason": "string | null",
        "unresolved_reason": "string | null",
        "source_kind": "string",
        "candidate_type": "string",
        "candidate_role": "discovered_candidate | evaluated_candidate | final_contender | winning_candidate",
        "lifecycle": [
          "discovered",
          "deduped",
          "selected_for_fetch",
          "fetched",
          "evaluated",
          "selected",
          "rejected"
        ],
        "evaluated_fields": ["string"],
        "candidate_scores": { "field": 0 },
        "selected_fields": ["string"]
      }
    ],
    "candidate_pools": {
      "raw_discovered_candidates": ["url"],
      "canonical_candidates": ["url"],
      "deduped_candidates": ["url"],
      "evaluated_candidates": ["url"],
      "final_ranked_candidates": ["url"],
      "official_website": {
        "pool_type": "discovered_domains",
        "values": [{ "value": "string", "source": "string" }],
        "note": "string"
      }
    },
    "resolution_summary": {
      "official_website": "resolved:<value> | unresolved:<reason>",
      "email": "resolved:<value> | unresolved:<reason>",
      "phone": "resolved:<value> | unresolved:<reason>",
      "contact_name": "resolved:<value> | unresolved:<reason>"
    },
    "reviewed_by_human": false,
    "review_status": "pending | approved | rejected",
    "review_notes": "string"
  },
  "rawJsonlExtract": {
    "archivalOnly": true,
    "content": "<newline-delimited JSON, same as tool-trace.jsonl subset for this run>"
  }
}
```

## Batch shape

```json
{
  "schemaVersion": "openclaw.specAgent.enrichment.v3",
  "generatedAt": "<ISO-8601>",
  "runs": ["<single-run objects as above>"]
}
```

## Tool trace step fields (writer)

Written by `src/gateway/tool-trace.ts` to `tool-trace.jsonl`. Fields include:

- `status`: `started | completed | failed` (lifecycle)
- `result_state`: `results_found | no_results | http_error | blocked | parse_error | null`
- `failure_class`: parallel diagnostic (`http_error | parse_error | extractor_no_results | no_usable_signals | blocked_or_forbidden | timeout | null`)
- `query_pattern`, `result_count`, `provider`, `provider_used`, `provider_chain_attempted`
- `top_domains`, `search_candidates` (structured SERP rows with `canonical_domain`, `predicted_source_kind`, `predicted_candidate_type`, `classification_reason`, etc.)
- `http_status`, `source_url`, `domain`, `canonical_domain`, `candidate_type`, `source_kind`
- `identity_match`, `geography_match`, `identity_match_breakdown`, `geography_match_breakdown`
- `official_site_evidence`, `field_candidate_validations`, `invalid_candidate_values`, `field_noise_flags`
- `extraction_confidence`, `completeness_score`, `noise_detected`, `parse_artifact_detected`
- `fetch_reason_codes` (heuristic codes when fetch follows search in the same run)
- `truncated`, `truncation_ratio`, `important_sections_removed`
- `request`, `retrieval_result`, `extraction_result`, `evaluation_result` (nested sections for fetch/browser)
- `routing_attempts` entries may include `from_provider`, `to_provider`, `escalation_trigger`, `escalation_outcome`
- `extractor_used`, `extractor_chain_attempted`, `signals_found`, `signals_missing`, `usable_for_fields`, `field_candidates`

`rawJsonlExtract` is retained for archival/debug purposes only. SpecAgent consumers should prefer:

1. `enrichment.traceSummary`
2. `enrichment.field_resolution`
3. `enrichment.decision_log`
4. `enrichment.candidate_outcomes`
5. `enrichment.toolTrace.steps`
6. `rawJsonlExtract`
