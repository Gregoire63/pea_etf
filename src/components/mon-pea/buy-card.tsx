"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useBoursoQuotes, type BoursoQuote, type BoursoQuotes } from "@/hooks/use-bourso-quotes";
import { useLocalStore } from "@/hooks/use-local-store";
import { OrderSteps } from "@/components/mon-pea/order-steps";
import { WhenToBuy } from "@/components/mon-pea/when-to-buy";
import type { PeaPosition } from "@/lib/boursobank-export";
import { estimateTradeFee, getBrokerById, getEffectiveMinOrder } from "@/lib/brokers";
import { computeBuyList, type BuyOrder } from "@/lib/buy-list";
import type { MarketState } from "@/lib/market-state";
import { PEA_INDICES, cheapestEtf, type PeaEtf, type PeaIndex } from "@/lib/pea-etfs";
import { fmtAmount, fmtDay, fmtPrice, fmtShares, fmtWeight, shortName } from "@/lib/pea-format";
import {
  computeAllocation,
  type AllocationRow,
  type PeaTarget,
  type Purchase,
} from "@/lib/pea-holdings";
import {
  DEFAULT_TARGET,
  NO_TARGET_ETFS,
  TARGET_ETFS_KEY,
  TARGET_KEY,
  indicesWith,
} from "@/lib/pea-target";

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

const VERIFIED = new Set(PEA_INDICES.flatMap((g) => g.etfs.map((e) => e.isin)));

/**
 * Hors de PEA_INDICES, vérifié à la main, la fiche BoursoBank doit confirmer que le symbole
 * désigne bien ce fonds et qu'il est éligible au PEA. Sinon on risquerait d'acheter un autre titre.
 */
function isBuyable(etf: PeaEtf, quote: BoursoQuote): boolean {
  return VERIFIED.has(etf.isin) || (quote.isin === etf.isin && quote.peaEligible === true);
}

