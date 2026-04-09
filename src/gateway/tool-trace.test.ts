import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registerAgentRunContext, resetAgentRunContextForTest } from "../infra/agent-events.js";
import { canonicalizeDomain, createToolTraceRecorder } from "./tool-trace.js";

async function readJsonl(filePath: string) {
  const content = await fs.readFile(filePath, "utf8");
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe("createToolTraceRecorder", () => {
  afterEach(() => {
    resetAgentRunContextForTest();
  });

  it("writes normalized tool trace events and dedupes repeated updates", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-1", { contractorId: "ctr_acme" });

    recorder?.record(
      {
        runId: "raw-run-1",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_000,
        data: {
          phase: "start",
          name: "web_search",
          toolCallId: "tc-1",
          args: { query: "Acme Electric website and email" },
        },
      },
      { runId: "client-run-1" },
    );
    recorder?.record(
      {
        runId: "raw-run-1",
        seq: 2,
        stream: "tool",
        ts: 1_710_000_000_001,
        data: {
          phase: "update",
          name: "web_search",
          toolCallId: "tc-1",
          partialResult: { content: [{ type: "text", text: "Searching DuckDuckGo for Acme..." }] },
        },
      },
      { runId: "client-run-1" },
    );
    recorder?.record(
      {
        runId: "raw-run-1",
        seq: 3,
        stream: "tool",
        ts: 1_710_000_000_002,
        data: {
          phase: "update",
          name: "web_search",
          toolCallId: "tc-1",
          partialResult: { content: [{ type: "text", text: "Searching DuckDuckGo for Acme..." }] },
        },
      },
      { runId: "client-run-1" },
    );
    recorder?.record(
      {
        runId: "raw-run-1",
        seq: 4,
        stream: "tool",
        ts: 1_710_000_000_003,
        data: {
          phase: "result",
          name: "web_search",
          toolCallId: "tc-1",
          result: {
            details: {
              status: "completed",
              count: 1,
              results: [{ url: "https://acme.example" }],
            },
            content: [{ type: "text", text: "Found official website https://acme.example" }],
          },
        },
      },
      { runId: "client-run-1" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(3);
    });

    const rows = await readJsonl(filePath);
    expect(rows.map((row) => row.step_number)).toEqual([1, 2, 3]);
    expect(rows[0]).toMatchObject({
      runId: "client-run-1",
      contractorId: "ctr_acme",
      tool: "web_search",
      status: "started",
      result_state: null,
      error_type: null,
    });
    expect(rows[0]?.input).toMatchObject({
      query: "Acme Electric website and email",
    });
    expect(rows[0]?.query_pattern).toBeTruthy();
    expect(rows[1]?.normalized_output_summary).toBe("Searching DuckDuckGo for Acme...");
    expect(rows[1]?.status).toBe("started");
    expect(rows[2]?.status).toBe("completed");
    expect(rows[2]?.result_state).toBe("results_found");
    expect(rows[2]?.normalized_output_summary).toBe("Found official website https://acme.example");
  });

  it("marks approval-pending tool results as failed with result_state blocked", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-2", { contractorId: "ctr_blocked" });

    recorder?.record(
      {
        runId: "raw-run-2",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_100,
        data: {
          phase: "start",
          name: "exec",
          toolCallId: "tc-blocked",
          args: { command: "curl https://example.com" },
        },
      },
      { runId: "client-run-2" },
    );
    recorder?.record(
      {
        runId: "raw-run-2",
        seq: 2,
        stream: "tool",
        ts: 1_710_000_000_101,
        data: {
          phase: "result",
          name: "exec",
          toolCallId: "tc-blocked",
          result: {
            details: {
              status: "approval-pending",
              command: "curl https://example.com",
            },
          },
        },
      },
      { runId: "client-run-2" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(2);
    });

    const rows = await readJsonl(filePath);
    expect(rows[1]).toMatchObject({
      runId: "client-run-2",
      contractorId: "ctr_blocked",
      tool: "exec",
      status: "failed",
      result_state: "blocked",
      error_type: "approval_pending",
      step_number: 2,
    });
    expect(rows[1]?.input).toMatchObject({
      command: "curl https://example.com",
    });
  });

  it("classifies Brave web_search with results as completed/results_found even when isError is true", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-brave", { contractorId: "ctr_x" });

    const payload = {
      provider: "brave",
      query: "test",
      count: 8,
      results: [{ url: "https://example.com/page" }, { url: "https://other.org/x" }],
    };

    recorder?.record(
      {
        runId: "raw-brave",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_200,
        data: {
          phase: "result",
          name: "web_search",
          toolCallId: "tc-brave",
          isError: true,
          result: {
            details: { status: "error" },
            content: [{ type: "text", text: JSON.stringify(payload) }],
          },
        },
      },
      { runId: "client-run-brave" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(1);
    });

    const rows = await readJsonl(filePath);
    expect(rows[0]).toMatchObject({
      status: "completed",
      result_state: "results_found",
      provider: "brave",
      result_count: 8,
      error_type: null,
    });
    expect(Array.isArray(rows[0]?.top_domains)).toBe(true);
  });

  it("records routing_attempts from web_search structured details", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-route", { contractorId: "ctr_r" });

    recorder?.record(
      {
        runId: "raw-route",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_300,
        data: {
          phase: "result",
          name: "web_search",
          toolCallId: "tc-route",
          result: {
            details: {
              query: "q",
              count: 1,
              provider: "beta",
              routing: {
                enabled: true,
                selectedProvider: "beta",
                result_state: "results_found",
                attempts: [
                  { provider: "alpha", result_state: "no_results" },
                  { provider: "beta", result_state: "results_found" },
                ],
              },
            },
          },
        },
      },
      { runId: "client-run-route" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(1);
    });

    const rows = await readJsonl(filePath);
    expect(rows[0]?.routing_attempts).toEqual([
      {
        provider: "alpha",
        result_state: "no_results",
        from_provider: null,
        to_provider: "alpha",
        escalation_trigger: null,
        escalation_outcome: "no_results",
      },
      {
        provider: "beta",
        result_state: "results_found",
        from_provider: "alpha",
        to_provider: "beta",
        escalation_trigger: "no_results",
        escalation_outcome: "results_found",
      },
    ]);
  });

  it("classifies browser page results as completed/results_found", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-browser", { contractorId: "ctr_browser" });

    recorder?.record(
      {
        runId: "raw-browser",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_400,
        data: {
          phase: "result",
          name: "browser",
          toolCallId: "tc-browser",
          isError: true,
          result: {
            details: {
              targetId: "tab-1",
              title: "Example Domain",
              url: "https://example.com/",
              type: "page",
            },
          },
        },
      },
      { runId: "client-run-browser" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(1);
    });

    const rows = await readJsonl(filePath);
    expect(rows[0]).toMatchObject({
      tool: "browser",
      status: "completed",
      result_state: "results_found",
      provider_used: "browser",
      extractor_used: "browser",
      source_url: "https://example.com/",
      domain: "example.com",
    });
  });

  it("classifies directory/community fetch candidates and extracts source quality fields", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-fetch", { contractorId: "ctr_fetch" });

    recorder?.record(
      {
        runId: "raw-fetch",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_500,
        data: {
          phase: "start",
          name: "web_fetch",
          toolCallId: "tc-fetch",
          args: { url: "https://www.manta.com/c/mx-example" },
        },
      },
      { runId: "client-run-fetch" },
    );
    recorder?.record(
      {
        runId: "raw-fetch",
        seq: 2,
        stream: "tool",
        ts: 1_710_000_000_501,
        data: {
          phase: "result",
          name: "web_fetch",
          toolCallId: "tc-fetch",
          result: {
            details: {
              status: 200,
              url: "https://www.manta.com/c/mx-example",
              extractor: "firecrawl",
              routing: {
                selectedProvider: "firecrawl",
                attempts: [
                  { provider: "local", result_state: "http_error" },
                  { provider: "firecrawl", result_state: "results_found" },
                ],
              },
            },
            content: [
              {
                type: "text",
                text: "Phone: 650-555-1212 Email: hello@example.com Contact: Jane Builder",
              },
            ],
          },
        },
      },
      { runId: "client-run-fetch" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(2);
    });

    const rows = await readJsonl(filePath);
    expect(rows[1]).toMatchObject({
      tool: "web_fetch",
      status: "completed",
      result_state: "results_found",
      candidate_type: "directory",
      source_kind: "directory",
      trust_tier: "low",
      provider_used: "firecrawl",
      extractor_used: "firecrawl",
      provider_chain_attempted: ["local", "firecrawl"],
      extractor_chain_attempted: ["local", "firecrawl"],
    });
    expect(rows[1]?.signals_found).toEqual(expect.arrayContaining(["phone", "email"]));
    expect(rows[1]?.usable_for_fields).toEqual(
      expect.arrayContaining(["email", "phone", "contact_name"]),
    );
  });

  it("treats successful official-site fetches with official website evidence as results_found", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-official", { contractorId: "ctr_official" });

    recorder?.record(
      {
        runId: "raw-official",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_600,
        data: {
          phase: "start",
          name: "web_fetch",
          toolCallId: "tc-official",
          args: { url: "https://www.boncorebuilders.com/contact" },
        },
      },
      { runId: "client-run-official" },
    );
    recorder?.record(
      {
        runId: "raw-official",
        seq: 2,
        stream: "tool",
        ts: 1_710_000_000_601,
        data: {
          phase: "result",
          name: "web_fetch",
          toolCallId: "tc-official",
          result: {
            details: {
              status: 200,
              url: "https://www.boncorebuilders.com/contact",
              extractor: "readability",
              routing: {
                selectedProvider: "local",
                attempts: [{ provider: "local", result_state: "results_found" }],
              },
            },
            content: [{ type: "text", text: "Call us at 650-200-6292" }],
          },
        },
      },
      { runId: "client-run-official" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(2);
    });

    const rows = await readJsonl(filePath);
    expect(rows[1]).toMatchObject({
      tool: "web_fetch",
      status: "completed",
      result_state: "results_found",
      candidate_type: "official_site",
      source_kind: "official_site",
      identity_match: "exact",
      usable_for_fields: expect.arrayContaining(["official_website", "phone"]),
      field_candidates: {
        official_website: ["https://boncorebuilders.com/"],
        phone: ["(650) 200 6292"],
      },
    });
  });

  it("classifies zoominfo, rocketreach, 800notes, and local yahoo as non-official", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-hosts", { contractorId: "ctr_hosts" });

    const urls = [
      "https://www.zoominfo.com/c/example",
      "https://rocketreach.co/example",
      "https://800notes.com/Phone.aspx/1-650-200-6292",
      "https://local.yahoo.com/info-123456",
    ];

    for (const [idx, url] of urls.entries()) {
      recorder?.record(
        {
          runId: "raw-hosts",
          seq: idx * 2 + 1,
          stream: "tool",
          ts: 1_710_000_000_700 + idx * 2,
          data: {
            phase: "start",
            name: "web_fetch",
            toolCallId: `tc-host-${idx}`,
            args: { url },
          },
        },
        { runId: "client-run-hosts" },
      );
      recorder?.record(
        {
          runId: "raw-hosts",
          seq: idx * 2 + 2,
          stream: "tool",
          ts: 1_710_000_000_701 + idx * 2,
          data: {
            phase: "result",
            name: "web_fetch",
            toolCallId: `tc-host-${idx}`,
            result: {
              details: {
                status: 200,
                url,
                extractor: "firecrawl",
                routing: {
                  selectedProvider: "firecrawl",
                  attempts: [{ provider: "firecrawl", result_state: "results_found" }],
                },
              },
              content: [{ type: "text", text: "Directory listing" }],
            },
          },
        },
        { runId: "client-run-hosts" },
      );
    }

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(8);
    });

    const rows = await readJsonl(filePath);
    const finalRows = rows.filter((row) => row.status === "completed");
    expect(finalRows.map((row) => row.candidate_type)).toEqual([
      "directory",
      "people_lookup",
      "people_lookup",
      "directory",
    ]);
    expect(finalRows.map((row) => row.source_kind)).toEqual([
      "directory",
      "community",
      "community",
      "directory",
    ]);
  });

  it("extracts search_candidates with canonical_domain and predicted classification", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-sc", { contractorId: "ctr_sc" });

    recorder?.record(
      {
        runId: "raw-sc",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_800,
        data: {
          phase: "result",
          name: "web_search",
          toolCallId: "tc-sc",
          result: {
            details: {
              query: "Example Co",
              count: 2,
              provider: "brave",
              results: [
                { url: "https://www.example.com/page", title: "Ex", snippet: "Hi" },
                { url: "https://manta.com/c/xyz", title: "Dir", snippet: "List" },
              ],
            },
          },
        },
      },
      { runId: "client-run-sc" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows).toHaveLength(1);
    });

    const rows = await readJsonl(filePath);
    const row = rows[0];
    expect(Array.isArray(row.search_candidates)).toBe(true);
    const sc = row.search_candidates as Array<Record<string, unknown>>;
    expect(sc[0]?.canonical_domain).toBe("example.com");
    expect(sc[0]?.predicted_source_kind).toBe("official_site");
    expect(sc[1]?.predicted_source_kind).toBe("directory");
  });

  it("sets fetch_reason_codes when fetch URL matches cached search candidates", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-tool-trace-"));
    const filePath = path.join(tempDir, "tool-trace.jsonl");
    const recorder = createToolTraceRecorder({
      cfg: { diagnostics: { enabled: true } },
      filePath,
    });

    registerAgentRunContext("client-run-fr", { contractorId: "ctr_fr" });

    recorder?.record(
      {
        runId: "raw-fr",
        seq: 1,
        stream: "tool",
        ts: 1_710_000_000_900,
        data: {
          phase: "result",
          name: "web_search",
          toolCallId: "tc-s",
          result: {
            details: {
              query: "BrandName",
              count: 1,
              provider: "brave",
              results: [{ url: "https://brandname.example.com", title: "Brand", snippet: "" }],
            },
          },
        },
      },
      { runId: "client-run-fr" },
    );
    recorder?.record(
      {
        runId: "raw-fr",
        seq: 2,
        stream: "tool",
        ts: 1_710_000_000_901,
        data: {
          phase: "result",
          name: "web_fetch",
          toolCallId: "tc-f",
          result: {
            details: {
              status: 200,
              url: "https://brandname.example.com/about",
              extractor: "local",
            },
            content: [{ type: "text", text: "About BrandName contact us" }],
          },
        },
      },
      { runId: "client-run-fr" },
    );

    await vi.waitFor(async () => {
      const rows = await readJsonl(filePath);
      expect(rows.length).toBeGreaterThanOrEqual(2);
    });

    const rows = await readJsonl(filePath);
    const fetchRow = rows.find((r) => r.tool === "web_fetch") as Record<string, unknown>;
    expect(Array.isArray(fetchRow.fetch_reason_codes)).toBe(true);
    expect((fetchRow.fetch_reason_codes as string[]).length).toBeGreaterThan(0);
  });
});

describe("canonicalizeDomain", () => {
  it("normalizes hosts for tracing", () => {
    expect(canonicalizeDomain("https://WWW.Example.COM/path/")).toBe("example.com");
    expect(canonicalizeDomain("")).toBe(null);
    expect(canonicalizeDomain("   ")).toBe(null);
  });
});
