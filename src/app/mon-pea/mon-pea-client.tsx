"use client";

import Link from "next/link";
import { BuyCard } from "@/components/mon-pea/buy-card";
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
import { completeMonth, type PeaPlan, type PlannedPurchase } from "@/lib/pea-plan";

const NO_POSITIONS: PeaPosition[] = [];

/** De quoi annuler le dernier achat noté */
interface BeforePurchase {
  /** Date du relevé créé par cet achat : plus d'annulation si un autre l'a suivi */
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

  if (!snapshots) {
    return <div className="h-48 animate-pulse rounded-xl bg-muted" />;
  }

  const record = (positions: PeaPosition[], purchases: Purchase[], left: number) => {
    const now = new Date();
    if (!add({ date: now.toISOString(), positions: recordPurchases(positions, purchases) })) return;
    savePlan(completeMonth(plan, purchases, left, now));
    saveBefore({ recordedAt: now.toISOString(), snapshots, plan });
    window.scrollTo({ top: 0 });
  };
  const undo = () => {
    if (!before) return;
    save(before.snapshots.length > 0 ? before.snapshots : null);
    savePlan(before.plan);
    saveBefore(null);
  };
  const latest = snapshots.at(-1);

  if (!latest) {
    // Sans export, les achats sont calculés pour un PEA encore vide
    return (
      <>
        <ImportZone onImport={importExport} />
        <BuyCard
          positions={NO_POSITIONS}
          market={market}
          onRecord={(purchases, left) => record(NO_POSITIONS, purchases, left)}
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
      onUndo={before?.recordedAt === latest.date ? undo : undefined}
    />
  );
}

function PeaDashboard({
  snapshot,
  purchases,
  market,
  onRecord,
  onUndo,
}: {
  snapshot: PeaSnapshot;
  purchases: PlannedPurchase[];
  market: MarketState | null;
  onRecord: (positions: PeaPosition[], purchases: Purchase[], left: number) => void;
  onUndo?: () => void;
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
        onRecord={priced ? (bought, left) => onRecord(positions, bought, left) : undefined}
        onRetry={retry}
        onUndo={onUndo}
      />
      <PositionsList positions={positions} move={move} histories={histories} />
      <PurchasesCard purchases={purchases} />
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
