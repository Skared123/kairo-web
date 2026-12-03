import { describe, expect, it } from "vitest";
import { barHeight, formatRate, periodFrom, showsWeekLabel } from "./metrics";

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

  it("labels fewer weeks on a narrow screen, the current one always", () => {
    const narrow = (weeks: number) =>
      Array.from({ length: weeks }, (_, i) => i).filter((i) => showsWeekLabel(i, weeks, true));
    expect(narrow(4)).toEqual([0, 1, 2, 3]);
    expect(narrow(12)).toEqual([1, 3, 5, 7, 9, 11]);
    expect(narrow(26)).toEqual([1, 5, 9, 13, 17, 21, 25]);
  });
});

describe("barHeight", () => {
  it("is a share of the tallest week, and zero in an empty period", () => {
    expect(barHeight(2, 4)).toBe(0.5);
    expect(barHeight(4, 4)).toBe(1);
    expect(barHeight(0, 0)).toBe(0);
  });
});

describe("formatRate", () => {
  it("is a whole percent in the locale, and a dash without applications", () => {
    expect(formatRate(2 / 3, "en")).toBe("67%");
    expect(formatRate(0, "en")).toBe("0%");
    expect(formatRate(1, "es")).toMatch(/^100\s?%$/);
    expect(formatRate(null, "es")).toBe("—");
  });
});
