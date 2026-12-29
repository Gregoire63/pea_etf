"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { PositionChart } from "@/components/mon-pea/position-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Histories } from "@/hooks/use-histories";
import type { PeaPosition } from "@/lib/boursobank-export";
import type { DayMove } from "@/lib/live-quotes";
import {
  fmtAmount,
  fmtDayRate,
  fmtPrice,
  fmtShares,
  fmtSignedAmount,
  fmtSignedRate,
  gainColor,
  titleName,
} from "@/lib/pea-format";
import { positionCost } from "@/lib/pea-holdings";
import { cn } from "@/lib/utils";

/** Un titre par ligne : sa valeur, sa séance, sa plus-value. Toucher la ligne montre sa courbe. */
export function PositionsList({
  positions,
  move,
  histories,
}: {
  positions: PeaPosition[];
  move: DayMove | null;
  histories: Histories;
}) {
  const [opened, setOpened] = useState<string | null>(null);

  return (
    <Card className="gap-2 pb-2 max-sm:gap-2 max-sm:pb-2">
      <CardHeader>
        <CardTitle>
          <h2>Mes titres</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="px-0 max-sm:px-0">
        <ul className="divide-y">
          {positions.map((p) => {
            const open = p.isin === opened;
            const rate = move?.rates[p.isin];
            return (
              <li key={p.isin}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpened(open ? null : p.isin)}
                  className="flex w-full cursor-pointer items-center gap-3 px-6 py-3 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset max-sm:px-4"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{titleName(p)}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      {fmtPrice(p.lastPrice)}
                      {rate !== undefined && (
                        <span className={gainColor(rate)}> {fmtDayRate(rate)}</span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block font-medium">{fmtAmount(p.amount)}</span>
                    <span className={`block text-sm ${gainColor(p.gain)}`}>
                      {fmtSignedAmount(p.gain)} ({fmtSignedRate(p.gain / positionCost(p))})
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn("size-4 shrink-0 text-muted-foreground", open && "rotate-180")}
                  />
                </button>
                {open && (
                  <div className="space-y-4 px-6 pt-1 pb-4 max-sm:px-4">
                    <p className="text-sm text-muted-foreground">
                      {fmtShares(p.quantity)}, achetées {fmtPrice(p.buyingPrice)} en moyenne.
                    </p>
                    <PositionChart position={p} prices={histories[p.isin]} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
