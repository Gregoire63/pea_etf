"use client";

import { useEffect, useState } from "react";
import { historyMatches, type PeaSnapshot } from "@/lib/pea-holdings";
import type { PricePoint } from "@/types/etf";

/** Cours par ISIN. null : cours introuvables ou d'un autre titre. Absent : en cours de chargement. */
export type Histories = Record<string, PricePoint[] | null>;

/** Charge les cours des titres détenus. Seuls les codes ISIN sont envoyés au serveur. */
export function useHistories(snapshot: PeaSnapshot): Histories {
  const [histories, setHistories] = useState<Histories>({});

  useEffect(() => {
    const controller = new AbortController();

    for (const position of snapshot.positions) {
      fetch(`/api/history/${position.isin}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { prices: PricePoint[] } | null) =>
          body && historyMatches(position, snapshot.date, body.prices) ? body.prices : null,
        )
        .catch(() => null)
        .then((prices) => {
          if (controller.signal.aborted) return;
          setHistories((previous) => ({ ...previous, [position.isin]: prices }));
        });
    }
    return () => controller.abort();
  }, [snapshot]);

  return histories;
}
