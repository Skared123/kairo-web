import "server-only";
import { connection } from "next/server";
import { serverApi } from "./server";
import type { Interview } from "./types";

/** A job's interviews with their contacts, the soonest first. Request-time data: call it behind <Suspense>. */
export async function listInterviews(jobId: string): Promise<Interview[]> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/jobs/{jobId}/interviews", { params: { path: { jobId } } });
  if (!data) {
    throw new Error(`GET /jobs/${jobId}/interviews answered ${response.status}`);
  }
  return data;
}
