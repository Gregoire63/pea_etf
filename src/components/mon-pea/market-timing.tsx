"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getMarketState, type MarketState } from "@/lib/market-state";
import { fmtDay, fmtSignedRate, fmtWeight } from "@/lib/pea-format";
import type { PricePoint } from "@/types/etf";

/** ETF MSCI World dont l'historique sert de baromètre */
const WORLD_ISIN = "IE0002XZSHO1";

/** Résultat médian face à l'achat immédiat. Produit par scripts/backtest-regles-achat.mjs le 29/12/2026. */
const MARKETS = ["Monde", "S&P 500", "CAC 40", "Nikkei"];
const RULES: { rule: string; results: number[] }[] = [
  { rule: "Attendre une baisse de 5 %", results: [-0.001, -0.005, 0.004, -0.005] },
  { rule: "Attendre une baisse de 10 %", results: [-0.032, -0.075, -0.018, -0.001] },
  { rule: "Attendre une baisse de 20 %", results: [-0.088, -0.251, -0.004, -0.031] },
  { rule: "Garder la moitié pour les baisses de 10 %", results: [-0.016, -0.037, -0.009, -0.001] },
  { rule: "N'acheter qu'au-dessus de la moyenne", results: [-0.007, 0.001, 0.009, -0.001] },
  { rule: "Tout vendre sous la moyenne", results: [-0.446, -0.338, -0.318, -0.186] },
];

export function MarketTiming() {
  const [state, setState] = useState<MarketState | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/history/${WORLD_ISIN}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { prices: PricePoint[] } | null) => {
        if (body) setState(getMarketState(body.prices));
      })
      .catch(() => {
        // Sans cours, la carte garde le tableau et masque l'état du jour
      });
    return () => controller.abort();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>État du marché et moment d&apos;achat</CardTitle>
        {state && (
          <p className="text-sm">
            Au {fmtDay(state.date)}, le MSCI World est{" "}
            {state.fromHigh > -0.005
              ? "à son plus haut d'un an"
              : `à ${fmtSignedRate(state.fromHigh)} de son plus haut d'un an`}{" "}
            et {fmtWeight(Math.abs(state.fromAverage) * 100)}{" "}
            {state.fromAverage >= 0 ? "au-dessus" : "en dessous"} de sa moyenne sur 200 jours.
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3 max-sm:px-3">
        <p className="text-sm text-muted-foreground">
          Faut-il en tenir compte pour acheter ? Voici ce que chaque règle aurait changé au capital
          final, par rapport à un achat dès chaque versement mensuel.
        </p>
        <Table className="max-sm:text-xs max-sm:[&_td]:px-1 max-sm:[&_th]:px-1">
          <TableHeader>
            <TableRow>
              <TableHead>Règle</TableHead>
              {MARKETS.map((m) => (
                <TableHead key={m} className="text-right">
                  {m}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {RULES.map(({ rule, results }) => (
              <TableRow key={rule}>
                <TableCell className="whitespace-normal">{rule}</TableCell>
                {results.map((r, i) => (
                  <TableCell key={MARKETS[i]} className="text-right">
                    {fmtSignedRate(r)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-sm">
          Aucune règle ne fait mieux partout. Les gains tiennent en moins de 1 %, les pertes vont
          bien au-delà.
        </p>
        <p className="text-sm">
          Le jour du mois compte peu lui aussi. Sur un ETF MSCI World acheté chaque mois de 2009 à
          2026, le meilleur jour a rapporté 0,75 % de plus que le pire, sur toute la période.
        </p>
        <p className="text-xs text-muted-foreground">
          Résultat médian sur toutes les périodes de 15 ans disponibles (10 ans pour Monde, depuis
          2010), frais de 0,5 % compris. CAC 40 et Nikkei hors dividendes, ce qui avantage
          l&apos;attente. Les performances passées ne préjugent pas des performances futures.
        </p>
      </CardContent>
    </Card>
  );
}
