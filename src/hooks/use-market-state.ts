"use client";

import { useEffect, useState } from "react";
import { getMarketState, type MarketState } from "@/lib/market-state";
import type { PricePoint } from "@/types/etf";

/** ETF MSCI World dont l'historique sert de baromètre */
const WORLD_ISIN = "IE0002XZSHO1";

/** État du marché mondial. null pendant le chargement ou si les cours manquent. */
export function useMarketState(): MarketState | null {
  const [state, setState] = useState<MarketState | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/history/${WORLD_ISIN}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { prices: PricePoint[] } | null) => {
        if (body) setState(getMarketState(body.prices));
      })
      .catch(() => {
        // Sans cours, le conseil d'achat reste affiché sans le mode du marché
      });
    return () => controller.abort();
  }, []);

  return state;
}
