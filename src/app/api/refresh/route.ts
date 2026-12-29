import { NextResponse } from "next/server";
import { getCatalogState } from "@/lib/etf-catalog";
import { getAllEtfsRanked, rankingAgeMs } from "@/lib/etf-data";
import { clearCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const CRON_SECRET = process.env.CRON_SECRET;

/** Deux jours sans nouveau classement : une source est en panne, la tâche doit le signaler. */
const TOO_OLD_MS = 36 * 60 * 60 * 1000;

function isAuthorized(request: Request): boolean {
  if (!CRON_SECRET) return true; // no secret configured → allow (dev)
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${CRON_SECRET}`;
}

/** Lire un catalogue ou un classement trop vieux suffit à le recalculer en arrière-plan. */
export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    clearCache();
    const { problem } = await getCatalogState(); // lu ici, il est renouvelé jusqu'au bout même après la réponse
    const etfs = await getAllEtfsRanked();
    const lastUpdated = etfs[0]?.lastUpdated ?? null;

    if (problem || rankingAgeMs(etfs) > TOO_OLD_MS) {
      console.error(`[Refresh] ${problem ?? "Classement trop vieux"}, dernier : ${lastUpdated}`);
      return NextResponse.json({ error: "Incomplete data", problem, lastUpdated }, { status: 500 });
    }
    return NextResponse.json({ success: true, count: etfs.length, lastUpdated });
  } catch (error) {
    console.error("Error refreshing ETF data:", error);
    return NextResponse.json(
      { error: "Failed to refresh data" },
      { status: 500 }
    );
  }
}

// Vercel Cron calls GET
export async function GET(request: Request) {
  return POST(request);
}
