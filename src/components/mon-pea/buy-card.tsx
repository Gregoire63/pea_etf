"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useBoursoQuotes, type BoursoQuotes } from "@/hooks/use-bourso-quotes";
import { useLocalStore } from "@/hooks/use-local-store";
import type { PeaPosition } from "@/lib/boursobank-export";
import { estimateTradeFee, getBrokerById, getEffectiveMinOrder } from "@/lib/brokers";
import { computeBuyList, type BuyOrder } from "@/lib/buy-list";
import { PEA_INDICES, cheapestEtf, type PeaEtf } from "@/lib/pea-etfs";
import { fmtAmount, fmtDay, fmtPrice, fmtShares, fmtWeight, shortName } from "@/lib/pea-format";
import { computeAllocation, type AllocationRow, type PeaTarget } from "@/lib/pea-holdings";
import { DEFAULT_TARGET, TARGET_KEY } from "@/lib/pea-target";

const TICKERS = PEA_INDICES.flatMap((g) => g.etfs.map((e) => e.ticker));
const BROKER = getBrokerById("boursobank")!;
const MIN_ORDER = getEffectiveMinOrder(BROKER);
/** Plafond du courtage dans un PEA, pour comparer deux ETF */
const PAID_FEE_RATE = 0.005;

interface QuotedEtf extends PeaEtf {
  price: number;
  free: boolean;
  buyFee: number;
}

interface Line {
  label: string;
  row: AllocationRow;
  amount: number;
  target: number;
  etf: QuotedEtf;
  fee: (amount: number) => number;
}

/** Une ligne achetable par indice visé, avec son ETF le moins cher. */
function buildLines(rows: AllocationRow[], quotes: BoursoQuotes): Line[] {
  return rows.flatMap((row) => {
    const index = PEA_INDICES.find((g) => g.etfs[0].isin === row.isin);
    const etf = cheapestEtf(
      (index?.etfs ?? []).flatMap((e): QuotedEtf[] => {
        const quote = quotes[e.ticker];
        return quote ? [{ ...e, ...quote, buyFee: quote.free ? 0 : PAID_FEE_RATE }] : [];
      }),
    );
    if (!etf || row.target === 0) return [];
    return [
      {
        label: row.name,
        row,
        amount: row.amount,
        target: row.target,
        etf,
        fee: (amount: number) => (etf.free ? 0 : estimateTradeFee(BROKER, amount)),
      },
    ];
  });
}

export function BuyCard({
  positions,
  exportDate,
}: {
  positions: PeaPosition[];
  exportDate: string;
}) {
  const { value: budget, save: saveBudget } = useLocalStore("pea_budget", 0);
  const { value: saved, save: saveTarget } = useLocalStore<PeaTarget | null>(TARGET_KEY, null);
  const quotes = useBoursoQuotes(TICKERS);

  const rows = useMemo(
    () => computeAllocation(positions, saved ?? DEFAULT_TARGET, PEA_INDICES),
    [positions, saved],
  );
  const targets = rows.filter((r) => r.target > 0);
  const targetTotal = targets.reduce((s, r) => s + r.target, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quoi acheter maintenant</CardTitle>
        <p className="text-sm text-muted-foreground">
          Indiquez la somme à investir : votre versement et les espèces déjà sur le PEA.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Somme à investir
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            value={budget || ""}
            placeholder="0"
            className="h-9 w-28 text-right"
            onChange={(e) => saveBudget(Math.max(0, Number(e.target.value) || 0))}
          />
          €
        </label>

        {!saved ? (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
            <p>
              Choisissez d&apos;abord votre répartition cible. L&apos;app propose{" "}
              {targets.map((r) => `${r.name} ${fmtWeight(r.target)}`).join(", ")}. C&apos;est un
              exemple, pas un conseil adapté à votre situation.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => saveTarget(DEFAULT_TARGET)}>
                Utiliser cette cible
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a href="#cible">En choisir une autre</a>
              </Button>
            </div>
          </div>
        ) : targetTotal !== 100 ? (
          <p className="text-sm">
            Vos cibles totalisent {fmtWeight(targetTotal)}.{" "}
            <a href="#cible" className="underline underline-offset-4">
              Ajustez-les pour arriver à 100 %
            </a>
            .
          </p>
        ) : budget ? (
          <Orders budget={budget} rows={targets} positions={positions} quotes={quotes} />
        ) : null}

        <p className="text-xs text-muted-foreground">
          Calcul à partir de votre export du {fmtDay(exportDate)}. Après vos achats, importez un
          nouvel export pour que le prochain calcul soit juste.
        </p>
      </CardContent>
    </Card>
  );
}

