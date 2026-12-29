import type { PricePoint } from "../types/etf";

export interface MarketState {
  /** Date du dernier cours */
  date: string;
  /** Écart avec le plus haut d'un an (-0.05 = 5 % sous le plus haut) */
  fromHigh: number;
  /** Écart avec la moyenne des 200 dernières séances */
  fromAverage: number;
  /** Au-dessus de cette moyenne : haussier. En dessous : baissier. */
  mode: "haussier" | "baissier";
}

const YEAR = 252;
const AVERAGE = 200;

/** État du marché à partir de cours quotidiens. null si l'historique est trop court. */
export function getMarketState(prices: PricePoint[]): MarketState | null {
  if (prices.length < YEAR) return null;
  const last = prices[prices.length - 1];
  const closes = prices.slice(-YEAR).map((p) => p.close);
  const average = closes.slice(-AVERAGE).reduce((s, c) => s + c, 0) / AVERAGE;
  return {
    date: last.date,
    fromHigh: last.close / Math.max(...closes) - 1,
    fromAverage: last.close / average - 1,
    mode: last.close >= average ? "haussier" : "baissier",
  };
}
