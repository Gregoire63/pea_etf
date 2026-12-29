"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BuyCard, type Undo } from "@/components/mon-pea/buy-card";
import { ImportZone } from "@/components/mon-pea/import-zone";
import { PeaValue } from "@/components/mon-pea/pea-value";
import { PositionsList } from "@/components/mon-pea/positions-list";
import { PurchasesCard } from "@/components/mon-pea/purchases-card";
import { useLocalStore } from "@/hooks/use-local-store";
import { useMarketState } from "@/hooks/use-market-state";
import { usePlan } from "@/hooks/use-plan";
import { usePositions } from "@/hooks/use-positions";
import { BEFORE_PURCHASE_KEY, useSnapshots } from "@/hooks/use-snapshots";
import type { PeaPosition } from "@/lib/boursobank-export";
import type { MarketState } from "@/lib/market-state";
import { fmtDay } from "@/lib/pea-format";
import { recordPurchases, type PeaSnapshot, type Purchase } from "@/lib/pea-holdings";
import {
  closeMonth,
  completeMonth,
  startFromMonth,
  type PeaPlan,
  type PlannedPurchase,
} from "@/lib/pea-plan";

const NO_POSITIONS: PeaPosition[] = [];

/** De quoi annuler le dernier achat noté, ou le mois marqué comme fait */
interface BeforePurchase {
  /** Date du relevé après cette action : plus d'annulation si un autre l'a suivi */
  recordedAt: string;
  snapshots: PeaSnapshot[];
  plan: PeaPlan;
}

export function MonPeaClient() {
  const { snapshots, save, add, importExport } = useSnapshots();
  const { plan, save: savePlan } = usePlan();
  const { value: before, save: saveBefore } = useLocalStore<BeforePurchase | null>(
    BEFORE_PURCHASE_KEY,
    null,
  );
  const market = useMarketState();

  // Les versements se comptent à partir du premier mois où la somme est saisie
  useEffect(() => {
    if (plan.amount > 0 && !plan.done) savePlan(startFromMonth(plan, new Date()));
  }, [plan, savePlan]);

  if (!snapshots) {
    return <div className="h-48 animate-pulse rounded-xl bg-muted" />;
  }

  const latest = snapshots.at(-1);

  const record = (positions: PeaPosition[], purchases: Purchase[], on: Date, extra: number) => {
    const recordedAt = new Date().toISOString();
    if (!add({ date: recordedAt, positions: recordPurchases(positions, purchases) })) return;
    savePlan(completeMonth(plan, purchases, on, extra));
    saveBefore({ recordedAt, snapshots, plan });
    window.scrollTo({ top: 0 });
  };
  const undoesPurchase = !!before && before.plan.purchases.length < plan.purchases.length;
  // Marquer un mois comme fait ne touche pas aux relevés : un nouvel export n'y change rien
  const undo: Undo | undefined =
    before && (!undoesPurchase || before.recordedAt === latest?.date)
      ? {
          purchase: undoesPurchase,
          run: () => {
            if (undoesPurchase) save(before.snapshots.length > 0 ? before.snapshots : null);
            savePlan({ ...before.plan, amount: plan.amount });
            saveBefore(null);
          },
        }
      : undefined;

  if (!latest) {
    // Sans export, les achats sont calculés pour un PEA encore vide
    return (
      <>
        <ImportZone onImport={importExport} />
        <BuyCard
          positions={NO_POSITIONS}
          market={market}
          onRecord={(purchases, on, extra) => record(NO_POSITIONS, purchases, on, extra)}
        />
      </>
    );
  }

  return (
    <PeaDashboard
      key={latest.date}
      snapshot={latest}
      purchases={plan.purchases}
      market={market}
      onRecord={record}
      undo={undo}
      onClose={() => {
        saveBefore({ recordedAt: latest.date, snapshots, plan });
        savePlan(closeMonth(plan, new Date()));
      }}
    />
  );
}

function PeaDashboard({
  snapshot,
  purchases,
  market,
  onRecord,
  undo,
  onClose,
}: {
  snapshot: PeaSnapshot;
  purchases: PlannedPurchase[];
  market: MarketState | null;
  onRecord: (positions: PeaPosition[], purchases: Purchase[], on: Date, extra: number) => void;
  undo?: Undo;
  onClose: () => void;
}) {
  const { positions, date, move, histories, priced, liveFailed, retry } = usePositions(
    snapshot,
    purchases,
  );

  return (
    <>
      <PeaValue positions={positions} date={date} move={move} liveFailed={liveFailed} />
      <BuyCard
        positions={positions}
        market={market}
        exportDate={snapshot.date}
        onRecord={priced ? (bought, on, extra) => onRecord(positions, bought, on, extra) : undefined}
        onRetry={retry}
        undo={undo}
        onClose={onClose}
      />
      <PositionsList positions={positions} move={move} histories={histories} />
      <PurchasesCard purchases={purchases} onUndo={undo?.purchase ? undo.run : undefined} />
      <p className="text-sm text-muted-foreground">
        Parts relevées le {fmtDay(snapshot.date)}, hors espèces du PEA et gains déjà réalisés. Vous
        avez vendu ou acheté sans le noter ici ?{" "}
        <Link href="/reglages#positions" className="underline underline-offset-4">
          Importez un nouvel export
        </Link>
        .
      </p>
    </>
  );
}
