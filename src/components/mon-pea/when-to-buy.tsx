"use client";

import { useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { getTradingSession, parisDay } from "@/lib/market-hours";
import type { MarketState } from "@/lib/market-state";
import { fmtAmount, fmtWeekday } from "@/lib/pea-format";

const MAX_SPLIT = 4;
const DAY_MS = 86_400_000;

/** Quand passer l'ordre, et s'il faut attendre. `minOrder` : achat minimum du courtier. */
export function WhenToBuy({
  market,
  budget,
  minOrder,
}: {
  market: MarketState | null;
  budget: number;
  minOrder: number;
}) {
  const split = Math.min(MAX_SPLIT, Math.floor(budget / minOrder));

  return (
    <div className="space-y-2 text-sm">
      <Session />
      {market?.mode === "haussier" && (
        <p className="flex gap-2">
          <TrendingUp aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            <strong>Marché haussier :</strong> achetez en une fois, sans attendre une baisse.
          </span>
        </p>
      )}
      {market?.mode === "baissier" && (
        <p className="flex gap-2">
          <TrendingDown aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Marché baissier :</strong> achetez quand même, attendre n&apos;a rien rapporté de
            mesurable.
            {split >= 2 &&
              ` Si la baisse vous inquiète, faites ${split} achats de ${fmtAmount(Math.floor(budget / split))}, un par semaine : en moyenne, le résultat est proche.`}
          </span>
        </p>
      )}
    </div>
  );
}

/** Prochain moment où passer l'ordre, selon les horaires de la Bourse de Paris. */
function Session() {
  const [{ open, day, half, tomorrow }] = useState(() => {
    const now = new Date();
    return { ...getTradingSession(now), tomorrow: parisDay(new Date(now.getTime() + DAY_MS)) };
  });
  const when = open ? "aujourd'hui" : day === tomorrow ? `demain, ${fmtWeekday(day)}` : fmtWeekday(day);

  return (
    <p>
      <strong>Quand : {when}</strong>
      {half
        ? ", le matin : la Bourse ferme plus tôt ce jour-là."
        : ", de préférence entre 15\u00a0h\u00a030 et 17\u00a0h\u00a030."}
    </p>
  );
}
