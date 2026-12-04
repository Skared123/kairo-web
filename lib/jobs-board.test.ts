import { describe, expect, it } from "vitest";
import { JOB_STATUSES, type Job } from "./api/types";
import { boardColumns, CLOSED_STAGES, moveJob, OPEN_STAGES } from "./jobs-board";

const job = (id: string, status: Job["status"]) => ({ id, status }) as Job;

describe("boardColumns", () => {
  it("has a column for every stage, the open ones first and the closed ones folded", () => {
    const columns = boardColumns([]);
    expect(columns.map((column) => column.status)).toEqual([...OPEN_STAGES, ...CLOSED_STAGES]);
    expect([...columns.map((column) => column.status)].sort()).toEqual([...JOB_STATUSES].sort());
    expect(columns.filter((column) => column.closed).map((column) => column.status)).toEqual([
      "accepted",
      "rejected",
      "discarded",
    ]);
    expect(columns.every((column) => column.jobs.length === 0)).toBe(true);
  });

  it("puts each job in its stage's column, in the order the API listed them", () => {
    const jobs = [job("a", "applied"), job("b", "to_review"), job("c", "applied"), job("d", "rejected")];
    const byStage = Object.fromEntries(
      boardColumns(jobs).map((column) => [column.status, column.jobs.map((j) => j.id)]),
    );
    expect(byStage).toMatchObject({ applied: ["a", "c"], to_review: ["b"], rejected: ["d"], offer: [] });
  });
});

describe("moveJob", () => {
  it("changes the stage of that job alone, keeping every job in its place", () => {
    const jobs = [job("a", "applied"), job("b", "to_review"), job("c", "applied")];
    const moved = moveJob(jobs, { id: "b", status: "interviewing" });
    expect(moved.map((j) => [j.id, j.status])).toEqual([
      ["a", "applied"],
      ["b", "interviewing"],
      ["c", "applied"],
    ]);
    expect(jobs[1].status).toBe("to_review");
  });
});
