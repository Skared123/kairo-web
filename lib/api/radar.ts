import "server-only";
import { connection } from "next/server";
import { serverApi } from "./server";
import type { RadarPosting, RadarSettings, RadarSource } from "./types";

/** The companies the user's Radar watches. Request-time data: call it behind <Suspense>. */
export async function getRadarSources(): Promise<RadarSource[]> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/radar/sources");
  if (!data) {
    throw new Error(`GET /radar/sources answered ${response.status}`);
  }
  return data;
}

/** The user's Radar filter and when it last checked. Request-time data: call it behind <Suspense>. */
export async function getRadarSettings(): Promise<RadarSettings> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/radar/settings");
  if (!data) {
    throw new Error(`GET /radar/settings answered ${response.status}`);
  }
  return data;
}

/** The new postings in the user's Radar inbox, newest first. Request-time data: call it behind <Suspense>. */
export async function getRadarInbox(): Promise<RadarPosting[]> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/radar/postings", { params: { query: { status: "new" } } });
  if (!data) {
    throw new Error(`GET /radar/postings answered ${response.status}`);
  }
  return data;
}
