"use client";

import { useMemo } from "react";
import { useHistories } from "@/hooks/use-histories";
import { useLiveQuotes } from "@/hooks/use-live-quotes";
import { applyLiveQuotes, computeDayMove } from "@/lib/live-quotes";
import { parisDay } from "@/lib/market-hours";
import { knownEtf } from "@/lib/pea-etfs";
import { revalue, type PeaSnapshot } from "@/lib/pea-holdings";
import type { PlannedPurchase } from "@/lib/pea-plan";

const NO_TICKERS: Record<string, string> = {};

/** Positions d'un relevé aux cours en direct, les plus grosses d'abord. */
export function usePositions(snapshot: PeaSnapshot, purchases: PlannedPurchase[]) {
  const { histories, tickers, failed, retry } = useHistories(snapshot);
  // Un achat s'ajoute aux positions réévaluées : il faut donc tous les cours
  const priced = snapshot.positions.every((p) => p.isin in histories);
  const live = useLiveQuotes(
    useMemo(() => {
      if (!priced) return NO_TICKERS;
      // Yahoo donne parfois une autre place que Paris : le symbole connu de l'app passe d'abord
      return Object.fromEntries(
        snapshot.positions.flatMap(({ isin }) => {
          const ticker = knownEtf(isin)?.ticker ?? tickers[isin];
          return ticker ? [[isin, ticker]] : [];
        }),
      );
    }, [priced, snapshot, tickers]),
  );

  const { positions, date } = useMemo(() => {
    const latest = revalue(snapshot, histories);
    return {
      ...latest,
      positions: applyLiveQuotes(latest.positions, live.quotes).toSorted((a, b) => b.amount - a.amount),
    };
  }, [snapshot, histories, live.quotes]);

  const move = useMemo(
    () =>
      computeDayMove(
        positions,
        live.quotes,
        purchases.map((p) => ({ ...p, date: parisDay(new Date(p.date)) })),
      ),
    [positions, live.quotes, purchases],
  );

  return {
    positions,
    /** Dernier jour de cours connu, hors direct */
    date,
    move,
    histories,
    priced,
    liveFailed: live.failed,
    retry: failed ? retry : undefined,
  };
}
