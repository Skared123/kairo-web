"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** The current minute, so the snapshot stays the same within it. */
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

/**
 * Now in the browser, in milliseconds to the minute; null on the server, which must not read the time (Cache
 * Components). A component that needs it renders nothing until it is known.
 */
export function useBrowserNow(): number | null {
  return useSyncExternalStore(subscribe, minute, () => null);
}
