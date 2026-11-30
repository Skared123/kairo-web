import { describe, expect, it } from "vitest";
import { analysisBlocker, analysisFailure, sortRequirements } from "./analysis";
import type { AnalysisRequirement } from "./api/types";

describe("analysisBlocker", () => {
  it("names the first thing missing, in the API's order", () => {
    expect(analysisBlocker({ configured: false, hasCv: false, hasDescription: false })).toBe("not_configured");
    expect(analysisBlocker({ configured: true, hasCv: false, hasDescription: false })).toBe("cv_missing");
    expect(analysisBlocker({ configured: true, hasCv: true, hasDescription: false })).toBe("description_missing");
    expect(analysisBlocker({ configured: true, hasCv: true, hasDescription: true })).toBeNull();
  });
});

describe("analysisFailure", () => {
  it("turns the API's errors into messages", () => {
    expect(analysisFailure(503, "ai_not_configured")).toBe("not_configured");
    expect(analysisFailure(400, "cv_missing")).toBe("cv_missing");
    expect(analysisFailure(400, "description_missing")).toBe("description_missing");
    expect(analysisFailure(502, "analysis_refused")).toBe("refused");
    expect(analysisFailure(502, "analysis_invalid")).toBe("invalid");
    expect(analysisFailure(502, "analysis_failed")).toBe("failed");
  });

  it("tells a job deleted meanwhile from anything else", () => {
    expect(analysisFailure(404, undefined)).toBe("jobGone");
    expect(analysisFailure(500, undefined)).toBe("unexpected");
    expect(analysisFailure(504, "something_new")).toBe("unexpected");
  });
});

describe("sortRequirements", () => {
  const requirement = (text: string, importance: AnalysisRequirement["importance"]): AnalysisRequirement => ({
    text,
    importance,
    match: "met",
    evidence: null,
    skill: null,
  });

  it("puts required ones first, keeping the model's order in each group", () => {
    const sorted = sortRequirements([
      requirement("GraphQL", "nice_to_have"),
      requirement("TypeScript", "required"),
      requirement("AWS", "nice_to_have"),
      requirement("Kubernetes", "required"),
    ]);
    expect(sorted.map(({ text }) => text)).toEqual(["TypeScript", "Kubernetes", "GraphQL", "AWS"]);
  });
});
