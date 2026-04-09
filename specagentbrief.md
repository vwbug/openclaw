{
"schemaVersion": "openclaw.specDesignInput.v1",
"generatedAt": "2026-04-09T04:40:24.573Z",
"source_run": {
"runId": "b1827c83-f332-4e65-86b3-a76782e50d66",
"contractorId": "ctr_d97f77ca180b",
"startedAt": "2026-04-09T04:05:43.904Z",
"endedAt": "2026-04-09T04:06:41.842Z"
},
"tool_catalog": [
{
"tool": "memory_search",
"example_step": {
"runId": "b1827c83-f332-4e65-86b3-a76782e50d66",
"contractorId": "ctr_d97f77ca180b",
"tool": "memory_search",
"status": "started",
"result_state": null,
"query_pattern": null,
"result_count": null,
"provider": null,
"provider_used": null,
"provider_chain_attempted": null,
"top_domains": null,
"search_candidates": null,
"http_status": null,
"source_url": null,
"domain": null,
"canonical_domain": null,
"candidate_type": "unknown",
"source_kind": "unknown",
"trust_tier": null,
"identity_match": "weak",
"geography_match": "mismatch",
"identity_match_breakdown": null,
"geography_match_breakdown": null,
"official_site_evidence": null,
"extractor_used": null,
"extractor_chain_attempted": null,
"signals_found": null,
"signals_missing": null,
"usable_for_fields": null,
"field_candidates": null,
"field_candidate_validations": null,
"invalid_candidate_values": null,
"field_noise_flags": null,
"noise_detected": null,
"parse_artifact_detected": null,
"extraction_confidence": null,
"completeness_score": null,
"failure_class": null,
"fetch_reason_codes": null,
"truncated": false,
"truncation_ratio": null,
"important_sections_removed": null,
"request": null,
"retrieval_result": null,
"extraction_result": null,
"evaluation_result": null,
"input": {
"maxResults": 5,
"minScore": 0.2,
"query": "415 DESIGN+BUILD Brisbane CA contractor enrichment 1016956"
},
"normalized_output_summary": null,
"error_type": null,
"timestamp": "2026-04-09T04:05:46.656Z",
"step_number": 13,
"routing_attempts": null
},
"usage": {
"total": 2,
"success": 0,
"failure": 2,
"avg_duration_ms": 35
}
},
{
"tool": "read",
"example_step": {
"runId": "b1827c83-f332-4e65-86b3-a76782e50d66",
"contractorId": "ctr_d97f77ca180b",
"tool": "read",
"status": "completed",
"result_state": "results_found",
"query_pattern": null,
"result_count": null,
"provider": null,
"provider_used": null,
"provider_chain_attempted": null,
"top_domains": null,
"search_candidates": null,
"http_status": null,
"source_url": null,
"domain": null,
"canonical_domain": null,
"candidate_type": "unknown",
"source_kind": "unknown",
"trust_tier": null,
"identity_match": "weak",
"geography_match": "mismatch",
"identity_match_breakdown": null,
"geography_match_breakdown": null,
"official_site_evidence": null,
"extractor_used": null,
"extractor_chain_attempted": null,
"signals_found": null,
"signals_missing": null,
"usable_for_fields": null,
"field_candidates": null,
"field_candidate_validations": null,
"invalid_candidate_values": null,
"field_noise_flags": null,
"noise_detected": null,
"parse_artifact_detected": null,
"extraction_confidence": null,
"completeness_score": null,
"failure_class": null,
"fetch_reason_codes": null,
"truncated": false,
"truncation_ratio": null,
"important_sections_removed": null,
"request": null,
"retrieval_result": null,
"extraction_result": null,
"evaluation_result": null,
"input": {
"path": "/home/node/.openclaw/workspace/MEMORY.md"
},
"normalized_output_summary": "{\"content\":[{\"text\":\"\",\"type\":\"text\"}]}",
"error_type": null,
"timestamp": "2026-04-09T04:05:43.969Z",
"step_number": 10,
"routing_attempts": null
},
"usage": {
"total": 12,
"success": 1,
"failure": 11,
"avg_duration_ms": 7
}
},
{
"tool": "update_plan",
"example_step": {
"runId": "b1827c83-f332-4e65-86b3-a76782e50d66",
"contractorId": "ctr_d97f77ca180b",
"tool": "update_plan",
"status": "started",
"result_state": null,
"query_pattern": null,
"result_count": null,
"provider": null,
"provider_used": null,
"provider_chain_attempted": null,
"top_domains": null,
"search_candidates": null,
"http_status": null,
"source_url": null,
"domain": null,
"canonical_domain": null,
"candidate_type": "unknown",
"source_kind": "unknown",
"trust_tier": null,
"identity_match": "weak",
"geography_match": "mismatch",
"identity_match_breakdown": null,
"geography_match_breakdown": null,
"official_site_evidence": null,
"extractor_used": null,
"extractor_chain_attempted": null,
"signals_found": null,
"signals_missing": null,
"usable_for_fields": null,
"field_candidates": null,
"field_candidate_validations": null,
"invalid_candidate_values": null,
"field_noise_flags": null,
"noise_detected": null,
"parse_artifact_detected": null,
"extraction_confidence": null,
"completeness_score": null,
"failure_class": null,
"fetch_reason_codes": null,
"truncated": false,
"truncation_ratio": null,
"important_sections_removed": null,
"request": null,
"retrieval_result": null,
"extraction_result": null,
"evaluation_result": null,
"input": {
"plan": [
{
"status": "in_progress",
"step": "Search multiple public sources for official domain and corroborating records"
},
{
"status": "pending",
"step": "Fetch candidate pages and extract contact details"
},
{
"status": "pending",
"step": "Validate fields independently and return JSON trace"
}
]
},
"normalized_output_summary": null,
"error_type": null,
"timestamp": "2026-04-09T04:05:49.408Z",
"step_number": 15,
"routing_attempts": null
},
"usage": {
"total": 4,
"success": 0,
"failure": 4,
"avg_duration_ms": 7
}
},
{
"tool": "web_fetch",
"example_step": {
"runId": "b1827c83-f332-4e65-86b3-a76782e50d66",
"contractorId": "ctr_d97f77ca180b",
"tool": "web_fetch",
"status": "completed",
"result_state": "results_found",
"query_pattern": null,
"result_count": null,
"provider": null,
"provider_used": "local",
"provider_chain_attempted": [
"local"
],
"top_domains": null,
"search_candidates": null,
"http_status": 200,
"source_url": "https://www.415designbuild.com/",
"domain": "415designbuild.com",
"canonical_domain": "415designbuild.com",
"candidate_type": "official_site",
"source_kind": "official_site",
"trust_tier": "high",
"identity_match": "exact",
"geography_match": "partial",
"identity_match_breakdown": {
"label": "exact",
"observed_business_names": [],
"normalized_business_name": null,
"identity_match_reason": "confirmed_official_website_signal",
"identity_match_components": {
"name_exact": false,
"name_partial": false,
"license_match": false,
"phone_match": true,
"address_match": true
}
},
"geography_match_breakdown": {
"label": "partial",
"input_city": null,
"input_state": null,
"observed_city_values": [
"san francisco",
"brisbane"
],
"observed_state_values": [
"id",
"ca",
"is",
"an",
"do",
"of",
"as",
"or",
"to",
"we",
"in",
"on",
"us",
"dr",
"by"
],
"geography_match_reason": "official_or_government_context_assumed_partial"
},
"official_site_evidence": {
"domain_brand_match": false,
"business_name_match": false,
"contact_signal_present": true,
"address_signal_present": true,
"self_branded_content_present": false,
"directory_pattern_absent": true
},
"extractor_used": "raw-html",
"extractor_chain_attempted": [
"local"
],
"signals_found": [
"phone",
"email",
"license",
"address",
"city"
],
"signals_missing": [
"owner_name",
"business_name"
],
"usable_for_fields": [
"official_website",
"email",
"phone"
],
"field_candidates": {
"official_website": [
"https://415designbuild.com/"
],
"phone": [
"(415) 347 5627",
"(122) 402 8902",
"(122) 402 9454",
"(190) 587 4569"
],
"email": [
"info@415designbuild.com"
],
"license": [
"Detail"
],
"address": [
"200 Valley Drive #28"
],
"city": [
"san francisco",
"brisbane"
]
},
"field_candidate_validations": [
{
"value": "(415) 347 5627",
"field": "phone",
"is_valid": true,
"validation_reason": null
},
{
"value": "(122) 402 8902",
"field": "phone",
"is_valid": true,
"validation_reason": null
},
{
"value": "(122) 402 9454",
"field": "phone",
"is_valid": true,
"validation_reason": null
},
{
"value": "(415) 347 5627",
"field": "phone",
"is_valid": true,
"validation_reason": null
},
{
"value": "(415) 347 5627",
"field": "phone",
"is_valid": true,
"validation_reason": null
},
{
"value": "(190) 587 4569",
"field": "phone",
"is_valid": true,
"validation_reason": null
},
{
"value": "info@415designbuild.com",
"field": "email",
"is_valid": true,
"validation_reason": null
},
{
"value": "ence",
"field": "license",
"is_valid": false,
"validation_reason": "license_fragment_too_short"
},
{
"value": "Detail",
"field": "license",
"is_valid": true,
"validation_reason": null
},
{
"value": "Num",
"field": "license",
"is_valid": false,
"validation_reason": "license_fragment_too_short"
},
{
"value": "200 Valley Drive #28",
"field": "address",
"is_valid": true,
"validation_reason": null
}
],
"invalid_candidate_values": [
{
"value": "ence",
"field": "license",
"invalid_reason": "license_fragment_too_short"
},
{
"value": "Num",
"field": "license",
"invalid_reason": "license_fragment_too_short"
}
],
"field_noise_flags": [
"invalid_license_fragment",
"invalid_license_fragment"
],
"noise_detected": true,
"parse_artifact_detected": true,
"extraction_confidence": 0.99,
"completeness_score": 1,
"failure_class": null,
"fetch_reason_codes": [
"high_search_rank",
"official_domain_pattern"
],
"truncated": true,
"truncation_ratio": 0.08746993221080254,
"important_sections_removed": [
"full_tool_payload"
],
"request": {
"url": "https://www.415designbuild.com/"
},
"retrieval_result": {
"http_status": 200,
"result_state": "results_found"
},
"extraction_result": {
"field_candidates": {
"official_website": [
"https://415designbuild.com/"
],
"phone": [
"(415) 347 5627",
"(122) 402 8902",
"(122) 402 9454",
"(190) 587 4569"
],
"email": [
"info@415designbuild.com"
],
"license": [
"Detail"
],
"address": [
"200 Valley Drive #28"
],
"city": [
"san francisco",
"brisbane"
]
},
"signals_found": [
"phone",
"email",
"license",
"address",
"city"
],
"extraction_confidence": 0.99
},
"evaluation_result": {
"identity_match": "exact",
"geography_match": "partial",
"trust_tier": "high"
},
"input": {
"extractMode": "markdown",
"maxChars": 12000,
"url": "https://www.415designbuild.com/"
},
"normalized_output_summary": "{ \"url\": \"https://www.415designbuild.com/\", \"finalUrl\": \"https://www.415designbuild.com/\", \"status\": 200, \"contentType\": \"text/html\", \"title\": \"\\n<<<EXTERNAL_UNTRUSTED_CONTENT id=\\\"dad458f1b82dbae0\\\">>>\\nSource: Web Fetch\\n---\\n415 Design+Build Corp | General Contractor | San Francisco, CA, United States\\n<<<END_EXTERNAL_UNTRUSTED_CONTENT id=\\\"dad458f1b82dbae0\\\">>>\", \"extractMode\": \"markdown\", \"e…",
"error_type": null,
"timestamp": "2026-04-09T04:06:08.335Z",
"step_number": 44,
"routing_attempts": [
{
"provider": "local",
"result_state": "results_found",
"from_provider": null,
"to_provider": "local",
"escalation_trigger": null,
"escalation_outcome": "results_found"
}
]
},
"usage": {
"total": 16,
"success": 5,
"failure": 11,
"avg_duration_ms": 215
}
},
{
"tool": "web_search",
"example_step": {
"runId": "b1827c83-f332-4e65-86b3-a76782e50d66",
"contractorId": "ctr_d97f77ca180b",
"tool": "web_search",
"status": "completed",
"result_state": "results_found",
"query_pattern": "phone_lookup",
"result_count": 2,
"provider": "brave",
"provider_used": "brave",
"provider_chain_attempted": [
"brave"
],
"top_domains": [
"facebook.com",
"buildzoom.com"
],
"search_candidates": [
{
"url": "https://www.facebook.com/415designbuild/",
"domain": "facebook.com",
"canonical_domain": "facebook.com",
"title": "\n<<<EXTERNAL_UNTRUSTED_CONTENT id=\"dcd6b51f1f522a0a\">>>\nSource: Web Search\n---\n415 design+build | Brisbane CA | Facebook\n<<<END_EXTERNAL_UNTRUSTED_CONTENT id=\"dcd6b51f1f522a0a\">>>",
"rank": 1,
"snippet": "\n<<<EXTERNAL_UNTRUSTED_CONTENT id=\"e2704a95c300e2ac\">>>\nSource: Web Search\n---\n415 design+build is <strong>a full-service design and build firm serving the San Francisco Bay Area</strong>. Page · Contractor · 200 Valley Drive, Brisbane, CA, United States, California · (415) 347-5627 · info@415designbuild.com · 415designbuild.com · ...\n<<<END_EXTERNAL_UNTRUSTED_CONTENT id=\"e2704a95c300e2ac\">>>",
"query_pattern": "phone_lookup",
"discovered_by_query": "\"415 DESIGN+BUILD\" \"Brisbane CA\"",
"predicted_source_kind": "social",
"predicted_candidate_type": "social_profile",
"classification_reason": "host_matches_social_hint_list"
},
{
"url": "https://www.buildzoom.com/contractor/415-design-build",
"domain": "buildzoom.com",
"canonical_domain": "buildzoom.com",
"title": "\n<<<EXTERNAL_UNTRUSTED_CONTENT id=\"2b5e5e4a60b85705\">>>\nSource: Web Search\n---\n415 Design+build | Brisbane CA | Read Reviews + Get a Bid | BuildZoom\n<<<END_EXTERNAL_UNTRUSTED_CONTENT id=\"2b5e5e4a60b85705\">>>",
"rank": 2,
"snippet": "\n<<<EXTERNAL_UNTRUSTED_CONTENT id=\"c7cd5135a3634123\">>>\nSource: Web Search\n---\n415 Design+build in Brisbane, CA | Photos | Reviews | <strong>64 building permits for $2,569,200.</strong> Recent work: Unit 217 east: remodel bathroom in kind change tub to shower. General Building License: 1016956.\n<<<END_EXTERNAL_UNTRUSTED_CONTENT id=\"c7cd5135a3634123\">>>",
"query_pattern": "phone_lookup",
"discovered_by_query": "\"415 DESIGN+BUILD\" \"Brisbane CA\"",
"predicted_source_kind": "directory",
"predicted_candidate_type": "directory",
"classification_reason": "host_matches_directory_hint_list"
}
],
"http_status": null,
"source_url": null,
"domain": null,
"canonical_domain": null,
"candidate_type": "unknown",
"source_kind": "unknown",
"trust_tier": null,
"identity_match": "weak",
"geography_match": "mismatch",
"identity_match_breakdown": null,
"geography_match_breakdown": null,
"official_site_evidence": null,
"extractor_used": null,
"extractor_chain_attempted": null,
"signals_found": null,
"signals_missing": null,
"usable_for_fields": null,
"field_candidates": null,
"field_candidate_validations": null,
"invalid_candidate_values": null,
"field_noise_flags": null,
"noise_detected": null,
"parse_artifact_detected": null,
"extraction_confidence": null,
"completeness_score": null,
"failure_class": null,
"fetch_reason_codes": null,
"truncated": true,
"truncation_ratio": 0.21929824561403508,
"important_sections_removed": [
"full_tool_payload"
],
"request": null,
"retrieval_result": null,
"extraction_result": null,
"evaluation_result": null,
"input": {
"count": 5,
"country": "US",
"language": "en",
"query": "\"415 DESIGN+BUILD\" \"Brisbane CA\"",
"search_lang": "en",
"ui_lang": "en-US"
},
"normalized_output_summary": "{ \"query\": \"\\\"415 DESIGN+BUILD\\\" \\\"Brisbane CA\\\"\", \"provider\": \"brave\", \"count\": 2, \"tookMs\": 824, \"externalContent\": { \"untrusted\": true, \"source\": \"web_search\", \"provider\": \"brave\", \"wrapped\": true }, \"results\": [ { \"title\": \"\\n<<<EXTERNAL_UNTRUSTED_CONTENT id=\\\"dcd6b51f1f522a0a\\\">>>\\nSource: Web Search\\n---\\n415 design+build | Brisbane CA | Facebook\\n<<<END_EXTERNAL_UNTRUSTED_CONTENT id=\\\"dcd6…",
"error_type": null,
"timestamp": "2026-04-09T04:05:54.736Z",
"step_number": 21,
"routing_attempts": [
{
"provider": "brave",
"result_state": "results_found",
"from_provider": null,
"to_provider": "brave",
"escalation_trigger": null,
"escalation_outcome": "results_found"
}
]
},
"usage": {
"total": 22,
"success": 11,
"failure": 11,
"avg_duration_ms": 431
}
}
],
"traceSummary": {
"queryPatterns": [
"address_plus_name",
"name_plus_website",
"phone_lookup"
],
"successfulStrategies": [
"tool:read:output",
"web_fetch:results_found:raw-html:community_profile",
"web_fetch:results_found:raw-html:official_site",
"web_fetch:results_found:readability:directory",
"web_fetch:results_found:readability:unknown",
"web_search:results_found:brave:mixed",
"web_search:results_found:brave:official_present"
],
"failedStrategies": [
"official_site_search:mismatched_geography",
"tool:memory_search:failed",
"tool:read:failed",
"tool:update_plan:failed",
"web_fetch:no_results:firecrawl:415designbuild.com",
"web_fetch:no_usable_signals:raw-html:houzz.com",
"web_fetch:no_usable_signals:readability:buildzoom.com",
"web_fetch:no_usable_signals:readability:cslb.ca.gov"
],
"sourcesAttempted": [
"memory_search:provider:auto",
"search_candidate:415designbuild.com",
"search_candidate:buildzoom.com",
"search_candidate:dexknows.com",
"search_candidate:facebook.com",
"search_candidate:homeadvisor.com",
"search_candidate:houzz.com",
"search_candidate:linkedin.com",
"search_candidate:mapquest.com",
"search_candidate:nextdoor.com",
"search_candidate:thebuildermarket.com",
"search_candidate:yelp.com",
"search_candidate:zoominfo.com",
"search_result_domain:415designbuild.com",
"search_result_domain:buildzoom.com",
"search_result_domain:dexknows.com",
"search_result_domain:facebook.com",
"search_result_domain:homeadvisor.com",
"search_result_domain:houzz.com",
"search_result_domain:linkedin.com",
"search_result_domain:mapquest.com",
"search_result_domain:nextdoor.com",
"search_result_domain:thebuildermarket.com",
"search_result_domain:yelp.com",
"search_result_domain:zoominfo.com",
"web_fetch_extractor_chain:browser",
"web_fetch_extractor_chain:firecrawl",
"web_fetch_extractor_chain:local",
"web_fetch_host:415designbuild.com",
"web_fetch_host:buildzoom.com",
"web_fetch_host:cslb.ca.gov",
"web_fetch_host:houzz.com",
"web_fetch_host:yelp.com",
"web_fetch_provider_chain:browser",
"web_fetch_provider_chain:firecrawl",
"web_fetch_provider_chain:local",
"web_fetch_routing:browser",
"web_fetch_routing:firecrawl",
"web_fetch_routing:local",
"web_fetch:extractor:firecrawl",
"web_fetch:extractor:raw-html",
"web_fetch:extractor:readability",
"web_fetch:provider:firecrawl",
"web_fetch:provider:local",
"web_search_provider_chain:brave",
"web_search_routing:brave",
"web_search:provider:brave"
],
"outcome": "resolved",
"outcome_reason": "All expected high-confidence fields were resolved.",
"fields_found_count": 3,
"fields_missing_count": 1,
"official_site_found": true,
"directory_fallback_used": true,
"strongest_source_type": "official_site",
"selected_providers": [
"auto",
"brave",
"firecrawl",
"local"
],
"selected_extractors": [
"raw-html",
"readability"
],
"contradictory_fields": [
"official_website",
"phone"
],
"official_site_candidates_rejected_count": 2,
"official_site_candidates_discovered": [
"https://415designbuild.com/",
"https://dexknows.com/",
"https://thebuildermarket.com/"
],
"official_site_candidates_rejected": [
{
"url": "https://thebuildermarket.com/",
"reason": "not_selected_as_confident_source"
},
{
"url": "https://dexknows.com/",
"reason": "not_selected_as_confident_source"
}
],
"directory_candidates_discovered": [
"https://buildzoom.com/",
"https://homeadvisor.com/",
"https://mapquest.com/",
"https://yelp.com/",
"https://zoominfo.com/"
],
"noisy_candidates_discovered": [
"https://facebook.com/",
"https://houzz.com/",
"https://linkedin.com/",
"https://nextdoor.com/"
],
"fetched_candidate_count": 16,
"official_site_candidates_discovered_count": 3,
"directory_candidates_count": 5,
"noisy_candidates_count": 4,
"escalated_provider_count": 0,
"escalated_extractor_count": 6,
"usable_candidates_count": 10,
"observations": [
"Directory/social-heavy fetch pattern; consider official-site strategy.",
"Repeated HTTP 403/404 on fetch steps.",
"Web tool routing: brave → results_found",
"Web tool routing: local → results_found",
"Web tool routing: local → http_error · firecrawl → no_results · browser → parse_error (skipped)"
],
"operational_findings": {
"fetch_mix": {
"official_site": 9,
"directory": 4,
"social": 0,
"community": 2,
"people_lookup": 0,
"unknown": 1
},
"official_site_found_after_query_pattern": "present_in_search_top_domains",
"error_rates": {
"http_403_404_loop_count": 3
},
"domain_fetch_outcomes": 3
},
"query_effectiveness": [
{
"query_pattern": "phone_lookup",
"step_number": 21,
"produced_candidate_count": 2,
"produced_unique_domains": 2,
"produced_fetchable_candidates": 2,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "name_plus_website",
"step_number": 22,
"produced_candidate_count": 3,
"produced_unique_domains": 3,
"produced_fetchable_candidates": 3,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "address_plus_name",
"step_number": 23,
"produced_candidate_count": 3,
"produced_unique_domains": 2,
"produced_fetchable_candidates": 3,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0.3333333333333333
},
{
"query_pattern": "phone_lookup",
"step_number": 24,
"produced_candidate_count": 5,
"produced_unique_domains": 4,
"produced_fetchable_candidates": 5,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0.2
},
{
"query_pattern": "phone_lookup",
"step_number": 31,
"produced_candidate_count": 5,
"produced_unique_domains": 5,
"produced_fetchable_candidates": 5,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "phone_lookup",
"step_number": 32,
"produced_candidate_count": 5,
"produced_unique_domains": 5,
"produced_fetchable_candidates": 5,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "phone_lookup",
"step_number": 33,
"produced_candidate_count": 5,
"produced_unique_domains": 5,
"produced_fetchable_candidates": 5,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "name_plus_website",
"step_number": 34,
"produced_candidate_count": 3,
"produced_unique_domains": 3,
"produced_fetchable_candidates": 3,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "phone_lookup",
"step_number": 35,
"produced_candidate_count": 5,
"produced_unique_domains": 5,
"produced_fetchable_candidates": 5,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "phone_lookup",
"step_number": 36,
"produced_candidate_count": 4,
"produced_unique_domains": 4,
"produced_fetchable_candidates": 4,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "name_plus_website",
"step_number": 52,
"produced_candidate_count": 3,
"produced_unique_domains": 1,
"produced_fetchable_candidates": 3,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0.6666666666666666
}
],
"funnel": {
"discovered_candidate_count": 43,
"deduped_candidate_count": 12,
"selected_for_fetch_count": 16,
"fetch_success_count": 5,
"evaluated_candidate_count": 56,
"selected_candidate_count": 2
},
"domain_noise_summary": [
{
"domain": "415designbuild.com",
"times_seen": 4,
"times_fetched": 4,
"usable_signal_count": 4,
"noise_classification": "low_noise"
},
{
"domain": "buildzoom.com",
"times_seen": 1,
"times_fetched": 1,
"usable_signal_count": 0,
"noise_classification": "high_noise"
},
{
"domain": "houzz.com",
"times_seen": 1,
"times_fetched": 1,
"usable_signal_count": 0,
"noise_classification": "medium_noise"
},
{
"domain": "yelp.com",
"times_seen": 1,
"times_fetched": 1,
"usable_signal_count": 1,
"noise_classification": "high_noise"
},
{
"domain": "cslb.ca.gov",
"times_seen": 1,
"times_fetched": 1,
"usable_signal_count": 0,
"noise_classification": "medium_noise"
}
],
"search_rounds": [
{
"search_round": 1,
"round_goal": "search:phone_lookup",
"queries": [
"phone_lookup"
],
"candidate_count": 2
},
{
"search_round": 2,
"round_goal": "search:name_plus_website",
"queries": [
"name_plus_website"
],
"candidate_count": 3
},
{
"search_round": 3,
"round_goal": "search:address_plus_name",
"queries": [
"address_plus_name"
],
"candidate_count": 3
},
{
"search_round": 4,
"round_goal": "search:phone_lookup",
"queries": [
"phone_lookup"
],
"candidate_count": 20
},
{
"search_round": 5,
"round_goal": "search:name_plus_website",
"queries": [
"name_plus_website"
],
"candidate_count": 3
},
{
"search_round": 6,
"round_goal": "search:phone_lookup",
"queries": [
"phone_lookup"
],
"candidate_count": 9
},
{
"search_round": 7,
"round_goal": "search:name_plus_website",
"queries": [
"name_plus_website"
],
"candidate_count": 3
}
],
"investigation_gaps": [
{
"field": "contact_name",
"high_priority_candidates_not_fetched": [
"https://www.facebook.com/415designbuild/",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210"
],
"reason_not_fetched": "candidate_urls_not_selected_for_web_fetch"
}
]
},
"builder_summary": {
"repeatable_failures": [
"tool:read:failed",
"tool:memory_search:failed",
"tool:update_plan:failed",
"web_fetch:no_results:firecrawl:415designbuild.com",
"web_fetch:no_usable_signals:readability:buildzoom.com",
"official_site_search:mismatched_geography",
"web_fetch:no_usable_signals:raw-html:houzz.com",
"web_fetch:no_usable_signals:readability:cslb.ca.gov"
],
"likely_tool_opportunities": [
"Directory/social-heavy fetch pattern; consider official-site strategy.",
"Repeated HTTP 403/404 on fetch steps.",
"Web tool routing: brave → results_found",
"Web tool routing: local → results_found",
"Web tool routing: local → http_error · firecrawl → no_results · browser → parse_error (skipped)"
],
"likely_skill_opportunities": [],
"highest_noise_sources": [
{
"domain": "buildzoom.com",
"times_seen": 1,
"times_fetched": 1,
"usable_signal_count": 0,
"noise_classification": "high_noise"
},
{
"domain": "yelp.com",
"times_seen": 1,
"times_fetched": 1,
"usable_signal_count": 1,
"noise_classification": "high_noise"
}
],
"highest_value_queries": [
{
"query_pattern": "phone_lookup",
"step_number": 17,
"produced_candidate_count": 0,
"produced_unique_domains": 0,
"produced_fetchable_candidates": 0,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "name_plus_website",
"step_number": 18,
"produced_candidate_count": 0,
"produced_unique_domains": 0,
"produced_fetchable_candidates": 0,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "address_plus_name",
"step_number": 19,
"produced_candidate_count": 0,
"produced_unique_domains": 0,
"produced_fetchable_candidates": 0,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "phone_lookup",
"step_number": 20,
"produced_candidate_count": 0,
"produced_unique_domains": 0,
"produced_fetchable_candidates": 0,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "phone_lookup",
"step_number": 21,
"produced_candidate_count": 2,
"produced_unique_domains": 2,
"produced_fetchable_candidates": 2,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "name_plus_website",
"step_number": 22,
"produced_candidate_count": 3,
"produced_unique_domains": 3,
"produced_fetchable_candidates": 3,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0
},
{
"query_pattern": "address_plus_name",
"step_number": 23,
"produced_candidate_count": 3,
"produced_unique_domains": 2,
"produced_fetchable_candidates": 3,
"produced_official_site_candidate": false,
"noise_ratio": 0,
"duplicate_ratio": 0.3333333333333333
},
{
"query_pattern": "phone_lookup",
"step_number": 24,
"produced_candidate_count": 5,
"produced_unique_domains": 4,
"produced_fetchable_candidates": 5,
"produced_official_site_candidate": true,
"noise_ratio": 0,
"duplicate_ratio": 0.2
}
],
"highest_value_signals": [
{
"field": "phone",
"value": "(415) 347 5627",
"cross_source_confirmed": true,
"supporting_sources": [
"https://www.415designbuild.com/",
"https://www.yelp.com/biz/415-design-build-brisbane-2"
],
"supporting_source_types": [
"official_site",
"directory"
]
}
]
},
"field_resolution": {
"official_website": {
"status": "resolved",
"winning_source": "https://www.415designbuild.com/",
"candidate_count": 2,
"raw_candidate_value_count": 9,
"evaluated_candidate_count": 2,
"investigated_candidate_count": 5,
"discovered_candidate_count": 17,
"unresolved_reason": null,
"unresolved_code": null,
"likely_best_candidate": "https://www.415designbuild.com/",
"likely_best_candidate_reason": "Top score 375 from official_site/high.",
"rejection_reasons": [
"https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956 was rejected for official_website because it ranked below https://www.415designbuild.com/ (score 370 vs 375; official_site/high, identity partial, geography partial). Values seen: https://cslb.ca.gov/."
],
"final_decision_summary": "Selected https://www.415designbuild.com/ for official_website because it had the strongest combined evidence (official_site/high, identity exact, geography partial). It outranked https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956 (375 vs 370).",
"raw_discovered_candidates": [
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.homeadvisor.com/rated.415DesignBuild.93146341.html",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://nextdoor.com/pages/bay-handyman-san-francisco-ca/",
"https://thebuildermarket.com/pros/lists/best-general-contractors-in-brisbane-ca-1840028147",
"https://www.dexknows.com/danville-ca/handy-person-services/",
"https://www.mapquest.com/us/california/415-property-services-421632951",
"https://www.linkedin.com/in/kenneth-crompton-4245b6104/",
"https://www.linkedin.com/in/kenneth-crompton-44975611b/",
"https://www.linkedin.com/in/kenneth-crompton-b7362854/"
],
"normalized_evaluated_candidates": [
"https://www.415designbuild.com/",
"https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956"
],
"candidate_rankings": [
{
"candidate_url": "https://www.415designbuild.com/",
"candidate_score": 375,
"candidate_score_breakdown": {
"source_type_score": 5,
"identity_score": 4,
"geography_score": 2,
"field_support_score": 3,
"cross_source_confirmation_score": 0,
"penalty_score": 0
},
"candidate_rank": 1,
"evidence_strength": "strong",
"candidate_values": [
"https://415designbuild.com/"
],
"tie_break": null,
"field_signal_strength": {
"official_website": {
"confidence_score": 0.99,
"source_weight": 5,
"identity_weight": 4,
"geography_weight": 2,
"supporting_signals": [
"trust:high",
"source:official_site"
]
}
},
"evaluation_gate_passed": true,
"evaluation_gate_reason": "meets_minimum_score_ratio"
},
{
"candidate_url": "https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956",
"candidate_score": 370,
"candidate_score_breakdown": {
"source_type_score": 5,
"identity_score": 3,
"geography_score": 2,
"field_support_score": 3,
"cross_source_confirmation_score": 0,
"penalty_score": 0
},
"candidate_rank": 2,
"evidence_strength": "strong",
"candidate_values": [
"https://cslb.ca.gov/"
],
"tie_break": null,
"field_signal_strength": {
"official_website": {
"confidence_score": 0.9814666666666667,
"source_weight": 5,
"identity_weight": 3,
"geography_weight": 2,
"supporting_signals": [
"trust:high",
"source:official_site"
]
}
},
"evaluation_gate_passed": true,
"evaluation_gate_reason": "meets_minimum_score_ratio"
}
]
},
"email": {
"status": "resolved",
"winning_source": "https://www.415designbuild.com/",
"candidate_count": 1,
"raw_candidate_value_count": 1,
"evaluated_candidate_count": 1,
"investigated_candidate_count": 1,
"discovered_candidate_count": 17,
"unresolved_reason": null,
"unresolved_code": null,
"likely_best_candidate": "https://www.415designbuild.com/",
"likely_best_candidate_reason": "Top score 372 from official_site/high.",
"rejection_reasons": [],
"final_decision_summary": "Selected https://www.415designbuild.com/ for email because it had the strongest combined evidence (official_site/high, identity exact, geography partial).",
"raw_discovered_candidates": [
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.homeadvisor.com/rated.415DesignBuild.93146341.html",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://nextdoor.com/pages/bay-handyman-san-francisco-ca/",
"https://thebuildermarket.com/pros/lists/best-general-contractors-in-brisbane-ca-1840028147",
"https://www.dexknows.com/danville-ca/handy-person-services/",
"https://www.mapquest.com/us/california/415-property-services-421632951",
"https://www.linkedin.com/in/kenneth-crompton-4245b6104/",
"https://www.linkedin.com/in/kenneth-crompton-44975611b/",
"https://www.linkedin.com/in/kenneth-crompton-b7362854/"
],
"normalized_evaluated_candidates": [
"https://www.415designbuild.com/"
],
"candidate_rankings": [
{
"candidate_url": "https://www.415designbuild.com/",
"candidate_score": 372,
"candidate_score_breakdown": {
"source_type_score": 5,
"identity_score": 4,
"geography_score": 2,
"field_support_score": 3,
"cross_source_confirmation_score": 0,
"penalty_score": 0
},
"candidate_rank": 1,
"evidence_strength": "strong",
"candidate_values": [
"info@415designbuild.com"
],
"tie_break": null,
"field_signal_strength": {
"email": {
"confidence_score": 0.99,
"source_weight": 5,
"identity_weight": 4,
"geography_weight": 2,
"supporting_signals": [
"trust:high",
"source:official_site"
]
}
},
"evaluation_gate_passed": true,
"evaluation_gate_reason": "meets_minimum_score_ratio"
}
]
},
"phone": {
"status": "resolved",
"winning_source": "https://www.415designbuild.com/",
"candidate_count": 2,
"raw_candidate_value_count": 5,
"evaluated_candidate_count": 2,
"investigated_candidate_count": 2,
"discovered_candidate_count": 17,
"unresolved_reason": null,
"unresolved_code": null,
"likely_best_candidate": "https://www.415designbuild.com/",
"likely_best_candidate_reason": "Top score 372 from official_site/high.",
"rejection_reasons": [
"https://www.yelp.com/biz/415-design-build-brisbane-2 was rejected for phone because it ranked below https://www.415designbuild.com/ (score 131 vs 372; directory/low, identity weak, geography mismatch). Values seen: (415) 347 5627."
],
"final_decision_summary": "Selected https://www.415designbuild.com/ for phone because it had the strongest combined evidence (official_site/high, identity exact, geography partial). It outranked https://www.yelp.com/biz/415-design-build-brisbane-2 (372 vs 131).",
"raw_discovered_candidates": [
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.homeadvisor.com/rated.415DesignBuild.93146341.html",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://nextdoor.com/pages/bay-handyman-san-francisco-ca/",
"https://thebuildermarket.com/pros/lists/best-general-contractors-in-brisbane-ca-1840028147",
"https://www.dexknows.com/danville-ca/handy-person-services/",
"https://www.mapquest.com/us/california/415-property-services-421632951",
"https://www.linkedin.com/in/kenneth-crompton-4245b6104/",
"https://www.linkedin.com/in/kenneth-crompton-44975611b/",
"https://www.linkedin.com/in/kenneth-crompton-b7362854/"
],
"normalized_evaluated_candidates": [
"https://www.415designbuild.com/",
"https://www.yelp.com/biz/415-design-build-brisbane-2"
],
"candidate_rankings": [
{
"candidate_url": "https://www.415designbuild.com/",
"candidate_score": 372,
"candidate_score_breakdown": {
"source_type_score": 5,
"identity_score": 4,
"geography_score": 2,
"field_support_score": 3,
"cross_source_confirmation_score": 0,
"penalty_score": 0
},
"candidate_rank": 1,
"evidence_strength": "strong",
"candidate_values": [
"(415) 347 5627",
"(122) 402 8902",
"(122) 402 9454",
"(190) 587 4569"
],
"tie_break": null,
"field_signal_strength": {
"phone": {
"confidence_score": 0.99,
"source_weight": 5,
"identity_weight": 4,
"geography_weight": 2,
"supporting_signals": [
"trust:high",
"source:official_site"
]
}
},
"evaluation_gate_passed": true,
"evaluation_gate_reason": "meets_minimum_score_ratio"
},
{
"candidate_url": "https://www.yelp.com/biz/415-design-build-brisbane-2",
"candidate_score": 131,
"candidate_score_breakdown": {
"source_type_score": 2,
"identity_score": 2,
"geography_score": 1,
"field_support_score": 1,
"cross_source_confirmation_score": 0,
"penalty_score": 0
},
"candidate_rank": 2,
"evidence_strength": "weak",
"candidate_values": [
"(415) 347 5627"
],
"tie_break": null,
"field_signal_strength": {
"phone": {
"confidence_score": 0.5753763440860216,
"source_weight": 2,
"identity_weight": 2,
"geography_weight": 1,
"supporting_signals": [
"trust:low",
"source:directory"
]
}
},
"evaluation_gate_passed": false,
"evaluation_gate_reason": "below_minimum_score_ratio"
}
]
},
"contact_name": {
"status": "unresolved",
"winning_source": null,
"candidate_count": 0,
"raw_candidate_value_count": 0,
"evaluated_candidate_count": 0,
"investigated_candidate_count": 0,
"discovered_candidate_count": 17,
"unresolved_code": "no_verified_contact_name",
"unresolved_reason": "no_verified_contact_name",
"likely_best_candidate": null,
"likely_best_candidate_reason": null,
"rejection_reasons": [
"No candidate values were captured in tool traces."
],
"final_decision_summary": "No confident contact_name candidate found.",
"raw_discovered_candidates": [
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.homeadvisor.com/rated.415DesignBuild.93146341.html",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://nextdoor.com/pages/bay-handyman-san-francisco-ca/",
"https://thebuildermarket.com/pros/lists/best-general-contractors-in-brisbane-ca-1840028147",
"https://www.dexknows.com/danville-ca/handy-person-services/",
"https://www.mapquest.com/us/california/415-property-services-421632951",
"https://www.linkedin.com/in/kenneth-crompton-4245b6104/",
"https://www.linkedin.com/in/kenneth-crompton-44975611b/",
"https://www.linkedin.com/in/kenneth-crompton-b7362854/"
],
"normalized_evaluated_candidates": [],
"candidate_rankings": []
}
},
"conflicts": [
{
"field": "official_website",
"values": [
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/"
},
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/contact"
},
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/about"
},
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/team"
},
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/"
},
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/contact"
},
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/about"
},
{
"value": "https://415designbuild.com/",
"source": "https://www.415designbuild.com/team"
},
{
"value": "https://cslb.ca.gov/",
"source": "https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956"
}
],
"selected_value": "https://415designbuild.com/",
"selection_reason": "Selected https://www.415designbuild.com/ for official_website because it had the strongest combined evidence (official_site/high, identity exact, geography partial). It outranked https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956 (375 vs 370).",
"distinct_value_count": 2,
"supporting_source_count_by_value": {
"https://415designbuild.com/": 8,
"https://cslb.ca.gov/": 1
},
"selected_value_support_count": 8,
"rejected_value_support_count": 1
},
{
"field": "phone",
"values": [
{
"value": "(415) 347 5627",
"source": "https://www.415designbuild.com/"
},
{
"value": "(122) 402 8902",
"source": "https://www.415designbuild.com/"
},
{
"value": "(122) 402 9454",
"source": "https://www.415designbuild.com/"
},
{
"value": "(190) 587 4569",
"source": "https://www.415designbuild.com/"
},
{
"value": "(415) 347 5627",
"source": "https://www.yelp.com/biz/415-design-build-brisbane-2"
}
],
"selected_value": "(415) 347 5627",
"selection_reason": "Selected https://www.415designbuild.com/ for phone because it had the strongest combined evidence (official_site/high, identity exact, geography partial). It outranked https://www.yelp.com/biz/415-design-build-brisbane-2 (372 vs 131).",
"distinct_value_count": 4,
"supporting_source_count_by_value": {
"(415) 347 5627": 2,
"(122) 402 8902": 1,
"(122) 402 9454": 1,
"(190) 587 4569": 1
},
"selected_value_support_count": 2,
"rejected_value_support_count": 3
}
],
"resolution_summary": {
"official_website": "resolved:https://415designbuild.com/",
"email": "resolved:info@415designbuild.com",
"phone": "resolved:(415) 347 5627",
"contact_name": "unresolved:no_verified_contact_name"
},
"cross_source_confirmations": [
{
"field": "phone",
"value": "(415) 347 5627",
"cross_source_confirmed": true,
"supporting_sources": [
"https://www.415designbuild.com/",
"https://www.yelp.com/biz/415-design-build-brisbane-2"
],
"supporting_source_types": [
"official_site",
"directory"
]
}
],
"decision_log_patterns": [
{
"decision_type": "escalate_extractor",
"example": {
"decision_type": "escalate_extractor",
"decision_stage": "lifecycle",
"field": null,
"candidate_url": null,
"selected_value": null,
"selected_source": "firecrawl",
"rejected_source": "local",
"reason": "Escalated after local returned http_error.",
"evidence_strength": "strong",
"candidate_score": null,
"candidate_rank": null
},
"count": 6
},
{
"decision_type": "final_decision_summary",
"example": {
"decision_type": "final_decision_summary",
"decision_stage": "final_selection",
"field": "official_website",
"candidate_url": "https://www.415designbuild.com/",
"selected_value": "https://415designbuild.com/",
"selected_source": "https://www.415designbuild.com/",
"rejected_source": null,
"reason": "Selected https://www.415designbuild.com/ for official_website because it had the strongest combined evidence (official_site/high, identity exact, geography partial). It outranked https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956 (375 vs 370).",
"evidence_strength": "strong",
"candidate_score": 375,
"candidate_rank": 1
},
"count": 4
},
{
"decision_type": "reject_candidate",
"example": {
"decision_type": "reject_candidate",
"decision_stage": "evaluation",
"field": "official_website",
"decision_code": "reject_candidate",
"reason_codes": [
"weaker_source_type"
],
"candidate_url": "https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956",
"selected_value": "https://415designbuild.com/",
"selected_source": "https://www.415designbuild.com/",
"rejected_source": "https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956",
"rejection_code": "duplicate_of_stronger_candidate",
"reason": "https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956 was rejected for official_website because it ranked below https://www.415designbuild.com/ (score 370 vs 375; official_site/high, identity partial, geography partial). Values seen: https://cslb.ca.gov/.",
"evidence_strength": "strong",
"candidate_score": 370,
"candidate_rank": 2
},
"count": 2
},
{
"decision_type": "select_candidate_for_fetch",
"example": {
"decision_type": "select_candidate_for_fetch",
"decision_code": "select_candidate_for_fetch",
"reason_codes": [
"high_search_rank"
],
"decision_stage": "lifecycle",
"field": null,
"candidate_url": "https://www.415designbuild.com/",
"fetch_reason_codes": null,
"selected_value": null,
"selected_source": "https://www.415designbuild.com/",
"rejected_source": null,
"reason": "Candidate selected for fetch investigation.",
"evidence_strength": "strong",
"candidate_score": null,
"candidate_rank": null
},
"count": 5
}
],
"candidate_lifecycle_funnel": {
"official_website": {
"pool_type": "discovered_domains",
"values": [
{
"value": "https://www.facebook.com/415designbuild/",
"source": "facebook.com"
},
{
"value": "https://www.buildzoom.com/contractor/415-design-build",
"source": "buildzoom.com"
},
{
"value": "https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"source": "houzz.com"
},
{
"value": "https://www.zoominfo.com/c/415-design/546851842",
"source": "zoominfo.com"
},
{
"value": "https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"source": "yelp.com"
},
{
"value": "https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210",
"source": "houzz.com"
},
{
"value": "https://www.415designbuild.com/",
"source": "415designbuild.com"
},
{
"value": "https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"source": "houzz.com"
},
{
"value": "https://www.homeadvisor.com/rated.415DesignBuild.93146341.html",
"source": "homeadvisor.com"
},
{
"value": "https://www.yelp.com/biz/415-design-build-brisbane-2",
"source": "yelp.com"
},
{
"value": "https://nextdoor.com/pages/bay-handyman-san-francisco-ca/",
"source": "nextdoor.com"
},
{
"value": "https://thebuildermarket.com/pros/lists/best-general-contractors-in-brisbane-ca-1840028147",
"source": "thebuildermarket.com"
},
{
"value": "https://www.dexknows.com/danville-ca/handy-person-services/",
"source": "dexknows.com"
},
{
"value": "https://www.mapquest.com/us/california/415-property-services-421632951",
"source": "mapquest.com"
},
{
"value": "https://www.linkedin.com/in/kenneth-crompton-4245b6104/",
"source": "linkedin.com"
},
{
"value": "https://www.linkedin.com/in/kenneth-crompton-44975611b/",
"source": "linkedin.com"
},
{
"value": "https://www.linkedin.com/in/kenneth-crompton-b7362854/",
"source": "linkedin.com"
}
],
"note": "Search discovered multiple candidate domains before final field resolution."
},
"raw_discovered_candidates": [
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.homeadvisor.com/rated.415DesignBuild.93146341.html",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.415designbuild.com/",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.facebook.com/415designbuild/",
"https://nextdoor.com/pages/bay-handyman-san-francisco-ca/",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://thebuildermarket.com/pros/lists/best-general-contractors-in-brisbane-ca-1840028147",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.415designbuild.com/",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.dexknows.com/danville-ca/handy-person-services/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.mapquest.com/us/california/415-property-services-421632951",
"https://www.linkedin.com/in/kenneth-crompton-4245b6104/",
"https://www.linkedin.com/in/kenneth-crompton-44975611b/",
"https://www.linkedin.com/in/kenneth-crompton-b7362854/"
],
"canonical_candidates": [
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.zoominfo.com/c/415-design/546851842",
"https://www.houzz.com/professionals/general-contractor/rohnert-park-ca-us-project-type-exterior-door-installation-probr1-bo~t_11786~r_5388564~sv_29281?fi=210",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.homeadvisor.com/rated.415DesignBuild.93146341.html",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.415designbuild.com/",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.415designbuild.com/",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.facebook.com/415designbuild/",
"https://nextdoor.com/pages/bay-handyman-san-francisco-ca/",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://thebuildermarket.com/pros/lists/best-general-contractors-in-brisbane-ca-1840028147",
"https://www.yelp.com/biz/415-design-build-cameron-park?osq=Contractors",
"https://www.415designbuild.com/",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.facebook.com/415designbuild/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.dexknows.com/danville-ca/handy-person-services/",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/design-build-firms/415-design-build-pfvwus-pf~816305527",
"https://www.mapquest.com/us/california/415-property-services-421632951",
"https://www.linkedin.com/in/kenneth-crompton-4245b6104/",
"https://www.linkedin.com/in/kenneth-crompton-44975611b/",
"https://www.linkedin.com/in/kenneth-crompton-b7362854/"
],
"deduped_candidates": [
"facebook.com",
"buildzoom.com",
"houzz.com",
"zoominfo.com",
"yelp.com",
"415designbuild.com",
"homeadvisor.com",
"nextdoor.com",
"thebuildermarket.com",
"dexknows.com",
"mapquest.com",
"linkedin.com"
],
"evaluated_candidates": [
"read",
"memory_search",
"auto",
"update_plan",
"web_search",
"brave",
"https://www.415designbuild.com/",
"https://www.415designbuild.com/contact",
"https://www.415designbuild.com/about",
"https://www.415designbuild.com/team",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956"
],
"final_ranked_candidates": [
"read",
"memory_search",
"auto",
"update_plan",
"web_search",
"brave",
"https://www.415designbuild.com/",
"https://www.415designbuild.com/contact",
"https://www.415designbuild.com/about",
"https://www.415designbuild.com/team",
"https://www.buildzoom.com/contractor/415-design-build",
"https://www.houzz.com/professionals/general-contractors/415-design-build-pfvwus-pf~850151346",
"https://www.yelp.com/biz/415-design-build-brisbane-2",
"https://cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1016956"
]
},
"stats": {
"original_step_count": 56,
"distilled_tool_types": 5,
"original_decision_count": 17,
"distilled_decision_types": 4,
"compression_ratio": "~11x"
}
}
