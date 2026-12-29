/**
 * Éligibilité PEA réelle des ETFs cotés à Paris.
 *
 * Un ETF est éligible si Boursorama l'indique sur sa fiche, ou si Amundi le
 * déclare dans ses données produits. Le score par mots-clés de euronext.ts ne
 * sert que de secours, pour les ETFs dont aucune source n'a répondu.
 */

import { computePeaConfidence, type EuronextRawEtf } from "./euronext";
import { getBoursoUrl } from "./boursobank";

export interface PeaAssessment {
  confidence: number;
  reason: string;
  /** Aucune source n'a répondu : déduit du nom du fonds */
  estimated?: boolean;
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const CONCURRENCY = 10;
const CACHE_MS = 24 * 60 * 60 * 1000; // 24h, comme le catalogue

const AMUNDI_URL = "https://www.amundietf.fr/mapi/ProductAPI/getProductsData";

/** Fiche de la place de Paris, puis celle d'Amsterdam pour les fonds cotés sur les deux. */
function boursoUrls(ticker: string): string[] {
  const paris = getBoursoUrl(ticker);
  return [paris, paris.replace("/1rT", "/1rA")];
}

/** true / false selon la fiche, undefined si la fiche est absente ou illisible. */
async function fetchBoursoEligibility(
  etf: EuronextRawEtf,
): Promise<boolean | undefined> {
  for (const url of boursoUrls(etf.ticker)) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) continue;
      const html = await res.text();
      // Un même ticker peut désigner un autre fonds : l'ISIN doit correspondre.
      if (!html.includes(`"fv_code_isin":"${etf.isin}_`)) continue;
      const list = html.match(/"fv_eligibilite":\[([^\]]*)\]/)?.[1];
      if (list !== undefined) return list.includes('"PEA"');
    } catch {
      // Fiche injoignable : on essaie la suivante, sinon « inconnu ».
    }
  }
  return undefined;
}

/** ISIN des parts Amundi déclarées éligibles. Vide si Amundi est injoignable. */
async function fetchAmundiEligible(): Promise<Set<string>> {
  try {
    const res = await fetch(AMUNDI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify({
        context: {
          countryCode: "FRA",
          languageCode: "fr",
          userProfileName: "INSTIT",
        },
        characteristics: ["ISIN", "FUND_PEA"],
        productType: "PRODUCT",
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      products?: Array<{
        characteristics?: { ISIN?: string; FUND_PEA?: boolean | string };
      }>;
    };
    const eligible = new Set<string>();
    for (const { characteristics: c } of json.products ?? []) {
      if (c?.ISIN && String(c.FUND_PEA) === "true") eligible.add(c.ISIN);
    }
    return eligible;
  } catch (error) {
    console.warn("[PEA] Données Amundi indisponibles :", error);
    return new Set();
  }
}

async function loadAssessments(
  etfs: EuronextRawEtf[],
): Promise<Map<string, PeaAssessment>> {
  const amundi = await fetchAmundiEligible();
  const bourso = new Map<string, boolean>();

  const queue = etfs.filter((e) => e.ticker && !amundi.has(e.isin));
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      let etf: EuronextRawEtf | undefined;
      while ((etf = queue.shift())) {
        const eligible = await fetchBoursoEligibility(etf);
        if (eligible !== undefined) bourso.set(etf.isin, eligible);
      }
    }),
  );

  const result = new Map<string, PeaAssessment>();
  let fallback = 0;
  for (const etf of etfs) {
    if (amundi.has(etf.isin)) {
      result.set(etf.isin, { confidence: 100, reason: "Éligible PEA selon Amundi" });
    } else if (bourso.has(etf.isin)) {
      result.set(
        etf.isin,
        bourso.get(etf.isin)
          ? { confidence: 100, reason: "Éligible PEA selon Boursorama" }
          : { confidence: 0, reason: "Non éligible PEA selon Boursorama" },
      );
    } else {
      fallback++;
      const { confidence, reason } = computePeaConfidence(etf.name, etf.isin);
      result.set(etf.isin, {
        confidence,
        reason: `Estimation d'après le nom : ${reason}`,
        estimated: true,
      });
    }
  }

  console.info(
    `[PEA] ${amundi.size} parts éligibles chez Amundi, ${bourso.size} fiches Boursorama lues`,
  );
  if (fallback > 0) {
    console.warn(
      `[PEA] ${fallback}/${etfs.length} ETFs sans source : éligibilité estimée d'après le nom`,
    );
  } else {
    g.__peaAssessments = { data: result, timestamp: Date.now() };
  }
  return result;
}

const g = globalThis as unknown as {
  __peaAssessments?: {
    data: Map<string, PeaAssessment>;
    timestamp: number;
  } | null;
};

/** Éligibilité PEA par ISIN. Seul un relevé complet est gardé en cache. */
export async function assessPeaEligibility(
  etfs: EuronextRawEtf[],
): Promise<Map<string, PeaAssessment>> {
  const cached = g.__peaAssessments;
  if (
    cached &&
    Date.now() - cached.timestamp < CACHE_MS &&
    etfs.every((e) => cached.data.has(e.isin))
  ) {
    return cached.data;
  }
  return loadAssessments(etfs);
}
