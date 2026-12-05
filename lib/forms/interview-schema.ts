import { z } from "zod";
import type { paths } from "@/lib/api/schema";
import type { Interview } from "@/lib/api/types";
import { DURATIONS, fromStartsAt, INTERVIEW_FORMATS, INTERVIEW_KINDS, toStartsAt } from "@/lib/interviews";
import type { ValidationMessages } from "./auth-schemas";

export type CreateInterviewPayload =
  paths["/jobs/{jobId}/interviews"]["post"]["requestBody"]["content"]["application/json"];

/**
 * The interview form (scheduling and editing), as the inputs hold it: "" for an empty field, the day and the time
 * apart, read in the browser's time zone. The same limits as the API's schema (kairo-api
 * src/interviews/interviews.schemas.ts); the API still decides (decision 024).
 */
export function interviewFormSchema(m: ValidationMessages) {
  return z.object({
    day: z.iso.date(m.required),
    time: z.string().regex(/^\d{2}:\d{2}$/, m.required),
    duration: z.union([z.literal(""), z.enum(DURATIONS.map(String) as [string, ...string[]])]),
    kind: z.enum(INTERVIEW_KINDS),
    format: z.enum(INTERVIEW_FORMATS),
    location: z.string().trim().max(500, m.tooLong(500)),
    notes: z.string().trim().max(4_000, m.tooLong(4_000)),
    debrief: z.string().trim().max(4_000, m.tooLong(4_000)),
    contactIds: z.array(z.uuid()),
    moveToInterviewing: z.boolean(),
  });
}
export type InterviewFormValues = z.infer<ReturnType<typeof interviewFormSchema>>;

/** A new interview: a video technical round, with the move to Interviewing offered (API decision 080). */
export function emptyInterviewForm(moveToInterviewing: boolean): InterviewFormValues {
  return {
    day: "",
    time: "",
    duration: "",
    kind: "technical",
    format: "video",
    location: "",
    notes: "",
    debrief: "",
    contactIds: [],
    moveToInterviewing,
  };
}

/** A saved interview, as the edit form holds it. */
export function fromInterview(interview: Interview): InterviewFormValues {
  return {
    ...fromStartsAt(interview.startsAt),
    duration: interview.durationMinutes ? String(interview.durationMinutes) : "",
    kind: interview.kind,
    format: interview.format,
    location: interview.location ?? "",
    notes: interview.notes ?? "",
    debrief: interview.debrief ?? "",
    contactIds: interview.contacts.map((contact) => contact.id),
    moveToInterviewing: false,
  };
}

type InterviewFields = Omit<CreateInterviewPayload, "moveToInterviewing">;

/** The fields both routes take: every empty field becomes null, so an edit can clear it. */
export function toInterviewPayload(values: InterviewFormValues): InterviewFields {
  const orNull = (value: string) => (value.trim() === "" ? null : value.trim());
  return {
    startsAt: toStartsAt(values.day, values.time),
    durationMinutes: values.duration ? Number(values.duration) : null,
    kind: values.kind,
    format: values.format,
    location: orNull(values.location),
    notes: orNull(values.notes),
    debrief: orNull(values.debrief),
    contactIds: values.contactIds,
  };
}

/** Scheduling also sends the move, only when the form offered it (API decision 080). */
export function toCreateInterviewPayload(values: InterviewFormValues, offeredMove: boolean): CreateInterviewPayload {
  const fields = toInterviewPayload(values);
  return offeredMove ? { ...fields, moveToInterviewing: values.moveToInterviewing } : fields;
}
