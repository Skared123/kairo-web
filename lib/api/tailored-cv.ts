import "server-only";
import { connection } from "next/server";
import { serverApi } from "./server";
import type { TailoredCv } from "./types";

/** The job's tailored CV, or null before the first one. Call it after getJob() found the job. */
export async function getTailoredCv(jobId: string): Promise<TailoredCv | null> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/jobs/{jobId}/tailored-cv", { params: { path: { jobId } } });
  if (response.status === 404) {
    return null;
  }
  if (!data) {
    throw new Error(`GET /jobs/${jobId}/tailored-cv answered ${response.status}`);
  }
  return data;
}
