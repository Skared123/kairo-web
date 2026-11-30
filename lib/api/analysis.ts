import "server-only";
import { connection } from "next/server";
import { serverApi } from "./server";
import type { Analysis } from "./types";

/** The job's latest analysis, or null before the first one. Call it after getJob() found the job. */
export async function getAnalysis(jobId: string): Promise<Analysis | null> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/jobs/{jobId}/analysis", { params: { path: { jobId } } });
  if (response.status === 404) {
    return null;
  }
  if (!data) {
    throw new Error(`GET /jobs/${jobId}/analysis answered ${response.status}`);
  }
  return data;
}

/** Whether the API has a key for Claude (API decision 049). */
export async function getAiStatus(): Promise<{ configured: boolean }> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/ai/status");
  if (!data) {
    throw new Error(`GET /ai/status answered ${response.status}`);
  }
  return data;
}
