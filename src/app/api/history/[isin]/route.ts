import { NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";
import type { PricePoint } from "@/types/etf";

const yf = new YahooFinance({ suppressNotices: ["yahooSurvey"] });

const YEARS = 5;

/**
 * Cours quotidiens en euros d'un titre, trouvé par son ISIN.
 * Contrairement à /api/etf/[isin], couvre aussi les fonds hors catalogue.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ isin: string }> },
) {
  const { isin } = await params;
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin)) {
    return NextResponse.json({ error: "ISIN invalide" }, { status: 400 });
  }

  try {
    const { quotes } = await yf.search(isin, { newsCount: 0 });
    const symbols = quotes.flatMap((q) =>
      "symbol" in q && typeof q.symbol === "string" ? [q.symbol] : [],
    );
    // Cotation parisienne d'abord : c'est celle des ordres passés chez BoursoBank
    const symbol = symbols.find((s) => s.endsWith(".PA")) ?? symbols[0];
    if (!symbol) {
      return NextResponse.json({ error: "Titre introuvable" }, { status: 404 });
    }

    const period1 = new Date();
    period1.setFullYear(period1.getFullYear() - YEARS);
    const chart = await yf.chart(symbol, { period1, interval: "1d" });
    if (chart.meta.currency !== "EUR") {
      return NextResponse.json({ error: "Aucun cours en euros" }, { status: 404 });
    }

    const prices: PricePoint[] = chart.quotes.flatMap((q) =>
      q.close ? [{ date: q.date.toISOString().slice(0, 10), close: q.close }] : [],
    );
    return NextResponse.json(
      { symbol, prices },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    console.error(`[History] ${isin} :`, error);
    return NextResponse.json({ error: "Cours indisponibles" }, { status: 502 });
  }
}
