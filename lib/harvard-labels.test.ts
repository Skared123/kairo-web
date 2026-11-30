import { describe, expect, it } from "vitest";
import { dateRange, displayUrl } from "./harvard-labels";

describe("dateRange", () => {
  it("writes a current role up to the present, and a past one with both ends", () => {
    expect(dateRange("2022", null, "Present", true)).toBe("2022 – Present");
    expect(dateRange("Jan 2020", "Mar 2022", "Present", true)).toBe("Jan 2020 – Mar 2022");
  });

  it("leaves out what the CV does not say", () => {
    expect(dateRange("2015", null, "Present", false)).toBe("2015");
    expect(dateRange(null, "2019", "Present", false)).toBe("2019");
    expect(dateRange(null, null, "Present", false)).toBe("");
  });
});

describe("displayUrl", () => {
  it("drops the protocol and a trailing slash", () => {
    expect(displayUrl("https://github.com/example/")).toBe("github.com/example");
    expect(displayUrl("http://example.com/portfolio")).toBe("example.com/portfolio");
  });
});
