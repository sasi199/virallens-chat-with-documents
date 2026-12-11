"use client";

import { useEffect } from "react";

const INTERVAL_MS = 2500;

/** Calls `refresh` repeatedly while `active`. */
export function usePolling(active: boolean, refresh: () => void) {
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(refresh, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active, refresh]);
}
