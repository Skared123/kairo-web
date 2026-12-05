import { describe, expect, it } from "vitest";
import { endsAt, fromStartsAt, locationLink, offersMove, splitInterviews, toStartsAt } from "./interviews";

const at = (startsAt: string, durationMinutes: number | null = null, id = startsAt) => ({
  id,
  startsAt,
  durationMinutes,
});

describe("splitInterviews", () => {
  const now = new Date("2026-12-10T12:00:00Z").getTime();

  it("puts the upcoming ones first, the soonest first, and the past ones the latest first", () => {
    const { upcoming, past } = splitInterviews(
      [at("2026-12-20T09:00:00Z"), at("2026-12-01T09:00:00Z"), at("2026-12-11T09:00:00Z"), at("2026-12-09T09:00:00Z")],
      now,
    );
    expect(upcoming.map((interview) => interview.id)).toEqual(["2026-12-11T09:00:00Z", "2026-12-20T09:00:00Z"]);
    expect(past.map((interview) => interview.id)).toEqual(["2026-12-09T09:00:00Z", "2026-12-01T09:00:00Z"]);
  });

  it("keeps an interview upcoming until its duration is over", () => {
    const inProgress = at("2026-12-10T11:30:00Z", 45);
    const over = at("2026-12-10T11:00:00Z", 60);
    const startedWithoutDuration = at("2026-12-10T11:59:00Z");
    const { upcoming, past } = splitInterviews([inProgress, over, startedWithoutDuration], now);
    expect(upcoming).toEqual([inProgress]);
    expect(past).toEqual([startedWithoutDuration, over]);
  });
});

describe("endsAt", () => {
  it("adds the duration to the start", () => {
    expect(endsAt(at("2026-12-10T11:00:00Z", 90))).toBe(new Date("2026-12-10T12:30:00Z").getTime());
    expect(endsAt(at("2026-12-10T11:00:00Z"))).toBe(new Date("2026-12-10T11:00:00Z").getTime());
  });
});

describe("locationLink", () => {
  it("links http and https URLs only", () => {
    expect(locationLink("https://meet.example/abc")).toBe("https://meet.example/abc");
    expect(locationLink(" http://zoom.example/j/1 ")).toBe("http://zoom.example/j/1");
    expect(locationLink("Av. Reforma 222, CDMX")).toBeNull();
    expect(locationLink("javascript:alert(1)")).toBeNull();
    expect(locationLink("ftp://files.example")).toBeNull();
    expect(locationLink(null)).toBeNull();
  });
});

describe("toStartsAt and fromStartsAt", () => {
  it("reads the inputs in the browser's time zone and back", () => {
    const startsAt = toStartsAt("2026-12-10", "16:30");
    expect(startsAt).toBe(new Date(2026, 11, 10, 16, 30).toISOString());
    expect(fromStartsAt(startsAt)).toEqual({ day: "2026-12-10", time: "16:30" });
  });
});

describe("offersMove", () => {
  it("offers the move only before Interviewing (API decision 080)", () => {
    expect(["to_review", "to_apply", "applied"].every((status) => offersMove(status as never))).toBe(true);
    expect(
      ["interviewing", "offer", "accepted", "rejected", "discarded"].some((status) => offersMove(status as never)),
    ).toBe(false);
  });
});
