"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useBoursoQuotes, type BoursoQuote, type BoursoQuotes } from "@/hooks/use-bourso-quotes";
import { useLocalStore } from "@/hooks/use-local-store";
import { usePlan } from "@/hooks/use-plan";
import { MarketTiming } from "@/components/mon-pea/market-timing";
import { OrderSteps } from "@/components/mon-pea/order-steps";
import { RecordOrder, type ShownOrder } from "@/components/mon-pea/record-order";
import { WhenToBuy } from "@/components/mon-pea/when-to-buy";
import type { PeaPosition } from "@/lib/boursobank-export";
import { estimateTradeFee, getBrokerById, getEffectiveMinOrder } from "@/lib/brokers";
import { computeBuyList, type BuyOrder } from "@/lib/buy-list";
import type { MarketState } from "@/lib/market-state";
import { PEA_INDICES, cheapestEtf, type PeaEtf, type PeaIndex } from "@/lib/pea-etfs";
import {
  fmtAmount,
  fmtMonth,
  fmtPrice,
  fmtShares,
  fmtWeight,
  ofMonth,
  shortName,
  titleName,
} from "@/lib/pea-format";
import {
  computeAllocation,
  type AllocationRow,
  type PeaTarget,
  type Purchase,
} from "@/lib/pea-holdings";
import {
  changeAmount,
  firstMissedMonth,
  isMonthDone,
  isUnsettledOrder,
  missedMonths,
  planBudget,
  purchaseTotal,
  purchasesOfMonth,
  startFromMonth,
  type PeaPlan,
} from "@/lib/pea-plan";
import {
  DEFAULT_TARGET,
  NO_TARGET_ETFS,
  SHOWN_ORDER_KEY,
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

/** L'achat du mois : quoi, combien, quand. Une fois noté, il passe à « fait » jusqu'au mois suivant. */
export function BuyCard({
  positions,
  market,
  exportDate,
  onRecord,
  onRetry,
  undo,
  onClose,
}: {
  positions: PeaPosition[];
  market: MarketState | null;
  /** Absente si aucun export n'est importé : le PEA est alors supposé vide */
  exportDate?: string;
  /** Ajoute aux positions des achats faits le `on`. `extra` : versement en plus. Absent pendant le chargement des cours. */
  onRecord?: (purchases: Purchase[], on: Date, extra: number) => void;
  /** Recharge les cours, présent si l'un d'eux n'a pas répondu */
  onRetry?: () => void;
  undo?: Undo;
  /** Solde le mois sans achat noté */
  onClose?: () => void;
}) {
  const { plan, save: savePlan } = usePlan();
  const { value: saved, save: saveTarget } = useLocalStore<PeaTarget | null>(TARGET_KEY, null);
  const { value: extras = NO_TARGET_ETFS } = useLocalStore(TARGET_ETFS_KEY, NO_TARGET_ETFS);
  const { value: shown } = useLocalStore<ShownOrder | null>(SHOWN_ORDER_KEY, null);
  /** Versement en plus dans un mois déjà fait. null : pas demandé. */
  const [extra, setExtra] = useState<number | null>(null);
  const indices = useMemo(() => indicesWith(extras), [extras]);
  const tickers = useMemo(() => indices.flatMap((g) => g.etfs.map((e) => e.ticker)), [indices]);
  const quotes = useBoursoQuotes(tickers);

  const rows = useMemo(
    () => computeAllocation(positions, saved ?? DEFAULT_TARGET, indices),
    [positions, saved, indices],
  );
  const targets = rows.filter((r) => r.target > 0);
  const targetTotal = targets.reduce((s, r) => s + r.target, 0);

  const now = new Date();
  const done = isMonthDone(plan, now);
  const missed = missedMonths(plan, now);
  const budget = planBudget(plan, now, extra ?? 0);
  // Rien d'autre à l'écran avant la réponse : on risquerait d'acheter deux fois
  const unsettled =
    !done && !!shown && shown.exportDate === exportDate && isUnsettledOrder(shown.at, plan.done, now);

  if (done && extra === null) {
    return (
      <MonthDone
        plan={plan}
        now={now}
        undo={undo}
        onMore={() => setExtra(0)}
        onReopen={() => savePlan(startFromMonth(plan, now))}
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Achat {ofMonth(now)}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!exportDate && (
          <p className="text-sm">
            Calcul pour un PEA encore vide. Si vous détenez déjà des titres, importez d&apos;abord
            votre export : l&apos;app ne peut pas en tenir compte sans lui.
          </p>
        )}
        {!unsettled && (
          <label className="flex flex-wrap items-center gap-2 text-sm">
            {done ? "Versement en plus" : "Versement par mois"}
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              value={(done ? extra : plan.amount) || ""}
              placeholder="0"
              className="h-11 w-28 text-right sm:h-9"
              onChange={(e) => {
                const value = Math.max(0, Number(e.target.value) || 0);
                if (done) setExtra(value);
                else savePlan(changeAmount(plan, value, now));
              }}
            />
            €
            {plan.left > 0 && (
              <span className="text-muted-foreground">
                et {fmtPrice(plan.left)} restants{missed === 0 && `, soit ${fmtPrice(budget)}`}
              </span>
            )}
          </label>
        )}
        {!unsettled && missed > 0 && plan.amount > 0 && (
          <p className="text-sm">
            Aucun achat noté {missed === 1 ? "en" : "depuis"} {fmtMonth(firstMissedMonth(plan, now))} :{" "}
            {fmtPrice(missed * plan.amount)} de plus à investir, soit {fmtPrice(budget)}.{" "}
            <button
              type="button"
              className="cursor-pointer py-3 underline underline-offset-4"
              onClick={() => {
                if (!window.confirm(`Ne plus compter ces ${fmtPrice(missed * plan.amount)} ?`)) return;
                savePlan(startFromMonth(plan, now));
              }}
            >
              Déjà investis, ne pas les compter
            </button>
          </p>
        )}

        {!saved ? (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
            <p>
              Choisissez d&apos;abord votre répartition cible. L&apos;app propose{" "}
              {targets.map((r) => `${r.name} ${fmtWeight(r.target)}`).join(", ")}. C&apos;est un
              exemple, pas un conseil adapté à votre situation.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button className="h-11 sm:h-9" onClick={() => saveTarget(DEFAULT_TARGET)}>
                Utiliser cette cible
              </Button>
              <Button className="h-11 sm:h-9" variant="outline" asChild>
                <Link href="/portfolio">Choisir selon mon horizon</Link>
              </Button>
              <Button className="h-11 sm:h-9" variant="outline" asChild>
                <Link href="/reglages#cible">Saisir la mienne</Link>
              </Button>
            </div>
          </div>
        ) : targetTotal !== 100 ? (
          <p className="text-sm">
            Vos cibles totalisent {fmtWeight(targetTotal)}.{" "}
            <Link href="/reglages#cible" className="underline underline-offset-4">
              Ajustez-les pour arriver à 100 %
            </Link>
            .
          </p>
        ) : budget > 0 ? (
          <Orders
            budget={budget}
            market={market}
            rows={targets}
            positions={positions}
            indices={indices}
            quotes={quotes}
            exportDate={exportDate}
            settled={plan.done}
            unsettled={unsettled}
            onRecord={
              onRecord &&
              ((purchases, on) => {
                setExtra(null);
                onRecord(purchases, on, extra ?? 0);
              })
            }
            onRetry={onRetry}
          />
        ) : null}

        {done ? (
          <Button variant="ghost" className="h-11 sm:h-9" onClick={() => setExtra(null)}>
            Fermer
          </Button>
        ) : (
          onClose &&
          !unsettled &&
          budget > 0 && (
            <p className="text-sm text-muted-foreground">
              Achat déjà compris dans vos positions ?{" "}
              <button
                type="button"
                className="cursor-pointer py-3 underline underline-offset-4"
                onClick={onClose}
              >
                Marquer {fmtMonth(now)} comme fait
              </button>
            </p>
          )
        )}

        <p className="text-xs text-muted-foreground">
          L&apos;app applique{" "}
          <Link href="/reglages#cible" className="underline underline-offset-4">
            votre cible
          </Link>
          , ce n&apos;est pas un conseil. Frais et minimum par ordre de BoursoBank.
        </p>
      </CardContent>
    </Card>
  );
}

/** Retour à l'état d'avant la dernière action */
export interface Undo {
  /** L'action était un achat noté, pas un mois marqué comme fait */
  purchase: boolean;
  run: () => void;
}

function MonthDone({
  plan,
  now,
  undo,
  onMore,
  onReopen,
}: {
  plan: PeaPlan;
  now: Date;
  undo?: Undo;
  onMore: () => void;
  onReopen: () => void;
}) {
  const purchases = purchasesOfMonth(plan, now);
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CircleCheck aria-hidden className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <h2>Achat {ofMonth(now)} : fait</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {purchases.length > 0 && (
          <div role="status">
            <ul className="space-y-1">
              {purchases.map((p, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>
                    {fmtShares(p.quantity)}, {titleName(p)}
                  </span>
                  <span className="shrink-0 tabular-nums">{fmtPrice(purchaseTotal([p]))}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p>
          Prochain achat en {fmtMonth(next)}, dès que votre versement est sur le PEA
          {plan.amount > 0 && ` : ${fmtPrice(planBudget(plan, next))}`}
          {plan.left > 0 && `, avec les ${fmtPrice(plan.left)} restants`}.
        </p>
        <div className="flex flex-wrap gap-2">
          {undo ? (
            <Button variant="outline" className="h-11 sm:h-9" onClick={undo.run}>
              {undo.purchase ? "Annuler le dernier achat" : "Revenir au calcul"}
            </Button>
          ) : (
            purchases.length === 0 && (
              <Button variant="outline" className="h-11 sm:h-9" onClick={onReopen}>
                Revenir au calcul
              </Button>
            )
          )}
          <Button variant="outline" className="h-11 sm:h-9" onClick={onMore}>
            Acheter encore ce mois-ci
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Orders({
  budget,
  market,
  rows,
  positions,
  indices,
  quotes,
  exportDate,
  settled,
  unsettled,
  onRecord,
  onRetry,
}: {
  budget: number;
  market: MarketState | null;
  rows: AllocationRow[];
  positions: PeaPosition[];
  indices: PeaIndex[];
  quotes: BoursoQuotes;
  exportDate?: string;
  /** Dernier mois soldé : AAAA-MM */
  settled?: string;
  /** Un ordre d'un mois passé attend une réponse : seule la question s'affiche */
  unsettled: boolean;
  onRecord?: (purchases: Purchase[], on: Date) => void;
  onRetry?: () => void;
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
      {unsettled ? null : orders.length > 0 ? (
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
            {left >= 1 && `Il restera ${fmtPrice(left)}, ajoutés au mois prochain.`}
          </p>
          <WhenToBuy market={market} budget={budget} minOrder={MIN_ORDER} />
          <OrderSteps
            purchases={orders.map(({ line, quantity }) => ({
              ticker: line.etf.ticker,
              isin: line.etf.isin,
              quantity,
            }))}
          />
          <MarketTiming market={market} budget={budget} />
        </>
      ) : (
        <p className="text-sm">
          {minBudget === null
            ? "Aucune ligne n'est sous sa cible."
            : `Il faut au moins ${fmtAmount(Math.ceil(minBudget))} pour passer un ordre : BoursoBank demande ${MIN_ORDER} € minimum par achat. Gardez la somme pour le prochain versement.`}
        </p>
      )}
      <RecordOrder
        lines={orders.map(({ line: { etf }, quantity }) => ({
          isin: etf.isin,
          name: etf.name,
          quantity,
          price: etf.price,
          free: etf.free,
        }))}
        budget={budget}
        settled={settled}
        exportDate={exportDate}
        onRecord={onRecord}
        onRetry={onRetry}
      />
      {rejected.length > 0 && (
        <p className="text-sm">
          À remplacer dans <Link href="/reglages#cible" className="underline underline-offset-4">votre cible</Link>{" "}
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
