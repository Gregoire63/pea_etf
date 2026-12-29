"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PeaPosition } from "@/lib/boursobank-export";
import { fmtDay, fmtPrice, fmtSignedRate, shortName } from "@/lib/pea-format";
import type { PricePoint } from "@/types/etf";

const PERIODS = [
  { label: "6 mois", months: 6 },
  { label: "1 an", months: 12 },
  { label: "5 ans", months: 60 },
];

const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit" });

interface Props {
  position: PeaPosition;
  /** undefined : chargement en cours. null : cours indisponibles. */
  prices: PricePoint[] | null | undefined;
}

export function PositionChart({ position, prices }: Props) {
  const [months, setMonths] = useState(12);

  const visible = useMemo(() => {
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const from = start.toISOString().slice(0, 10);
    return prices?.filter((p) => p.date >= from) ?? [];
  }, [prices, months]);

  const gap = position.lastPrice / position.buyingPrice - 1;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div className="space-y-2">
          <CardTitle>{shortName(position.name)}</CardTitle>
          <p className="text-sm text-muted-foreground">
            Cours de l&apos;export : {fmtPrice(position.lastPrice)}, soit {fmtSignedRate(gap)} par
            rapport à votre prix de revient moyen.
          </p>
        </div>
        <div className="flex shrink-0 gap-1" role="group" aria-label="Période affichée">
          {PERIODS.map((p) => (
            <Button
              key={p.months}
              size="sm"
              variant={p.months === months ? "secondary" : "ghost"}
              aria-pressed={p.months === months}
              onClick={() => setMonths(p.months)}
            >
              {p.label}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {prices === undefined ? (
          <div className="h-[280px] animate-pulse rounded-lg bg-muted" />
        ) : visible.length === 0 ? (
          <p className="flex h-[280px] items-center justify-center text-center text-sm text-muted-foreground">
            Aucun historique de cours fiable pour ce titre.
          </p>
        ) : (
          <PriceLine prices={visible} buyingPrice={position.buyingPrice} />
        )}
      </CardContent>
    </Card>
  );
}

function PriceLine({ prices, buyingPrice }: { prices: PricePoint[]; buyingPrice: number }) {
  return (
    <div className="text-[#257de0] dark:text-[#338ced]">
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={prices} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => monthLabel.format(new Date(d))}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            stroke="var(--border)"
            tickLine={false}
            minTickGap={48}
          />
          <YAxis
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => fmtPrice(v)}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            width={64}
          />
          <Tooltip
            labelFormatter={(d) => fmtDay(String(d))}
            formatter={(v) => [fmtPrice(Number(v)), "Cours"]}
            contentStyle={{
              backgroundColor: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              color: "var(--card-foreground)",
              fontSize: 12,
            }}
            itemStyle={{ color: "var(--card-foreground)" }}
          />
          <ReferenceLine
            y={buyingPrice}
            ifOverflow="extendDomain"
            stroke="var(--muted-foreground)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            label={{
              value: `Prix de revient ${fmtPrice(buyingPrice)}`,
              position: "insideBottomRight",
              fill: "var(--muted-foreground)",
              fontSize: 12,
              // Liseré de la couleur du fond : reste lisible quand la courbe passe derrière
              stroke: "var(--card)",
              strokeWidth: 4,
              paintOrder: "stroke",
            }}
          />
          <Line
            dataKey="close"
            stroke="currentColor"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
