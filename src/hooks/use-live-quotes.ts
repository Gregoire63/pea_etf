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
  /** Un cours n'a pas pu être relu : l'app garde sa valeur précédente */
  failed: boolean;
} {
  const [live, setLive] = useState<{ quotes: LiveQuotes; failed: boolean }>({ quotes: {}, failed: false });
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
        const read = (isin: string) => found[tickers[isin]] ?? null;
        setLive(({ quotes }) => ({
          quotes: Object.fromEntries(isins.map((isin) => [isin, read(isin) ?? quotes[isin] ?? null])),
          failed: !isins.some(read) || isins.some((isin) => quotes[isin] && !read(isin)),
        }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setLive(({ quotes }) => ({ quotes, failed: true }));
      });
    return () => controller.abort();
  }, [tickers, tick]);

  return live;
}
