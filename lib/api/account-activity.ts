import "server-only";
import { connection } from "next/server";
import { serverApi } from "./server";
import type { AccountEvent } from "./types";

/** The signed-in user's password resets and changes, newest first. Request-time data: call it behind <Suspense>. */
export async function getAccountActivity(): Promise<AccountEvent[]> {
  await connection();
  const api = await serverApi();
  const { data, response } = await api.GET("/account/activity");
  if (!data) {
    throw new Error(`GET /account/activity answered ${response.status}`);
  }
  return data;
}
