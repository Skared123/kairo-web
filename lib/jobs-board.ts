import type { Job, JobStatus } from "./api/types";

/** The stages shown as columns of the board, in the order a job moves through them (API decision 075). */
export const OPEN_STAGES = ["to_review", "to_apply", "applied", "interviewing", "offer"] as const satisfies JobStatus[];

/** The stages where a job is over: folded columns at the end of the board. */
export const CLOSED_STAGES = ["accepted", "rejected", "discarded"] as const satisfies JobStatus[];

export interface BoardColumn {
  status: JobStatus;
  /** Folded until opened. */
  closed: boolean;
  /** In the order the API listed them, the list's order (API decision 076). */
  jobs: Job[];
}

/** Every stage as a column, the open ones first, each with its jobs. A column without jobs is still a column. */
export function boardColumns(jobs: Job[]): BoardColumn[] {
  const column = (status: JobStatus, closed: boolean) => ({
    status,
    closed,
    jobs: jobs.filter((job) => job.status === status),
  });
  return [
    ...OPEN_STAGES.map((status) => column(status, false)),
    ...CLOSED_STAGES.map((status) => column(status, true)),
  ];
}

/** A job moved to another stage, the rest as they were: what the board shows while the API saves it. */
export function moveJob(jobs: Job[], { id, status }: { id: string; status: JobStatus }): Job[] {
  return jobs.map((job) => (job.id === id ? { ...job, status } : job));
}
