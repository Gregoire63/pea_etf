"use client";

import { useEffect, useState } from "react";
import { isMarketOpen } from "@/lib/market-hours";

/** Le cours de clôture tombe quelques minutes après 17 h 30 */
const AFTER_CLOSE_MS = 15 * 60 * 1000;

/**
 * Compteur qui avance toutes les `everyMs` pendant la séance, app affichée à l'écran.
 * Au retour dans l'app, il avance aussitôt si le délai est passé, une dernière fois si la
 * Bourse a fermé entre-temps.
 */
export function useRefresh(everyMs: number): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      const now = Date.now();
      if (document.visibilityState !== "visible" || now - last < everyMs) return;
      if (!isMarketOpen(new Date(now)) && !isMarketOpen(new Date(last - AFTER_CLOSE_MS))) return;
      last = now;
      setTick((n) => n + 1);
    };
    const timer = setInterval(refresh, everyMs / 4);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [everyMs]);

  return tick;
}
