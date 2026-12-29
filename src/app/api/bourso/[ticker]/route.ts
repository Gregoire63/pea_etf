import { NextResponse } from "next/server";
import { cleanTicker, clientOf, mayReadPage, scrapeBoursobank } from "@/lib/boursobank";

// Cache in-mémoire : 5 minutes par ticker
const cache = new Map<string, { data: Awaited<ReturnType<typeof scrapeBoursobank>>; ts: number }>();
const CACHE_MS = 5 * 60 * 1000;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const ticker = cleanTicker((await params).ticker);
  if (!ticker) {
    return NextResponse.json({ error: "Symbole invalide" }, { status: 400 });
  }

  const cached = cache.get(ticker);
  if (cached && Date.now() - cached.ts < CACHE_MS) {
    return NextResponse.json(cached.data);
  }

  if (!mayReadPage(clientOf(request))) {
    return cached
      ? NextResponse.json(cached.data)
      : NextResponse.json({ error: "Trop de lectures, réessayez dans une minute" }, { status: 503 });
  }

  const data = await scrapeBoursobank(ticker);
  if (cache.size > 500) cache.clear();
  cache.set(ticker, { data, ts: Date.now() });
  return NextResponse.json(data);
}
