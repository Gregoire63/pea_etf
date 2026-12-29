"use client";

import { useMemo, useState } from "react";
import { AllocationCard } from "@/components/mon-pea/allocation-card";
import { BuyCard } from "@/components/mon-pea/buy-card";
import { ChangesCard } from "@/components/mon-pea/changes-card";
import { DepositsCard } from "@/components/mon-pea/deposits-card";
import { BackupButton } from "@/components/mon-pea/backup-button";
import { ImportZone } from "@/components/mon-pea/import-zone";
import { MarketTiming } from "@/components/mon-pea/market-timing";
import { PositionChart } from "@/components/mon-pea/position-chart";
import { PositionsTable } from "@/components/mon-pea/positions-table";
import { SummaryTiles } from "@/components/mon-pea/summary-tiles";
import { Button } from "@/components/ui/button";
import { useHistories } from "@/hooks/use-histories";
import { useLocalStore } from "@/hooks/use-local-store";
import { useMarketState } from "@/hooks/use-market-state";
import type { PeaPosition } from "@/lib/boursobank-export";
import { fmtDay, fmtPrice, fmtShares, fmtTime } from "@/lib/pea-format";
import { SHOWN_ORDER_KEY } from "@/lib/pea-target";
import type { MarketState } from "@/lib/market-state";
import {
  addSnapshot,
  newerSameDay,
  recordPurchases,
  revalue,
  type PeaSnapshot,
  type Purchase,
} from "@/lib/pea-holdings";

const NO_SNAPSHOTS: PeaSnapshot[] = [];
const NO_POSITIONS: PeaPosition[] = [];

interface Recorded {
  purchases: Purchase[];
  left: number;
  /** État d'avant, pour annuler */
  snapshots: PeaSnapshot[];
  budget: number;
}

export function MonPeaClient() {
  const { value: snapshots, save } = useLocalStore("pea_snapshots", NO_SNAPSHOTS);
  const { value: budget = 0, save: saveBudget } = useLocalStore<number>("pea_budget", 0);
  const { save: saveShownOrder } = useLocalStore(SHOWN_ORDER_KEY, null);
  const [recorded, setRecorded] = useState<Recorded | null>(null);
  const market = useMarketState();

  if (!snapshots) {
    return <div className="h-48 animate-pulse rounded-xl bg-muted" />;
  }

  const latest = snapshots.at(-1);
  const importSnapshot = (added: PeaSnapshot) => {
    // Demande au navigateur de ne pas effacer ces données s'il manque de place
    void navigator.storage?.persist?.();
    setRecorded(null);
    return save(addSnapshot(snapshots, added));
  };
  const importExport = (added: PeaSnapshot) => {
    const newer = newerSameDay(snapshots, added);
    if (
      newer &&
      !window.confirm(
        `Cet export est plus ancien que vos positions enregistrées à ${fmtTime(newer.date)}. Les remplacer ? Un achat noté depuis serait perdu.`,
      )
    ) {
      return true;
    }
    return importSnapshot(added);
  };
  const record = (positions: PeaPosition[], purchases: Purchase[], left: number) => {
    const added = {
      date: new Date().toISOString(),
      positions: recordPurchases(positions, purchases),
    };
    if (!importSnapshot(added)) return;
    saveBudget(null);
    setRecorded({ purchases, left, snapshots, budget });
    window.scrollTo({ top: 0 });
  };
  const undo = () => {
    if (!recorded) return;
    save(recorded.snapshots.length > 0 ? recorded.snapshots : null);
    saveBudget(recorded.budget);
    setRecorded(null);
  };

  if (!latest) {
    // Sans export, les achats sont calculés pour un PEA encore vide
    return (
      <div className="space-y-6">
        <ImportZone onImport={importExport} />
        <BuyCard
          positions={NO_POSITIONS}
          market={market}
          onRecord={(purchases, left) => record(NO_POSITIONS, purchases, left)}
        />
        <MarketTiming market={market} />
        <AllocationCard positions={NO_POSITIONS} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {recorded && <RecordedNotice recorded={recorded} onUndo={undo} />}
      <PeaDashboard
        key={latest.date}
        snapshot={latest}
        previous={snapshots.at(-2)}
        market={market}
        onRecord={record}
      />
      <ImportZone onImport={importExport} compact />
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {snapshots.length === 1
            ? "1 relevé enregistré sur cet appareil."
            : `${snapshots.length} relevés enregistrés sur cet appareil, depuis le ${fmtDay(snapshots[0].date)}.`}{" "}
          La sauvegarde sert à les retrouver sur un autre.
        </span>
        <div className="flex flex-wrap gap-2">
          <BackupButton />
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (!window.confirm("Effacer toutes vos positions enregistrées sur cet appareil ?")) return;
              setRecorded(null);
              saveShownOrder(null);
              save(null);
            }}
          >
            Effacer mes positions
          </Button>
        </div>
      </div>
    </div>
  );
}

function RecordedNotice({
  recorded: { purchases, left },
  onUndo,
}: {
  recorded: Recorded;
  onUndo: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm"
    >
      <p>
        <strong>Achat enregistré :</strong>{" "}
        {purchases.map((p) => `${fmtShares(p.quantity)} de ${p.name}`).join(", ")}.{" "}
        {left >= 1 && `Il reste ${fmtPrice(left)}, à ajouter à votre prochain versement.`}
      </p>
      <Button variant="outline" size="sm" onClick={onUndo}>
        Annuler
      </Button>
    </div>
  );
}

function PeaDashboard({
  snapshot,
  previous,
  market,
  onRecord,
}: {
  snapshot: PeaSnapshot;
  previous?: PeaSnapshot;
  market: MarketState | null;
  onRecord: (positions: PeaPosition[], purchases: Purchase[], left: number) => void;
}) {
  const { histories, failed, retry } = useHistories(snapshot);
  const { positions, date } = useMemo(() => {
    const latest = revalue(snapshot, histories);
    return { ...latest, positions: latest.positions.toSorted((a, b) => b.amount - a.amount) };
  }, [snapshot, histories]);
  // Un achat est ajouté aux positions réévaluées : il faut donc tous les cours
  const priced = snapshot.positions.every((p) => p.isin in histories);
  const [selectedIsin, setSelectedIsin] = useState(positions[0].isin);
  const selected = positions.find((p) => p.isin === selectedIsin) ?? positions[0];

  return (
    <>
      <BuyCard
        positions={positions}
        market={market}
        exportDate={snapshot.date}
        onRecord={
          priced ? (purchases, left) => onRecord(positions, purchases, left) : undefined
        }
        onRetry={failed ? retry : undefined}
      />
      <SummaryTiles positions={positions} date={date} />
      <MarketTiming market={market} />
      <AllocationCard positions={positions} />
      {previous && <ChangesCard before={previous} after={snapshot} />}
      <PositionsTable positions={positions} selectedIsin={selected.isin} onSelect={setSelectedIsin} />
      <PositionChart position={selected} prices={histories[selected.isin]} />
      <DepositsCard />
    </>
  );
}
