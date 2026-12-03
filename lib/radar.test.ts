import { describe, expect, it } from "vitest";
import { addSourceError, keywordsFit, parseKeywords } from "./radar";

describe("parseKeywords", () => {
  it("splits by commas and new lines, and squeezes spaces", () => {
    expect(parseKeywords(" engineer, developer\nfull   stack ,, ")).toEqual(["engineer", "developer", "full stack"]);
  });

  it("keeps each word once, ignoring case and accents, in its first spelling", () => {
    expect(parseKeywords("Ingeniería, ingenieria, ENGINEER, engineer")).toEqual(["Ingeniería", "ENGINEER"]);
  });

  it("reads an empty field as no words", () => {
    expect(parseKeywords("  ,\n ")).toEqual([]);
  });
});

describe("keywordsFit", () => {
  it("allows up to 30 words of up to 50 characters", () => {
    expect(keywordsFit(Array.from({ length: 30 }, (_, i) => `word${i}`))).toBe(true);
    expect(keywordsFit(Array.from({ length: 31 }, (_, i) => `word${i}`))).toBe(false);
    expect(keywordsFit(["x".repeat(50)])).toBe(true);
    expect(keywordsFit(["x".repeat(51)])).toBe(false);
  });
});

describe("addSourceError", () => {
  it("knows the errors adding a company answers, and nothing else", () => {
    expect(addSourceError({ error: "radar_board_not_found" })).toBe("radar_board_not_found");
    expect(addSourceError({ error: "something_else" })).toBeNull();
    expect(addSourceError(null)).toBeNull();
  });
});
