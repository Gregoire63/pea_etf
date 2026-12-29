"use client";

import { AllocationCard } from "@/components/mon-pea/allocation-card";
import { BackupButton } from "@/components/mon-pea/backup-button";
import { DepositsCard } from "@/components/mon-pea/deposits-card";
import { ImportZone } from "@/components/mon-pea/import-zone";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocalStore } from "@/hooks/use-local-store";
import { usePlan } from "@/hooks/use-plan";
import { usePositions } from "@/hooks/use-positions";
import { BEFORE_PURCHASE_KEY, useSnapshots } from "@/hooks/use-snapshots";
import { fmtDay } from "@/lib/pea-format";
import type { PeaSnapshot } from "@/lib/pea-holdings";
import { SHOWN_ORDER_KEY } from "@/lib/pea-target";

export function ReglagesClient() {
  const { snapshots, save, importExport } = useSnapshots();
  const { plan, save: savePlan } = usePlan();
  const { save: saveShownOrder } = useLocalStore(SHOWN_ORDER_KEY, null);
  const { save: saveBefore } = useLocalStore(BEFORE_PURCHASE_KEY, null);

  if (!snapshots) {
    return <div className="h-48 animate-pulse rounded-xl bg-muted" />;
  }
  const latest = snapshots.at(-1);

  return (
    <>
      {latest ? <CurrentAllocation key={latest.date} snapshot={latest} /> : <AllocationCard positions={[]} />}

      <section id="positions" className="scroll-mt-20">
        <ImportZone onImport={importExport} compact={latest !== undefined} />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Mes données</h2>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Elles ne sont que sur cet appareil.{" "}
            {latest && `Dernières positions : ${fmtDay(latest.date)}. `}
            Sauvegardez-les dans un fichier pour les retrouver sur un autre : il se charge juste
            au-dessus.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <BackupButton />
          {latest && (
            <Button
              variant="outline"
              className="h-11 sm:h-9"
              onClick={() => {
                if (!window.confirm("Effacer vos positions et vos achats notés sur cet appareil ?")) return;
                saveShownOrder(null);
                saveBefore(null);
                savePlan({ ...plan, left: 0, done: undefined, purchases: [] });
                save(null);
              }}
            >
              Effacer mes positions
            </Button>
          )}
        </CardContent>
      </Card>

      <DepositsCard />

      <div className="flex items-center justify-between sm:hidden">
        <span>Thème clair ou sombre</span>
        <ThemeToggle />
      </div>
    </>
  );
}

function CurrentAllocation({ snapshot }: { snapshot: PeaSnapshot }) {
  const { plan } = usePlan();
  const { positions } = usePositions(snapshot, plan.purchases);
  return <AllocationCard positions={positions} />;
}
