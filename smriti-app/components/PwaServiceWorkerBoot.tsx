"use client";

import { useEffect } from "react";
import { ensureServiceWorkerReady } from "@/lib/notifications/client";

/** Globally registers /sw.js on every route so push & native phone alerts work anywhere. */
export function PwaServiceWorkerBoot() {
  useEffect(() => {
    void ensureServiceWorkerReady();
  }, []);
  return null;
}
