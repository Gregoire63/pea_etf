"use client";

import { useEffect, useState } from "react";
import type { BoursobankData } from "@/lib/boursobank";

export interface BoursoQuote {
  price: number;
  /** Achat sans courtage chez BoursoBank */
  free: boolean;
}

/** Cours et frais par symbole. null : fiche indisponible. Absent : en cours de chargement. */
export type BoursoQuotes = Record<string, BoursoQuote | null>;

/** `tickers` : liste constante de symboles Euronext Paris. */
export function useBoursoQuotes(tickers: readonly string[]): BoursoQuotes {
  const [quotes, setQuotes] = useState<BoursoQuotes>({});

  useEffect(() => {
    const controller = new AbortController();
    for (const ticker of tickers) {
      fetch(`/api/bourso/${ticker}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: BoursobankData | null) =>
          data?.quote?.price ? { price: data.quote.price, free: data.boursomarkets === true } : null,
        )
        .catch(() => null)
        .then((quote) => {
          if (!controller.signal.aborted) setQuotes((q) => ({ ...q, [ticker]: quote }));
        });
    }
    return () => controller.abort();
  }, [tickers]);

  return quotes;
}
