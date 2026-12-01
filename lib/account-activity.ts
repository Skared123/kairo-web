import type { AccountEvent } from "./api/types";

/** The resets by the admin whose notice the user has not dismissed yet, newest first (API decision 055). */
export function unseenResets(events: AccountEvent[]): AccountEvent[] {
  return events.filter((event) => event.type === "password_reset" && event.seenAt === null);
}
