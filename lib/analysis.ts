import type { AnalysisRequirement } from "./api/types";

/** What stops an analysis before it runs, checked in the API's order (docs/design/v0.6-ai-analysis.md). */
export type AnalysisBlocker = "not_configured" | "cv_missing" | "description_missing";

export function analysisBlocker({
  configured,
  hasCv,
  hasDescription,
}: {
  configured: boolean;
  hasCv: boolean;
  hasDescription: boolean;
}): AnalysisBlocker | null {
  if (!configured) {
    return "not_configured";
  }
  if (!hasCv) {
    return "cv_missing";
  }
  return hasDescription ? null : "description_missing";
}

/** Why an AI run (an analysis, a tailored CV or a cover letter) failed, as the messages name it. */
export type AiFailure = AnalysisBlocker | "refused" | "invalid" | "failed" | "jobGone" | "unexpected";

/** The API's answer to a failed AI run, as a message (docs/design/v0.6-ai-analysis.md, v0.7, v0.10). */
export function aiFailure(status: number, error: string | undefined): AiFailure {
  switch (error) {
    case "ai_not_configured":
      return "not_configured";
    case "cv_missing":
    case "description_missing":
      return error;
    case "analysis_refused":
    case "tailoring_refused":
    case "cover_letter_refused":
      return "refused";
    case "analysis_invalid":
    case "tailoring_invalid":
    case "cover_letter_invalid":
      return "invalid";
    case "analysis_failed":
    case "tailoring_failed":
    case "cover_letter_failed":
      return "failed";
  }
  return status === 404 ? "jobGone" : "unexpected";
}

/** Required ones first, each group in the model's order. */
export function sortRequirements(requirements: AnalysisRequirement[]): AnalysisRequirement[] {
  return [...requirements].sort(
    (a, b) => Number(a.importance === "nice_to_have") - Number(b.importance === "nice_to_have"),
  );
}
