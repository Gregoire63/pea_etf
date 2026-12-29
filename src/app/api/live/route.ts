import { NextResponse } from "next/server";
import { getLiveQuote, isTicker } from "@/lib/boursobank";

const MAX_TICKERS = 20;

/** Cours en temps réel des titres demandés : /api/live?tickers=CW8,DCAM */
export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("tickers") ?? "";
  const tickers = [...new Set(requested.split(","))].filter(isTicker).slice(0, MAX_TICKERS);
  if (tickers.length === 0) {
    return NextResponse.json({ error: "Aucun symbole valide" }, { status: 400 });
  }

  const quotes = await Promise.all(tickers.map(getLiveQuote));
  return NextResponse.json(Object.fromEntries(tickers.map((t, i) => [t, quotes[i]])), {
    headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30" },
  });
}
