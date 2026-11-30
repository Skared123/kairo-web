import "server-only";
import { connection } from "next/server";
import { serverApi } from "./server";
import type { Cv } from "./types";

/** The signed-in user's CV, empty before the first save. Request-time data: call it behind <Suspense>. */
export async function getCv(): Promise<Cv> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/cv");
  if (!data) {
    throw new Error(`GET /cv answered ${response.status}`);
  }
  return data;
}
