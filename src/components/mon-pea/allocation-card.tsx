"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLocalStore } from "@/hooks/use-local-store";
import type { PeaPosition } from "@/lib/boursobank-export";
import { fmtSignedAmount, fmtWeight, shortName } from "@/lib/pea-format";
import { computeAllocation, type AllocationRow } from "@/lib/pea-holdings";
import {
  DEFAULT_TARGET,
  NO_TARGET_ETFS,
  TARGET_ETFS_KEY,
  TARGET_KEY,
  indicesWith,
} from "@/lib/pea-target";

export function AllocationCard({ positions }: { positions: PeaPosition[] }) {
  const { value: target = DEFAULT_TARGET, save } = useLocalStore(TARGET_KEY, DEFAULT_TARGET);
  const { value: extras = NO_TARGET_ETFS } = useLocalStore(TARGET_ETFS_KEY, NO_TARGET_ETFS);
  const [showAll, setShowAll] = useState(false);
  const rows = computeAllocation(positions, target, indicesWith(extras));
  const unused = rows.filter((r) => r.amount === 0 && r.target === 0);
  const hasPositions = positions.length > 0;
  const targetTotal = rows.reduce((s, r) => s + r.target, 0);

  function setTarget(row: AllocationRow, value: number) {
    // La cible est portée par un seul ISIN de l'indice
    const next = { ...target };
    for (const isin of row.isins) delete next[isin];
    save({ ...next, [row.isin]: Math.min(100, Math.max(0, value || 0)) });
  }

  return (
    <Card id="cible" className="scroll-mt-20">
      <CardHeader>
        <CardTitle>
          <h2>{hasPositions ? "Répartition réelle et cible" : "Répartition cible"}</h2>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Modifiez la cible ici, ou partez d&apos;une répartition de{" "}
          <Link href="/portfolio" className="underline underline-offset-4">
            Portfolio
          </Link>
          .
          {hasPositions && (
            <span className="hidden sm:inline">
              {" "}
              La barre montre le poids réel, le trait votre cible.
            </span>
          )}
        </p>
      </CardHeader>
      <CardContent className="space-y-3 max-sm:px-3">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Titre</TableHead>
              {hasPositions && (
                <>
                  <TableHead className="hidden w-1/3 sm:table-cell">
                    <span className="sr-only">Poids réel et cible</span>
                  </TableHead>
                  <TableHead className="text-right">Réel</TableHead>
                </>
              )}
              <TableHead className="text-right">Cible (%)</TableHead>
              {hasPositions && <TableHead className="text-right">Écart</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {(showAll ? rows : rows.filter((r) => !unused.includes(r))).map((r) => (
              <TableRow key={r.isin}>
                <TableCell className="whitespace-normal font-medium" title={r.name}>
                  {shortName(r.name)}
                </TableCell>
                {hasPositions && (
                  <>
                    <TableCell className="hidden sm:table-cell">
                      <WeightBar weight={r.weight} target={r.target} />
                    </TableCell>
                    <TableCell className="text-right">{fmtWeight(r.weight)}</TableCell>
                  </>
                )}
                <TableCell>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={r.target || ""}
                    placeholder="0"
                    aria-label={`Cible en % pour ${shortName(r.name)}`}
                    className="ml-auto h-9 w-16 text-right"
                    onChange={(e) => setTarget(r, Number(e.target.value))}
                  />
                </TableCell>
                {hasPositions && (
                  <TableCell className="text-right">{fmtSignedAmount(r.gap)}</TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!showAll && unused.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setShowAll(true)}>
            Ajouter un autre indice
          </Button>
        )}
        {(targetTotal !== 100 || hasPositions) && (
          <p className="text-sm text-muted-foreground">
            {targetTotal === 100
              ? "Écart : montant détenu au-dessus (+) ou en dessous (-) de la cible."
              : `Vos cibles totalisent ${fmtWeight(targetTotal)} : ajustez-les pour arriver à 100 %.`}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function WeightBar({ weight, target }: { weight: number; target: number }) {
  return (
    <div className="relative h-5" aria-hidden>
      <div
        className="absolute inset-y-1 left-0 rounded-r-[4px] bg-[#257de0] dark:bg-[#338ced]"
        style={{ width: `${weight}%` }}
      />
      {target > 0 && (
        <div
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground ring-2 ring-card"
          style={{ left: `${target}%` }}
        />
      )}
    </div>
  );
}
