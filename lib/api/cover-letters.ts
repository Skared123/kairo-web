import "server-only";
import { connection } from "next/server";
import { serverApi } from "./server";
import type { CoverLetter } from "./types";

/** The job's cover letter, or null before the first one. Call it after getJob() found the job. */
export async function getCoverLetter(jobId: string): Promise<CoverLetter | null> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/jobs/{jobId}/cover-letter", { params: { path: { jobId } } });
  if (response.status === 404) {
    return null;
  }
  if (!data) {
    throw new Error(`GET /jobs/${jobId}/cover-letter answered ${response.status}`);
  }
  return data;
}
