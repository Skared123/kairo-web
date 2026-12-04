import type { BoardProvider } from "./api/types";

/** The job boards' own names, the same in every language. */
export const PROVIDER_NAMES: Record<BoardProvider, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  lever_eu: "Lever EU",
  ashby: "Ashby",
};

/** The API's limits on the filter (API decision 060). */
export const MAX_KEYWORDS = 30;
export const MAX_KEYWORD_LENGTH = 50;

/** How the API compares keywords: ignoring case and accents. */
export function keywordKey(keyword: string): string {
  return keyword
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** The words typed in a filter field, split by commas or new lines; each kept once, in its first spelling. */
export function parseKeywords(text: string): string[] {
  const words = text
    .split(/[,\n]/)
    .map((word) => word.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  return words.filter((word, index) => words.findIndex((other) => keywordKey(other) === keywordKey(word)) === index);
}

/** Whether a list of keywords fits the API's limits. */
export function keywordsFit(words: string[]): boolean {
  return words.length <= MAX_KEYWORDS && words.every((word) => word.length <= MAX_KEYWORD_LENGTH);
}

/** The errors adding a company can answer, each with its own message (docs/design/v0.8-radar.md). */
export const ADD_SOURCE_ERRORS = [
  "radar_url_unsupported",
  "radar_source_exists",
  "radar_source_limit",
  "radar_board_not_found",
  "radar_board_unreachable",
  "radar_board_invalid",
] as const;
export type AddSourceError = (typeof ADD_SOURCE_ERRORS)[number];

/** The API's error code, when it is one adding a company can answer. */
export function addSourceError(body: unknown): AddSourceError | null {
  const code = (body as { error?: unknown } | null)?.error;
  return ADD_SOURCE_ERRORS.find((known) => known === code) ?? null;
}
