import { describe, expect, it } from "vitest";
import {
  classifyWebFetchPayloadForRouting,
  classifyWebSearchProviderResult,
  normalizeContinueOnList,
  shouldContinueRouting,
} from "./result-state.js";

describe("web-tools/result-state", () => {
  it("classifies search results_found from count", () => {
    expect(
      classifyWebSearchProviderResult({
        result: { count: 2, results: [] },
        threw: false,
      }),
    ).toBe("results_found");
  });

  it("classifies search no_results when empty", () => {
    expect(
      classifyWebSearchProviderResult({
        result: { count: 0, results: [] },
        threw: false,
      }),
    ).toBe("no_results");
  });

  it("classifies search http_error from thrown message", () => {
    expect(
      classifyWebSearchProviderResult({
        threw: true,
        errorMessage: "Request failed with 403",
      }),
    ).toBe("http_error");
  });

  it("normalizes continueOn with fallback", () => {
    expect(normalizeContinueOnList(undefined, ["no_results"])).toEqual(["no_results"]);
    expect(normalizeContinueOnList(["bad", "http_error"], ["no_results"])).toEqual(["http_error"]);
  });

  it("shouldContinueRouting respects list", () => {
    expect(shouldContinueRouting("no_results", ["no_results", "http_error"])).toBe(true);
    expect(shouldContinueRouting("results_found", ["no_results"])).toBe(false);
  });

  it("classifies fetch payload", () => {
    expect(
      classifyWebFetchPayloadForRouting({
        url: "https://x.test",
        status: 200,
        text: "hello",
      }),
    ).toBe("results_found");
    expect(
      classifyWebFetchPayloadForRouting({
        url: "https://x.test",
        status: 200,
        text: "   ",
      }),
    ).toBe("no_results");
    expect(
      classifyWebFetchPayloadForRouting({
        url: "https://x.test",
        status: 500,
        text: "",
      }),
    ).toBe("http_error");
  });
});
