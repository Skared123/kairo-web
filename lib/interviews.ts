import type { Interview, InterviewFormat, InterviewKind, JobStatus } from "./api/types";

/** The rounds, in the order the form lists them (API decision 078). */
export const INTERVIEW_KINDS = [
  "screening",
  "technical",
  "behavioral",
  "team",
  "final",
  "other",
] as const satisfies InterviewKind[];

export const INTERVIEW_FORMATS = ["video", "phone", "in_person"] as const satisfies InterviewFormat[];

/** The durations the form offers, in minutes. */
export const DURATIONS = [30, 45, 60, 90] as const;

/** The stages scheduling an interview offers to move to Interviewing from (API decision 080). */
export const BEFORE_INTERVIEWING = ["to_review", "to_apply", "applied"] as const satisfies JobStatus[];

export function offersMove(status: JobStatus): boolean {
  return (BEFORE_INTERVIEWING as readonly JobStatus[]).includes(status);
}

/** When an interview is over: its start plus its duration, or its start when it has none. */
export function endsAt(interview: Pick<Interview, "startsAt" | "durationMinutes">): number {
  return new Date(interview.startsAt).getTime() + (interview.durationMinutes ?? 0) * 60_000;
}

/**
 * A job's interviews for its page: the upcoming ones, the soonest first, then the past ones, the latest first. One in
 * progress is still upcoming. `now` is the browser's, in milliseconds.
 */
export function splitInterviews<T extends Pick<Interview, "startsAt" | "durationMinutes">>(
  interviews: T[],
  now: number,
): { upcoming: T[]; past: T[] } {
  const start = (interview: T) => new Date(interview.startsAt).getTime();
  const upcoming = interviews.filter((interview) => endsAt(interview) > now).sort((a, b) => start(a) - start(b));
  const past = interviews.filter((interview) => endsAt(interview) <= now).sort((a, b) => start(b) - start(a));
  return { upcoming, past };
}

/** The location as a link, when it is an http or https URL; null for an address or anything else. */
export function locationLink(location: string | null): string | null {
  if (!location) {
    return null;
  }
  try {
    const url = new URL(location.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** The moment a day (YYYY-MM-DD) and a time (HH:MM) mean in the browser's time zone, as ISO 8601. */
export function toStartsAt(day: string, time: string): string {
  return new Date(`${day}T${time}`).toISOString();
}

/** A moment as the day and time inputs hold it, in the browser's time zone. */
export function fromStartsAt(startsAt: string): { day: string; time: string } {
  const date = new Date(startsAt);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}
