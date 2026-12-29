"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useLocalStore } from "@/hooks/use-local-store";
import type { Envelope } from "@/lib/constants";
import { fmtWeight, shortName } from "@/lib/pea-format";
import { computeAllocation, type PeaTarget } from "@/lib/pea-holdings";
import {
  NO_TARGET_ETFS,
  TARGET_ETFS_KEY,
  TARGET_KEY,
  indicesWith,
  sameTarget,
  targetFromStrategy,
} from "@/lib/pea-target";
import type { StrategyEtf } from "@/lib/portfolio-strategy";
import type { BrokerId } from "@/types/broker";

/** Enregistre la répartition affichée comme cible de Mon PEA, seule page qui dit quoi acheter. */
export function SaveTarget({
  etfs,
  envelope,
  brokerId,
}: {
  etfs: StrategyEtf[];
  envelope: Envelope;
  brokerId?: BrokerId | null;
}) {
  const { value: saved, save: saveTarget } = useLocalStore<PeaTarget | null>(TARGET_KEY, null);
  const { value: savedEtfs = NO_TARGET_ETFS, save: saveEtfs } = useLocalStore(
    TARGET_ETFS_KEY,
    NO_TARGET_ETFS,
  );
  const [refused, setRefused] = useState(false);

  if (saved === undefined || etfs.length === 0) return null;

  if (envelope === "cto") {
    return (
      <p className="rounded-lg border bg-muted/30 p-4 text-sm">
        Mon PEA calcule vos achats pour un PEA seulement. Choisissez l&apos;enveloppe PEA pour y
        utiliser cette répartition.
      </p>
    );
  }

  const next = targetFromStrategy(etfs);
  const isCurrent = saved !== null && sameTarget(saved, next.target);
  const current = computeAllocation([], saved ?? {}, indicesWith(savedEtfs)).filter(
    (r) => r.target > 0,
  );

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
      <p className="font-medium">
        {isCurrent ? "Cette répartition est votre cible" : "Investir selon cette répartition"}
      </p>
      <p className="text-muted-foreground">
        Mon PEA vous dit quoi acheter, combien et quand pour suivre votre cible, en tenant compte
        des titres que vous détenez. Pour un même indice, il peut proposer un autre ETF
        qu&apos;ici s&apos;il coûte moins cher.
        {brokerId && brokerId !== "boursobank" && " Il compte les frais de BoursoBank."}
      </p>
      {!isCurrent && current.length > 0 && (
        <p>
          Elle remplacera votre cible actuelle :{" "}
          {current.map((r) => `${shortName(r.name)} ${fmtWeight(r.target)}`).join(", ")}.
        </p>
      )}
      {isCurrent ? (
        <Button size="sm" asChild>
          <Link href="/mon-pea">Voir quoi acheter</Link>
        </Button>
      ) : (
        <Button
          size="sm"
          onClick={() => setRefused(!(saveEtfs(next.extras) && saveTarget(next.target)))}
        >
          {current.length > 0 ? "Remplacer ma cible" : "En faire ma cible"}
        </Button>
      )}
      {refused && (
        <p role="alert" className="text-destructive">
          Votre navigateur refuse d&apos;enregistrer la cible (navigation privée ?).
        </p>
      )}
    </div>
  );
}
