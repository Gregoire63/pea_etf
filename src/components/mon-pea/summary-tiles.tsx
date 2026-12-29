import { fmtAmount, fmtDay, fmtSignedAmount, fmtSignedRate, gainColor } from "@/lib/pea-format";
import type { PeaPosition } from "@/lib/boursobank-export";
import { computeTotals } from "@/lib/pea-holdings";

export function SummaryTiles({
  positions,
  date,
}: {
  positions: PeaPosition[];
  /** Jour des cours utilisés */
  date: string;
}) {
  const totals = computeTotals(positions);

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 gap-3 max-sm:[&>:first-child]:col-span-2 sm:grid-cols-3">
        <Tile label="Valeur des titres" value={fmtAmount(totals.amount)}>
          Aux cours du {fmtDay(date)}
        </Tile>
        <Tile label="Montant investi" value={fmtAmount(totals.cost)}>
          Prix de revient des titres détenus
        </Tile>
        <Tile
          label="Plus-value latente"
          value={fmtSignedAmount(totals.gain)}
          valueClassName={gainColor(totals.gain)}
        >
          {fmtSignedRate(totals.gainRate)} sur le montant investi
        </Tile>
      </div>
      <p className="text-sm text-muted-foreground">
        Les espèces du PEA et les gains déjà réalisés ne figurent pas dans l&apos;export.
      </p>
    </section>
  );
}

function Tile({
  label,
  value,
  valueClassName = "",
  children,
}: {
  label: string;
  value: string;
  valueClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${valueClassName}`}>{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{children}</div>
    </div>
  );
}
