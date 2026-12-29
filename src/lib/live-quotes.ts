import type { PeaPosition } from "./boursobank-export";
import { positionCost } from "./pea-holdings.ts";

export interface LiveQuote {
  isin?: string;
  price: number;
  previousClose: number;
  /** Dernier échange, heure de Paris : « 2026-12-29 17:35:26 » */
  at: string;
}

/** Cours en direct par ISIN. null : aucun pour ce titre. */
export type LiveQuotes = Record<string, LiveQuote | null>;

/**
 * Un ETF ne varie pas autant en une séance : au-delà, le cours lu est celui d'un autre titre,
 * ou les parts ont été divisées depuis le relevé.
 */
const MAX_DAY_MOVE = 0.25;

function usable({ isin, lastPrice }: PeaPosition, quotes: LiveQuotes): LiveQuote | null {
  const quote = quotes[isin];
  if (!quote || (quote.isin && quote.isin !== isin)) return null;
  const near = (reference: number) => Math.abs(quote.price / reference - 1) <= MAX_DAY_MOVE;
  return near(quote.previousClose) && near(lastPrice) ? quote : null;
}

/** Positions au cours en direct. Un titre sans cours en direct garde sa dernière valeur connue. */
export function applyLiveQuotes(positions: PeaPosition[], quotes: LiveQuotes): PeaPosition[] {
  return positions.map((p) => {
    const quote = usable(p, quotes);
    if (!quote) return p;
    const amount = p.amount * (quote.price / p.lastPrice);
    return { ...p, lastPrice: quote.price, amount, gain: amount - positionCost(p) };
  });
}

export interface DayMove {
  /** Séance concernée : AAAA-MM-JJ */
  day: string;
  /** Heure du dernier échange, à Paris : HH:MM */
  time: string;
  /** Gain ou perte de la séance, en euros */
  change: number;
  /** Variation par ISIN, en fraction */
  rates: Record<string, number>;
}

/**
 * Variation de la dernière séance. `boughtToday` : parts achetées ce jour-là et leur prix.
 * Leur variation part du prix payé, pas de la clôture de la veille. null sans cours en direct.
 */
export function computeDayMove(
  positions: PeaPosition[],
  quotes: LiveQuotes,
  boughtToday: { isin: string; quantity: number; price: number; date: string }[] = [],
): DayMove | null {
  const quoted = positions.flatMap((p) => {
    const quote = usable(p, quotes);
    return quote ? [{ p, quote }] : [];
  });
  if (quoted.length === 0) return null;

  const at = quoted.map(({ quote }) => quote.at).sort().at(-1)!;
  const day = at.slice(0, 10);
  let change = 0;
  const rates: Record<string, number> = {};

  for (const { p, quote } of quoted) {
    if (quote.at.slice(0, 10) !== day) continue; // pas encore échangé pendant cette séance
    rates[p.isin] = quote.price / quote.previousClose - 1;
    const news = boughtToday.filter((b) => b.isin === p.isin && b.date === day);
    const added = Math.min(p.quantity, news.reduce((s, b) => s + b.quantity, 0));
    change += (p.quantity - added) * (quote.price - quote.previousClose);
    for (const b of news) change += b.quantity * (quote.price - b.price);
  }
  return { day, time: at.slice(11, 16), change, rates };
}
