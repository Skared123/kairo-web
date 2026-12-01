import { describe, expect, it } from "vitest";
import { unseenResets } from "./account-activity";
import type { AccountEvent } from "./api/types";

const event = (id: string, type: AccountEvent["type"], seenAt: string | null = null): AccountEvent => ({
  id,
  type,
  occurredAt: "2026-12-01T18:00:00.000Z",
  seenAt,
});

describe("unseenResets", () => {
  it("keeps only the resets not seen yet, in order", () => {
    const events = [
      event("1", "password_changed"),
      event("2", "password_reset"),
      event("3", "password_reset", "2026-12-01T19:00:00.000Z"),
      event("4", "password_reset"),
    ];
    expect(unseenResets(events).map(({ id }) => id)).toEqual(["2", "4"]);
  });

  it("is empty without activity", () => {
    expect(unseenResets([])).toEqual([]);
  });
});
