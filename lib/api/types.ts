import type { paths } from "./schema";

/** The signed-in user, as `GET /auth/me` returns it. */
export type CurrentUser = paths["/auth/me"]["get"]["responses"][200]["content"]["application/json"];

/** An account as the admin sees it, as `GET /admin/users` returns it. */
export type Account = paths["/admin/users"]["get"]["responses"][200]["content"]["application/json"][number];

/** A password reset by the admin or a change by the user, as `GET /account/activity` returns it (API decision 055). */
export type AccountEvent = paths["/account/activity"]["get"]["responses"][200]["content"]["application/json"][number];

/** A job as `GET /jobs` returns it, with how it compares with the user's criteria. */
export type Job = paths["/jobs"]["get"]["responses"][200]["content"]["application/json"][number];
export type JobStatus = Job["status"];
export type JobSort = NonNullable<NonNullable<paths["/jobs"]["get"]["parameters"]["query"]>["sort"]>;

/** One move between stages, as `GET /jobs/{id}/history` returns it (API decision 028). */
export type StageChange = paths["/jobs/{id}/history"]["get"]["responses"][200]["content"]["application/json"][number];

/** Every stage, in the order a job usually moves through them (API decision 028). */
export const JOB_STATUSES = [
  "to_review",
  "to_apply",
  "applied",
  "interviewing",
  "offer",
  "accepted",
  "rejected",
  "discarded",
] as const satisfies readonly JobStatus[];

/** A task as the API returns it, with its job's company and title when it has one (API decision 033). */
export type Task = paths["/tasks"]["get"]["responses"][200]["content"]["application/json"][number];

/** An interview of a job (API decision 078). */
export type Interview =
  paths["/jobs/{jobId}/interviews"]["get"]["responses"][200]["content"]["application/json"][number];
export type InterviewKind = Interview["kind"];
export type InterviewFormat = Interview["format"];

/** Everything Today shows, as `GET /today` returns it: not filtered by day (API decision 035). */
export type Today = paths["/today"]["get"]["responses"][200]["content"]["application/json"];
export type FollowUp = Today["followUps"][number];
export type ContactFollowUp = Today["contactFollowUps"][number];
/** An upcoming interview, with its job and contacts (API decision 079). */
export type TodayInterview = Today["interviews"][number];

/** A contact as the API returns it, with its jobs and the day of its latest conversation (API decisions 036 to 038). */
export type Contact = paths["/contacts"]["get"]["responses"][200]["content"]["application/json"][number];
export type ContactKind = NonNullable<Contact["kind"]>;

/** How a contact relates to the search, in the order the form lists them. */
export const CONTACT_KINDS = [
  "recruiter",
  "hiring_manager",
  "interviewer",
  "referral",
  "employee",
  "other",
] as const satisfies readonly ContactKind[];

/** One conversation with a contact, as `GET /contacts/{contactId}/interactions` returns it (API decision 038). */
export type Interaction =
  paths["/contacts/{contactId}/interactions"]["get"]["responses"][200]["content"]["application/json"][number];
export type InteractionChannel = Interaction["channel"];

export const INTERACTION_CHANNELS = [
  "email",
  "linkedin",
  "call",
  "meeting",
  "other",
] as const satisfies readonly InteractionChannel[];

/** A learning item as the API returns it, with its skills (API decisions 040 to 042). */
export type LearningItem = paths["/learning"]["get"]["responses"][200]["content"]["application/json"][number];
export type LearningKind = LearningItem["kind"];
export type LearningStatus = LearningItem["status"];

/** In the order the form and the tabs list them. */
export const LEARNING_KINDS = [
  "course",
  "video",
  "article",
  "book",
  "project",
  "other",
] as const satisfies readonly LearningKind[];
export const LEARNING_STATUSES = [
  "in_progress",
  "to_start",
  "done",
  "dropped",
] as const satisfies readonly LearningStatus[];

/** One of the user's skills, with how many items train it (API decision 040). */
export type Skill = paths["/skills"]["get"]["responses"][200]["content"]["application/json"][number];

/** The study item Today shows, or null (API decision 042). */
export type Focus = Today["focus"];

/** The user's CV as text, as `GET /cv` returns it (API decision 045). `updatedAt` is null before the first save. */
export type Cv = paths["/cv"]["get"]["responses"][200]["content"]["application/json"];

/** A job's latest analysis, as `GET /jobs/{jobId}/analysis` returns it (API decisions 046 and 047). */
export type Analysis = paths["/jobs/{jobId}/analysis"]["get"]["responses"][200]["content"]["application/json"];
export type AnalysisRequirement = Analysis["requirements"][number];

/** A job's tailored CV, as `GET /jobs/{jobId}/tailored-cv` returns it (API decisions 051 to 054). */
export type TailoredCv = paths["/jobs/{jobId}/tailored-cv"]["get"]["responses"][200]["content"]["application/json"];
export type TailoredCvContent = TailoredCv["content"];

/** A job's cover letter, as `GET /jobs/{jobId}/cover-letter` returns it (API decisions 067 to 070). */
export type CoverLetter = paths["/jobs/{jobId}/cover-letter"]["get"]["responses"][200]["content"]["application/json"];
export type CoverLetterContent = CoverLetter["content"];

/** A company the Radar watches, as `GET /radar/sources` returns it (API decision 058). */
export type RadarSource = paths["/radar/sources"]["get"]["responses"][200]["content"]["application/json"][number];
export type BoardProvider = RadarSource["provider"];
export type BoardError = NonNullable<RadarSource["lastError"]>;

/** The Radar's filter and its last check, as `GET /radar/settings` returns it (API decisions 060, 061). */
export type RadarSettings = paths["/radar/settings"]["get"]["responses"][200]["content"]["application/json"];

/** A posting in the Radar's inbox, as `GET /radar/postings` returns it (API decision 059). */
export type RadarPosting = paths["/radar/postings"]["get"]["responses"][200]["content"]["application/json"][number];

/** What a check did, as `POST /radar/check` answers it. */
export type RadarCheckSummary = paths["/radar/check"]["post"]["responses"][200]["content"]["application/json"];

/** The user's metrics for a period, as `GET /metrics` returns them (API decisions 063 to 065). */
export type Metrics = paths["/metrics"]["get"]["responses"][200]["content"]["application/json"];