function Orders({
  budget,
  rows,
  positions,
  quotes,
}: {
  budget: number;
  rows: AllocationRow[];
  positions: PeaPosition[];
  quotes: BoursoQuotes;
}) {
  if (TICKERS.some((t) => quotes[t] === undefined)) {
    return <div className="h-24 animate-pulse rounded-lg bg-muted" />;
  }

  const lines = buildLines(rows, quotes);
  const missing = rows.filter((r) => !lines.some((l) => l.row === r));
  const total = positions.reduce((s, p) => s + p.amount, 0);
  const { orders, left, minBudget } = computeBuyList(lines, total, budget, MIN_ORDER);
  const fees = orders.reduce((s, o) => s + o.fee, 0);

  return (
    <div className="space-y-3">
      {orders.length > 0 ? (
        <>
          <ul className="divide-y rounded-lg border">
            {orders.map((o) => (
              <Order key={o.line.label} order={o} positions={positions} quotes={quotes} />
            ))}
          </ul>
          <p className="text-sm">
            <span className="font-medium">Quand : dès que l&apos;argent est sur le PEA.</span>{" "}
            Attendre une baisse n&apos;a pas mieux marché, voir ci-dessous.
          </p>
          <p className="text-sm text-muted-foreground">
            {fees > 0 ? `Courtage total : environ ${fmtPrice(fees)}.` : "Aucun frais de courtage."}{" "}
            {left >= 1 && `Il reste ${fmtPrice(left)}, à ajouter au prochain versement.`}
          </p>
        </>
      ) : (
        <p className="text-sm">
          {minBudget === null
            ? "Aucune ligne n'est sous sa cible."
            : `Il faut au moins ${fmtAmount(Math.ceil(minBudget))} pour passer un ordre : BoursoBank demande ${MIN_ORDER} € minimum par achat. Gardez la somme pour le prochain versement.`}
        </p>
      )}
      {missing.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Non compris dans le calcul, faute de cours :{" "}
          {missing.map((r) => shortName(r.name)).join(", ")}.
        </p>
      )}
    </div>
  );
}

function Order({
  order: { line, quantity, amount, fee },
  positions,
  quotes,
}: {
  order: BuyOrder<Line>;
  positions: PeaPosition[];
  quotes: BoursoQuotes;
}) {
  const { etf, row } = line;
  // ETF du même indice déjà détenu mais plus cher à l'achat
  const held = PEA_INDICES.find((g) => g.etfs[0].isin === row.isin)?.etfs.find(
    (e) => e.isin !== etf.isin && positions.some((p) => p.isin === e.isin),
  );
  const alreadyHeld = positions.some((p) => p.isin === etf.isin);

  return (
    <li className="space-y-1 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-semibold">
          {fmtShares(quantity)} de {etf.ticker}
        </span>
        <span className="tabular-nums">
          {fmtPrice(amount)}{" "}
          <span className="text-sm text-muted-foreground">
            {etf.free ? "sans courtage" : `+ ${fmtPrice(fee)} de courtage`}
          </span>
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {etf.name}, {fmtPrice(etf.price)} la part, ISIN {etf.isin}
      </p>
      <p className="text-sm text-muted-foreground">
        {line.label} : {fmtWeight(row.weight)} de votre PEA pour une cible de{" "}
        {fmtWeight(row.target)}.
        {held && !alreadyHeld && quotes[held.ticker]?.free === false && (
          <>
            {" "}
            Même indice que {held.ticker}, dont l&apos;achat coûterait{" "}
            {fmtPrice(estimateTradeFee(BROKER, amount))}. Les deux comptent ensemble dans votre cible.
          </>
        )}
      </p>
    </li>
  );
}
