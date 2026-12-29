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
import type { PeaPosition } from "@/lib/boursobank-export";
import { fmtDay, fmtPrice } from "@/lib/pea-format";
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

  if (prices === undefined) return <div className="h-[280px] animate-pulse rounded-lg bg-muted" />;
  if (visible.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Aucun historique de cours fiable pour ce titre.</p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-1" role="group" aria-label="Période affichée">
        {PERIODS.map((p) => (
          <Button
            key={p.months}
            variant={p.months === months ? "secondary" : "ghost"}
            className="h-11 sm:h-9"
            aria-pressed={p.months === months}
            onClick={() => setMonths(p.months)}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <PriceLine prices={visible} buyingPrice={position.buyingPrice} />
    </div>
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
