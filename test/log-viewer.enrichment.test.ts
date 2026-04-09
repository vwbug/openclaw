import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SPEC_AGENT_ENRICHMENT_SCHEMA_VERSION,
  SPEC_DESIGN_INPUT_SCHEMA_VERSION,
  attachEnrichment,
  buildSpecAgentEnrichmentExport,
  buildSpecDesignInput,
  buildTraceSummary,
  resolveFieldResolutions,
} from "../scripts/log-viewer.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

describe("log-viewer enrichment (SpecAgent v3)", () => {
  it("exports v3 schema version", () => {
    expect(SPEC_AGENT_ENRICHMENT_SCHEMA_VERSION).toBe("openclaw.specAgent.enrichment.v3");
  });

  it("exports SpecDesignInput schema version", () => {
    expect(SPEC_DESIGN_INPUT_SCHEMA_VERSION).toBe("openclaw.specDesignInput.v1");
  });

  it("resolves field data and cross-source confirmations from fixture events", async () => {
    const raw = await readFile(path.join(here, "fixtures/tool-trace/minimal-run.jsonl"), "utf8");
    const events = raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const run = {
      entryId: "fixture-run",
      runId: "fixture-run",
      occurrence: 1,
      contractorId: "ctr_fixture",
      startedAt: (events[0]?.timestamp as string) ?? null,
      endedAt: (events[events.length - 1]?.timestamp as string) ?? null,
      steps: events.length,
      tools: new Set(events.map((e) => e.tool as string).filter(Boolean)),
      statuses: new Set(events.map((e) => e.status as string).filter(Boolean)),
      providers: [],
      events,
    };
    const fieldResolutionResult = resolveFieldResolutions(run);
    expect(fieldResolutionResult.discoveredCandidates.length).toBeGreaterThan(0);
    expect(fieldResolutionResult.cross_source_confirmations).toBeDefined();
    const traceSummary = buildTraceSummary(run, fieldResolutionResult);
    expect(Array.isArray(traceSummary.query_effectiveness)).toBe(true);
    expect(traceSummary.query_effectiveness.length).toBeGreaterThan(0);
    expect(traceSummary.builder_summary?.repeatable_failures).toBeDefined();
    expect(traceSummary.operational_findings?.fetch_mix).toBeDefined();
    expect(traceSummary.funnel?.discovered_candidate_count).toBeGreaterThan(0);
  });

  it("buildSpecAgentEnrichmentExport matches fixture snapshot (generatedAt scrubbed)", async () => {
    const raw = await readFile(path.join(here, "fixtures/tool-trace/minimal-run.jsonl"), "utf8");
    const events = raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const run = {
      entryId: "fixture-run",
      runId: "fixture-run",
      occurrence: 1,
      contractorId: "ctr_fixture",
      startedAt: (events[0]?.timestamp as string) ?? null,
      endedAt: (events[events.length - 1]?.timestamp as string) ?? null,
      steps: events.length,
      tools: new Set(events.map((e) => e.tool as string).filter(Boolean)),
      statuses: new Set(events.map((e) => e.status as string).filter(Boolean)),
      providers: [],
      events,
    };
    const payload = buildSpecAgentEnrichmentExport(run);
    const stable = { ...payload, generatedAt: "<scrubbed>" };
    expect(stable).toMatchSnapshot();
  });

  it("buildSpecDesignInput matches fixture snapshot (generatedAt scrubbed)", async () => {
    const raw = await readFile(path.join(here, "fixtures/tool-trace/minimal-run.jsonl"), "utf8");
    const events = raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const run = {
      entryId: "fixture-run",
      runId: "fixture-run",
      occurrence: 1,
      contractorId: "ctr_fixture",
      startedAt: (events[0]?.timestamp as string) ?? null,
      endedAt: (events[events.length - 1]?.timestamp as string) ?? null,
      steps: events.length,
      tools: new Set(events.map((e) => e.tool as string).filter(Boolean)),
      statuses: new Set(events.map((e) => e.status as string).filter(Boolean)),
      providers: [],
      events,
    };
    const exportPayload = buildSpecAgentEnrichmentExport(run);
    const distilled = buildSpecDesignInput(exportPayload);
    const stable = { ...distilled, generatedAt: "<scrubbed>" };
    expect(stable).toMatchSnapshot();
  });

  it("attachEnrichment merges pools and builder_summary", async () => {
    const raw = await readFile(path.join(here, "fixtures/tool-trace/minimal-run.jsonl"), "utf8");
    const events = raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const run = {
      entryId: "fixture-run",
      runId: "fixture-run",
      occurrence: 1,
      contractorId: "ctr_fixture",
      startedAt: null,
      endedAt: null,
      steps: events.length,
      tools: new Set<string>(),
      statuses: new Set<string>(),
      providers: [],
      events,
    };
    const enriched = attachEnrichment(run);
    expect(enriched.enrichment.candidate_pools?.raw_discovered_candidates?.length).toBeGreaterThan(
      0,
    );
    expect(enriched.enrichment.builder_summary).toBeTruthy();
    expect(enriched.enrichment.traceSummary.investigation_gaps).toBeDefined();
  });
});
