import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAllEtfsRanked, RANKING_MAX_AGE_S } from "@/lib/etf-data";
import { clearCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const CRON_SECRET = process.env.CRON_SECRET;

function isAuthorized(request: Request): boolean {
  if (!CRON_SECRET) return true; // no secret configured → allow (dev)
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${CRON_SECRET}`;
}

/**
 * Un classement trop vieux est recalculé en arrière-plan dès qu'on le lit.
 * Les pages ne sont périmées que dans ce cas : le nouveau classement est alors
 * écrit après, et la visite suivante le lit sans attendre le calcul.
 */
export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    clearCache();
    const etfs = await getAllEtfsRanked();
    const lastUpdated = etfs[0]?.lastUpdated ?? null;
    const refreshing =
      lastUpdated !== null &&
      Date.now() - Date.parse(lastUpdated) > RANKING_MAX_AGE_S * 1000;

    if (refreshing) {
      for (const path of ["/", "/compare", "/portfolio"]) revalidatePath(path);
    }

    return NextResponse.json({ success: true, count: etfs.length, lastUpdated, refreshing });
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
