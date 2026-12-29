import { NextResponse } from "next/server";
import { cleanTicker, clientOf, getLiveQuote } from "@/lib/boursobank";

const MAX_TICKERS = 20;

/** Cours en temps réel des titres demandés : /api/live?tickers=CW8,DCAM */
export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("tickers") ?? "";
  const tickers = [...new Set(requested.split(",").flatMap((t) => cleanTicker(t) ?? []))].slice(0, MAX_TICKERS);
  if (tickers.length === 0) {
    return NextResponse.json({ error: "Aucun symbole valide" }, { status: 400 });
  }

  const client = clientOf(request);
  const quotes = await Promise.all(tickers.map((t) => getLiveQuote(t, client)));
  return NextResponse.json(Object.fromEntries(tickers.map((t, i) => [t, quotes[i]])), {
    // Une réponse incomplète ne doit pas être servie aux autres visiteurs
    headers: {
      "Cache-Control": quotes.includes(null) ? "no-store" : "public, s-maxage=30, stale-while-revalidate=30",
    },
  });
}
