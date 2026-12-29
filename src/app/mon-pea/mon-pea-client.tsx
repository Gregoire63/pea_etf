"use client";

import { useMemo, useState } from "react";
import { AllocationCard } from "@/components/mon-pea/allocation-card";
import { BuyCard } from "@/components/mon-pea/buy-card";
import { ChangesCard } from "@/components/mon-pea/changes-card";
import { DepositsCard } from "@/components/mon-pea/deposits-card";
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
import { fmtDay } from "@/lib/pea-format";
import type { MarketState } from "@/lib/market-state";
import { addSnapshot, type PeaSnapshot } from "@/lib/pea-holdings";

const NO_SNAPSHOTS: PeaSnapshot[] = [];
const NO_POSITIONS: PeaPosition[] = [];

export function MonPeaClient() {
  const { value: snapshots, save } = useLocalStore("pea_snapshots", NO_SNAPSHOTS);
  const market = useMarketState();

  if (!snapshots) {
    return <div className="h-48 animate-pulse rounded-xl bg-muted" />;
  }

  const latest = snapshots.at(-1);
  const importSnapshot = (added: PeaSnapshot) => save(addSnapshot(snapshots, added));

  if (!latest) {
    // Sans export, les achats sont calculés pour un PEA encore vide
    return (
      <div className="space-y-6">
        <ImportZone onImport={importSnapshot} />
        <BuyCard positions={NO_POSITIONS} market={market} />
        <MarketTiming market={market} />
        <AllocationCard positions={NO_POSITIONS} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PeaDashboard
        key={latest.date}
        snapshot={latest}
        previous={snapshots.at(-2)}
        market={market}
      />
      <ImportZone onImport={importSnapshot} compact />
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {snapshots.length === 1
            ? "1 export enregistré dans ce navigateur."
            : `${snapshots.length} exports enregistrés dans ce navigateur, depuis le ${fmtDay(snapshots[0].date)}.`}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (window.confirm("Effacer tous les exports enregistrés dans ce navigateur ?")) save(null);
          }}
        >
          Effacer mes exports
        </Button>
      </div>
    </div>
  );
}

function PeaDashboard({
  snapshot,
  previous,
  market,
}: {
  snapshot: PeaSnapshot;
  previous?: PeaSnapshot;
  market: MarketState | null;
}) {
  const histories = useHistories(snapshot);
  const positions = useMemo(
    () => [...snapshot.positions].sort((a, b) => b.amount - a.amount),
    [snapshot],
  );
  const [selectedIsin, setSelectedIsin] = useState(positions[0].isin);
  const selected = positions.find((p) => p.isin === selectedIsin) ?? positions[0];

  return (
    <>
      <BuyCard positions={positions} market={market} exportDate={snapshot.date} />
      <SummaryTiles snapshot={snapshot} histories={histories} />
      <MarketTiming market={market} />
      <AllocationCard positions={positions} />
      {previous && <ChangesCard before={previous} after={snapshot} />}
      <PositionsTable positions={positions} selectedIsin={selected.isin} onSelect={setSelectedIsin} />
      <PositionChart position={selected} prices={histories[selected.isin]} />
      <DepositsCard />
    </>
  );
}