/** Une ligne achetable par indice visé, avec son ETF le moins cher. */
function buildLines(rows: AllocationRow[], indices: PeaIndex[], quotes: BoursoQuotes): Line[] {
  return rows.flatMap((row) => {
    const index = indices.find((g) => g.etfs[0].isin === row.isin);
    const etf = cheapestEtf(
      (index?.etfs ?? []).flatMap((e): QuotedEtf[] => {
        const quote = quotes[e.ticker];
        if (!quote || !isBuyable(e, quote)) return [];
        return [{ ...e, price: quote.price, free: quote.free, buyFee: quote.free ? 0 : PAID_FEE_RATE }];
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
  market,
  exportDate,
  onRecord,
}: {
  positions: PeaPosition[];
  market: MarketState | null;
  /** Absente si aucun export n'est importé : le PEA est alors supposé vide */
  exportDate?: string;
  /** Ajoute les achats aux positions. `left` : somme non dépensée. Absent pendant le chargement des cours. */
  onRecord?: (purchases: Purchase[], left: number) => void;
}) {
  const { value: budget, save: saveBudget } = useLocalStore("pea_budget", 0);
  const { value: saved, save: saveTarget } = useLocalStore<PeaTarget | null>(TARGET_KEY, null);
  const { value: extras = NO_TARGET_ETFS } = useLocalStore(TARGET_ETFS_KEY, NO_TARGET_ETFS);
  const indices = useMemo(() => indicesWith(extras), [extras]);
  const tickers = useMemo(() => indices.flatMap((g) => g.etfs.map((e) => e.ticker)), [indices]);
  const quotes = useBoursoQuotes(tickers);

  const rows = useMemo(
    () => computeAllocation(positions, saved ?? DEFAULT_TARGET, indices),
    [positions, saved, indices],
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
        {!exportDate && (
          <p className="text-sm">
            Calcul pour un PEA encore vide. Si vous détenez déjà des titres, importez d&apos;abord
            votre export : l&apos;app ne peut pas en tenir compte sans lui.
          </p>
        )}
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Somme à investir
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            value={budget || ""}
            placeholder="0"
            className="h-11 w-28 text-right sm:h-9"
            onChange={(e) => saveBudget(Math.max(0, Number(e.target.value) || 0))}
          />
          €
        </label>

        <WhenToBuy market={market} budget={budget ?? 0} minOrder={MIN_ORDER} />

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
                <Link href="/portfolio">Choisir selon mon horizon</Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a href="#cible">Saisir la mienne</a>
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
          <Orders
            budget={budget}
            rows={targets}
            positions={positions}
            indices={indices}
            quotes={quotes}
            onRecord={onRecord}
          />
        ) : null}

        <p className="text-xs text-muted-foreground">
          L&apos;app applique votre cible, ce n&apos;est pas un conseil.{" "}
          {exportDate && `Calcul à partir de vos positions du ${fmtDay(exportDate)}. `}
          Frais et minimum par ordre de BoursoBank.
        </p>
      </CardContent>
    </Card>
  );
}

function Orders({
  budget,
  rows,
  positions,
  indices,
  quotes,
  onRecord,
}: {
  budget: number;
  rows: AllocationRow[];
  positions: PeaPosition[];
  indices: PeaIndex[];
  quotes: BoursoQuotes;
  onRecord?: (purchases: Purchase[], left: number) => void;
}) {
  if (indices.some((g) => g.etfs.some((e) => quotes[e.ticker] === undefined))) {
    return <div className="h-24 animate-pulse rounded-lg bg-muted" />;
  }

  const lines = buildLines(rows, indices, quotes);
  const missing = rows.filter((r) => !lines.some((l) => l.row === r));
  // Fiche trouvée, mais d'un autre fonds ou d'un fonds non éligible
  const rejected = missing.filter((r) =>
    indices.some((g) => g.etfs[0].isin === r.isin && g.etfs.some((e) => quotes[e.ticker])),
  );
  const unquoted = missing.filter((r) => !rejected.includes(r));
  const total = positions.reduce((s, p) => s + p.amount, 0);
  const { orders, left, minBudget } = computeBuyList(lines, total, budget, MIN_ORDER);
  const fees = orders.reduce((s, o) => s + o.fee, 0);

  return (
    <div className="space-y-3">
      {orders.length > 0 ? (
        <>
          <ul className="divide-y rounded-lg border">
            {orders.map((o) => (
              <Order
                key={o.line.label}
                order={o}
                positions={positions}
                indices={indices}
                quotes={quotes}
              />
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {fees > 0 ? `Courtage total : environ ${fmtPrice(fees)}.` : "Aucun frais de courtage."}{" "}
            {left >= 1 && `Il reste ${fmtPrice(left)}, à ajouter au prochain versement.`}
          </p>
          <OrderSteps
            purchases={orders.map(({ line, quantity }) => ({
              ticker: line.etf.ticker,
              isin: line.etf.isin,
              quantity,
            }))}
          />
          <div className="space-y-2">
            <Button
              className="h-11 w-full sm:h-9 sm:w-auto"
              disabled={!onRecord}
              onClick={() =>
                onRecord?.(
                  orders.map(({ line: { etf }, quantity, fee }) => ({
                    isin: etf.isin,
                    name: etf.name,
                    quantity,
                    price: etf.price,
                    fee,
                  })),
                  left,
                )
              }
            >
              J&apos;ai passé {orders.length > 1 ? "ces ordres" : "cet ordre"}
            </Button>
            <p className="text-xs text-muted-foreground">
              À toucher après l&apos;achat chez BoursoBank : l&apos;app ajoute ces parts à vos
              positions, sans nouvel export. Elle ne passe aucun ordre.
            </p>
          </div>
        </>
      ) : (
        <p className="text-sm">
          {minBudget === null
            ? "Aucune ligne n'est sous sa cible."
            : `Il faut au moins ${fmtAmount(Math.ceil(minBudget))} pour passer un ordre : BoursoBank demande ${MIN_ORDER} € minimum par achat. Gardez la somme pour le prochain versement.`}
        </p>
      )}
      {rejected.length > 0 && (
        <p className="text-sm">
          À remplacer dans <a href="#cible" className="underline underline-offset-4">votre cible</a>{" "}
          : {rejected.map((r) => `${shortName(r.name)}, ${fmtWeight(r.target)}`).join(" ; ")}. La
          fiche BoursoBank ne confirme pas que ce titre est le bon et qu&apos;il va dans un PEA,
          l&apos;app ne le propose donc pas à l&apos;achat.
        </p>
      )}
      {unquoted.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Non compris dans le calcul, faute de cours :{" "}
          {unquoted.map((r) => shortName(r.name)).join(", ")}.
        </p>
      )}
    </div>
  );
}

function Order({
  order: { line, quantity, amount, fee },
  positions,
  indices,
  quotes,
}: {
  order: BuyOrder<Line>;
  positions: PeaPosition[];
  indices: PeaIndex[];
  quotes: BoursoQuotes;
}) {
  const { etf, row } = line;
  // ETF du même indice déjà détenu mais plus cher à l'achat
  const held = indices.find((g) => g.etfs[0].isin === row.isin)?.etfs.find(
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
