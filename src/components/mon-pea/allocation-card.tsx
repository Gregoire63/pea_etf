"use client";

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
import { DEFAULT_PORTFOLIO } from "@/lib/constants";
import { fmtSignedAmount, fmtWeight, shortName } from "@/lib/pea-format";
import { computeAllocation, type PeaTarget } from "@/lib/pea-holdings";

const DEFAULT_TARGET: PeaTarget = Object.fromEntries(
  DEFAULT_PORTFOLIO.holdings.map((h) => [h.isin, Math.round(h.allocation * 100)]),
);
const DEFAULT_NAMES = Object.fromEntries(DEFAULT_PORTFOLIO.holdings.map((h) => [h.isin, h.name]));

export function AllocationCard({ positions }: { positions: PeaPosition[] }) {
  const { value: target = DEFAULT_TARGET, save } = useLocalStore("pea_target", DEFAULT_TARGET);
  const rows = computeAllocation(positions, target, DEFAULT_NAMES);
  const targetTotal = rows.reduce((s, r) => s + r.target, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Répartition réelle et cible</CardTitle>
        <p className="text-sm text-muted-foreground">
          Modifiez la cible selon votre stratégie.
          <span className="hidden sm:inline">
            {" "}
            La barre montre le poids réel, le trait votre cible.
          </span>
        </p>
      </CardHeader>
      <CardContent className="space-y-3 max-sm:px-3">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Titre</TableHead>
              <TableHead className="hidden w-1/3 sm:table-cell">
                <span className="sr-only">Poids réel et cible</span>
              </TableHead>
              <TableHead className="text-right">Réel</TableHead>
              <TableHead className="text-right">Cible (%)</TableHead>
              <TableHead className="text-right">Écart</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((r) => (
              <TableRow key={r.isin}>
                <TableCell className="whitespace-normal font-medium" title={r.name}>
                  {shortName(r.name)}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <WeightBar weight={r.weight} target={r.target} />
                </TableCell>
                <TableCell className="text-right">{fmtWeight(r.weight)}</TableCell>
                <TableCell>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={r.target || ""}
                    placeholder="0"
                    aria-label={`Cible en % pour ${shortName(r.name)}`}
                    className="ml-auto h-9 w-16 text-right"
                    onChange={(e) => {
                      const value = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                      save({ ...target, [r.isin]: value });
                    }}
                  />
                </TableCell>
                <TableCell className="text-right">{fmtSignedAmount(r.gap)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-sm text-muted-foreground">
          {targetTotal === 100
            ? "Écart : montant détenu au-dessus (+) ou en dessous (-) de la cible."
            : `Vos cibles totalisent ${fmtWeight(targetTotal)} : ajustez-les pour arriver à 100 %.`}
        </p>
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
