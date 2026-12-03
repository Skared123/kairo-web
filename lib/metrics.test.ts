import { describe, expect, it } from "vitest";
import { barHeight, periodFrom, showsWeekLabel } from "./metrics";

describe("periodFrom", () => {
  it("reads 4, 12 or 26 weeks, and falls back to 12", () => {
    expect(periodFrom("4")).toBe(4);
    expect(periodFrom("26")).toBe(26);
    expect(periodFrom("5")).toBe(12);
    expect(periodFrom("")).toBe(12);
    expect(periodFrom(null)).toBe(12);
  });
});

describe("showsWeekLabel", () => {
  it("labels every week up to 12, and beyond every fourth counted back from the current one", () => {
    expect(Array.from({ length: 12 }, (_, i) => showsWeekLabel(i, 12)).every(Boolean)).toBe(true);
    const labeled = Array.from({ length: 26 }, (_, i) => i).filter((i) => showsWeekLabel(i, 26));
    expect(labeled).toEqual([1, 5, 9, 13, 17, 21, 25]);
  });
});

describe("barHeight", () => {
  it("is a share of the tallest week, and zero in an empty period", () => {
    expect(barHeight(2, 4)).toBe(0.5);
    expect(barHeight(4, 4)).toBe(1);
    expect(barHeight(0, 0)).toBe(0);
  });
});
