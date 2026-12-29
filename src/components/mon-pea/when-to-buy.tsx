"use client";

import { useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { getTradingSession } from "@/lib/market-hours";
import type { MarketState } from "@/lib/market-state";
import { fmtAmount, fmtDay, fmtPrice, fmtWeekday, fmtWeight } from "@/lib/pea-format";

/**
 * Perte moyenne à attendre pendant le mois en marché haussier, sur le MSCI World et le S&P 500.
 * Produit par scripts/backtest-regles-achat.mjs le 29/12/2026.
 */
const WAITING_COST = 0.003;
const MAX_SPLIT = 4;

/** Mode du marché et réponse à « attendre ou pas ». `minOrder` : achat minimum du courtier. */
export function WhenToBuy({
  market,
  budget,
  minOrder,
}: {
  market: MarketState | null;
  budget: number;
  minOrder: number;
}) {
  if (!market) {
    return (
      <div className="space-y-2 rounded-lg border p-4 text-sm">
        <p>
          <span className="font-semibold">Quand : dès que l&apos;argent est sur le PEA.</span> Le
          mode du marché s&apos;affiche quand les cours sont disponibles.
        </p>
        <Session />
      </div>
    );
  }

  const bull = market.mode === "haussier";
  const Icon = bull ? TrendingUp : TrendingDown;
  const split = Math.min(MAX_SPLIT, Math.floor(budget / minOrder));

  return (
    <div className="space-y-2 rounded-lg border p-4 text-sm">
      <p className="flex items-center gap-2 text-base font-semibold">
        <Icon
          aria-hidden
          className={`size-5 shrink-0 ${bull ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
        />
        {bull ? "Marché haussier : n'attendez pas" : "Marché baissier : n'attendez pas non plus"}
      </p>
      {bull ? (
        <p>
          Achetez en une fois, dès que l&apos;argent est sur le PEA. En marché haussier, étaler
          l&apos;achat sur le mois ou guetter une baisse a fait perdre environ 0,3 % en moyenne
          {budget > 0 && `, soit ${fmtPrice(budget * WAITING_COST)} sur ${fmtAmount(budget)}`}.
        </p>
      ) : (
        <p>
          Achetez dès que l&apos;argent est sur le PEA. En marché baissier, attendre dans le mois
          n&apos;a rien rapporté de mesurable.
          {split >= 2 &&
            ` Si la baisse vous inquiète, faites ${split} achats de ${fmtAmount(Math.floor(budget / split))}, un par semaine : en moyenne, le résultat est proche.`}
        </p>
      )}
      <Session />
      <p className="text-muted-foreground">
        Au {fmtDay(market.date)}, le MSCI World est {fmtWeight(Math.abs(market.fromAverage) * 100)}{" "}
        {bull ? "au-dessus" : "en dessous"} de sa moyenne sur 200 jours
        {market.fromHigh > -0.005
          ? " et à son plus haut d'un an."
          : ` et ${fmtWeight(-market.fromHigh * 100)} sous son plus haut d'un an.`}
      </p>
    </div>
  );
}

/** Prochain moment où passer l'ordre, selon les horaires de la Bourse de Paris. */
function Session() {
  const [{ open, day, half }] = useState(() => getTradingSession(new Date()));
  const when = open ? "aujourd'hui" : fmtWeekday(day);

  return (
    <p>
      <strong>Quand passer l&apos;ordre : {when}</strong>
      {half
        ? ", le matin : la Bourse ferme plus tôt ce jour-là."
        : ", de préférence entre 15\u00a0h\u00a030 et 17\u00a0h\u00a030. New York est alors ouverte aussi, et l'écart entre prix d'achat et prix de vente est en général plus faible."}
    </p>
  );
}
