"use client";

import { useCallback, useEffect, useState } from "react";
import { historyMatches, type PeaSnapshot } from "@/lib/pea-holdings";
import type { PricePoint } from "@/types/etf";

/** Cours par ISIN. null : cours introuvables ou d'un autre titre. Absent : en cours de chargement. */
export type Histories = Record<string, PricePoint[] | null>;

/** Charge les cours des titres détenus. Seuls les codes ISIN sont envoyés au serveur. */
export function useHistories(snapshot: PeaSnapshot) {
  /** Symbole à Paris par ISIN, sans le suffixe de Yahoo : CW8 */
  const [tickers, setTickers] = useState<Record<string, string>>({});
  const [histories, setHistories] = useState<Histories>({});
  /** Un cours n'a pas répondu, sans qu'on sache s'il existe */
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    for (const position of snapshot.positions) {
      fetch(`/api/history/${position.isin}`, { signal: controller.signal })
        .then((res) => {
          if (res.ok) return res.json();
          if (res.status === 404) return null; // aucun cours en euros pour ce titre
          throw new Error(`HTTP ${res.status}`);
        })
        .then((body: { symbol: string; prices: PricePoint[] } | null) => {
          if (!body || !historyMatches(position, snapshot.date, body.prices)) return null;
          if (!controller.signal.aborted && body.symbol.endsWith(".PA")) {
            setTickers((t) => ({ ...t, [position.isin]: body.symbol.slice(0, -3) }));
          }
          return body.prices;
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true);
          return null;
        })
        .then((prices) => {
          if (controller.signal.aborted) return;
          setHistories((previous) => ({ ...previous, [position.isin]: prices }));
        });
    }
    return () => controller.abort();
  }, [snapshot, attempt]);

  const retry = useCallback(() => {
    setHistories({});
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return { histories, tickers, failed, retry };
}
