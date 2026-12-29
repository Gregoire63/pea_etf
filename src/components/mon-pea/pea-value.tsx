import type { PeaPosition } from "@/lib/boursobank-export";
import type { DayMove } from "@/lib/live-quotes";
import { isMarketOpen, parisDay } from "@/lib/market-hours";
import {
  fmtAmount,
  fmtClock,
  fmtDay,
  fmtDayRate,
  fmtSignedAmount,
  fmtSignedRate,
  fmtWeekday,
  gainColor,
  titleName,
} from "@/lib/pea-format";
import { computeTotals } from "@/lib/pea-holdings";

/** Combien vaut le PEA, combien il a pris aujourd'hui et depuis les achats. */
export function PeaValue({
  positions,
  date,
  move,
  liveFailed,
}: {
  positions: PeaPosition[];
  /** Jour des cours utilisés faute de direct */
  date: string;
  move: DayMove | null;
  liveFailed: boolean;
}) {
  const totals = computeTotals(positions);
  const today = move?.day === parisDay(new Date());
  const open = isMarketOpen();
  const live = today && open && !liveFailed;
  const status = liveFailed ? "Direct interrompu" : open ? "Pas encore d'échange" : "Bourse fermée";
  const without = move ? positions.filter((p) => !(p.isin in move.rates)) : [];

  return (
    <section aria-label="Valeur du PEA" className="space-y-2">
      <p className="text-sm text-muted-foreground">Valeur de vos titres</p>
      <p className="text-4xl font-semibold tracking-tight tabular-nums">{fmtAmount(totals.amount)}</p>
      <dl className="space-y-1 tabular-nums">
        {move && (
          <div className="flex flex-wrap gap-x-2">
            <dt className="order-2 text-muted-foreground">{today ? "aujourd'hui" : fmtWeekday(move.day)}</dt>
            <dd className={`font-medium ${gainColor(move.change)}`}>
              {fmtSignedAmount(move.change)} ({fmtDayRate(move.change / (totals.amount - move.change))})
            </dd>
          </div>
        )}
        <div className="flex flex-wrap gap-x-2">
          <dt className="order-2 text-muted-foreground">depuis vos achats</dt>
          <dd className={`font-medium ${gainColor(totals.gain)}`}>
            {fmtSignedAmount(totals.gain)} ({fmtSignedRate(totals.gainRate)})
          </dd>
        </div>
      </dl>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        {live && <span aria-hidden className="size-2 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />}
        {live
          ? `En direct, dernier échange à ${fmtClock(move.time)}`
          : move
            ? `${status}, cours ${today ? "d'aujourd'hui" : `du ${fmtDay(move.day)}`} à ${fmtClock(move.time)}`
            : `Cours du ${fmtDay(date)}`}
      </p>
      {without.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Sans cours en direct, à leur dernière valeur connue : {without.map(titleName).join(", ")}.
        </p>
      )}
    </section>
  );
}
