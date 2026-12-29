"use client";

import { useEffect, useState } from "react";
import { useRefresh } from "@/hooks/use-refresh";
import type { LiveQuote, LiveQuotes } from "@/lib/live-quotes";

const EVERY_MS = 60 * 1000;

/**
 * Cours en direct, relus chaque minute pendant la séance. Seuls les symboles sont envoyés.
 * `tickers` : symbole Euronext par ISIN, dans un objet stable (useMemo).
 */
export function useLiveQuotes(tickers: Record<string, string>): {
  quotes: LiveQuotes;
  /** La dernière lecture a échoué : les cours affichés datent de la précédente */
  failed: boolean;
} {
  const [quotes, setQuotes] = useState<LiveQuotes>({});
  const [failed, setFailed] = useState(false);
  const tick = useRefresh(EVERY_MS);

  useEffect(() => {
    const isins = Object.keys(tickers);
    if (isins.length === 0) return;
    const controller = new AbortController();
    const symbols = [...new Set(Object.values(tickers))].sort().join(",");

    fetch(`/api/live?tickers=${symbols}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((found: Record<string, LiveQuote | null>) => {
        setFailed(!isins.some((isin) => found[tickers[isin]]));
        setQuotes((previous) =>
          Object.fromEntries(
            isins.map((isin) => [isin, found[tickers[isin]] ?? previous[isin] ?? null]),
          ),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [tickers, tick]);

  return { quotes, failed };
}
