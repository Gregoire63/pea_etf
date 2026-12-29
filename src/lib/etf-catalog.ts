/**
 * Catalogue dynamique des ETF PEA.
 *
 * Le catalogue est construit automatiquement à partir de l'API Euronext (ETFs
 * cotés sur XPAR) enrichis par JustETF. Un cache globalThis 24h évite de
 * re-scraper à chaque requête.
 *
 * SEED_CATALOG (7 ETFs essentiels) sert uniquement de fallback si Euronext
 * est inaccessible.
 */

import { unstable_cache } from "next/cache";
import type { EtfCategory } from "@/types/etf";
import {
  fetchEuronextEtfs,
  detectCategory,
  mapReplication,
  mapDistribution,
} from "./euronext";
import { assessPeaEligibility } from "./pea-eligibility";
import { scrapeJustEtf, type JustEtfData } from "./justetf";
import { isPartial, PartialResult } from "./cache";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type BaseCatalogEntry = {
  isin: string;
  /** Nom donné par Euronext, utile quand Yahoo n'en a pas */
  name?: string;
  /** Ticker Yahoo Finance (ex: WPEA.PA) */
  yahooTicker: string;
  category: EtfCategory;
  /** Indice répliqué */
  index: string;
  /** TER de référence (fallback si Yahoo Finance n'a pas la donnée) */
  ter: number;
  distribution: "ACC" | "DIST";
  replication: "Physical" | "Synthetic";
  leveraged: boolean;
  leverageMultiplier?: number;
  /** Lu sur JustETF. Absent si la fiche n'a pas répondu : `ter` est alors une estimation. */
  justEtf?: Pick<JustEtfData, "ter" | "fundSizeEur">;
};

// ─────────────────────────────────────────────────────────────────────────────
// SEED_CATALOG — fallback si Euronext est inaccessible
// ETFs de FALLBACK_ETF (portfolio-strategy.ts), et DCAM que Mon PEA propose
// ─────────────────────────────────────────────────────────────────────────────

export const SEED_CATALOG: BaseCatalogEntry[] = [
  { isin: "IE0002XZSHO1", yahooTicker: "WPEA.PA",  category: "World",    index: "MSCI World",                   ter: 0.0020, distribution: "ACC",  replication: "Synthetic", leveraged: false },
  { isin: "FR001400U5Q4", yahooTicker: "DCAM.PA",  category: "World",    index: "MSCI World",                   ter: 0.0020, distribution: "ACC",  replication: "Synthetic", leveraged: false },
  { isin: "IE000DQLYVB9", yahooTicker: "SPEA.PA",  category: "US",       index: "S&P 500",                      ter: 0.0010, distribution: "ACC",  replication: "Synthetic", leveraged: false },
  { isin: "FR0011871128", yahooTicker: "PSP5.PA",  category: "US",       index: "S&P 500",                      ter: 0.0012, distribution: "ACC",  replication: "Synthetic", leveraged: false },
  { isin: "FR0011550193", yahooTicker: "ETZ.PA",   category: "Europe",   index: "STOXX Europe 600",             ter: 0.0019, distribution: "ACC",  replication: "Synthetic", leveraged: false },
  { isin: "LU1681047319", yahooTicker: "CD5.PA",   category: "Eurozone", index: "EURO STOXX 50",                ter: 0.0009, distribution: "DIST", replication: "Physical",  leveraged: false },
  { isin: "FR0013412020", yahooTicker: "PAEEM.PA", category: "Emerging", index: "MSCI Emerging Markets",        ter: 0.0030, distribution: "ACC",  replication: "Synthetic", leveraged: false },
  { isin: "FR0013411980", yahooTicker: "PTPXE.PA", category: "Japan",    index: "TOPIX",                        ter: 0.0020, distribution: "ACC",  replication: "Synthetic", leveraged: false },
  { isin: "LU1834986900", yahooTicker: "HLT.PA",   category: "Sector",   index: "STOXX Europe 600 Health Care", ter: 0.0030, distribution: "ACC",  replication: "Synthetic", leveraged: false },
];

// ─────────────────────────────────────────────────────────────────────────────
// Requêtes concurrentes (globalThis survit au HMR de Turbopack en dev)
// ─────────────────────────────────────────────────────────────────────────────

const g = globalThis as unknown as {
  __catalogPending?: Promise<CatalogState> | null;
  __catalogFailure?: { error: unknown; at: number } | null;
};

// ─────────────────────────────────────────────────────────────────────────────
// getCatalog() — point d'entrée unique
// ─────────────────────────────────────────────────────────────────────────────

/**
 * La construction prend 45 s : le résultat est gardé dans le cache de données
 * de Next, commun à toutes les instances et conservé d'un déploiement à l'autre.
 *
 * bind() : la clé du cache contient le code compilé de la fonction, différent
 * dans chaque page. Une fonction liée donne toujours la même clé. Changer le
 * numéro si la forme des données change.
 */
const loadCatalog = unstable_cache(
  buildUnlessJustFailed.bind(null),
  ["etf-catalog-2"],
  { revalidate: 24 * 60 * 60 },
);

const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;

/** Après un échec, attend une heure : insister prolongerait le blocage d'une source. */
async function buildUnlessJustFailed(): Promise<BaseCatalogEntry[]> {
  const failure = g.__catalogFailure;
  if (failure && Date.now() - failure.at < RETRY_AFTER_FAILURE_MS) throw failure.error;
  try {
    const catalog = await buildCatalogFromDiscovery();
    g.__catalogFailure = null;
    return catalog;
  } catch (error) {
    g.__catalogFailure = { error, at: Date.now() };
    throw error;
  }
}

export interface CatalogState {
  catalog: BaseCatalogEntry[];
  /** Ce qui manque quand une source est en panne et qu'aucun catalogue complet n'est gardé */
  problem: string | null;
}

export async function getCatalog(): Promise<BaseCatalogEntry[]> {
  return (await getCatalogState()).catalog;
}

export async function getCatalogState(): Promise<CatalogState> {
  if (!g.__catalogPending) {
    g.__catalogPending = loadCatalog()
      .then((catalog): CatalogState => ({ catalog, problem: null }))
      .catch((error): CatalogState => {
        if (isPartial(error)) {
          console.warn(`[Catalog] ${error.message}`);
          return { catalog: error.value as BaseCatalogEntry[], problem: error.message };
        }
        console.error("[Catalog] Construction impossible, catalogue de secours :", error);
        return { catalog: SEED_CATALOG, problem: "Catalogue de secours" };
      })
      .finally(() => {
        g.__catalogPending = null;
      });
  }

  return g.__catalogPending;
}

// ─────────────────────────────────────────────────────────────────────────────
// buildCatalogFromDiscovery() — construction depuis Euronext + JustETF
// ─────────────────────────────────────────────────────────────────────────────

const JUSTETF_BATCH = 12;
const JUSTETF_DELAY = 400;
const JUSTETF_RETRY_DELAY = 5_000;

/** Lit les fiches par petits lots, puis redemande une fois celles qui ont échoué. */
async function readJustEtf(isins: string[]): Promise<Map<string, JustEtfData>> {
  const results = new Map<string, JustEtfData>();
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const failed = () => isins.filter((isin) => results.get(isin)?.error);

  const read = async (list: string[]) => {
    for (let i = 0; i < list.length; i += JUSTETF_BATCH) {
      if (i > 0) await pause(JUSTETF_DELAY);
      const batch = await Promise.all(list.slice(i, i + JUSTETF_BATCH).map(scrapeJustEtf));
      for (const data of batch) results.set(data.isin, data);
    }
  };

  await read(isins);
  if (failed().length > 0) {
    await pause(JUSTETF_RETRY_DELAY);
    await read(failed());
  }
  console.info(`[JustETF] ${isins.length - failed().length}/${isins.length} fiches lues`);
  return results;
}

async function buildCatalogFromDiscovery(): Promise<BaseCatalogEntry[]> {
  console.info("[Catalog] Construction dynamique depuis Euronext…");

  // 1. Récupérer tous les ETFs XPAR
  const euronextEtfs = await fetchEuronextEtfs();

  if (euronextEtfs.length === 0) {
    throw new Error("Euronext a retourné 0 ETF");
  }

  // 2. Garder les ETFs éligibles au PEA (Boursorama ou Amundi ; confiance >= 40
  //    d'après le nom si aucune source n'a répondu)
  //    detectCategory ne retourne plus null — les ETFs non reconnus
  //    reçoivent la catégorie "Other", ce qui permet d'inclure
  //    automatiquement tout futur ETF PEA sans modifier les patterns.
  const pea = await assessPeaEligibility(euronextEtfs);
  const seen = new Set<string>();
  const candidates = euronextEtfs
    .map((raw) => {
      const { category, index } = detectCategory(raw.name);
      const confidence = pea.get(raw.isin)?.confidence ?? 0;
      return { ...raw, category, index, confidence };
    })
    .filter((e) => {
      if (e.confidence < 40) return false;
      if (seen.has(e.isin)) return false;
      seen.add(e.isin);
      return true;
    });

  if (candidates.length === 0) {
    throw new Error("Aucun ETF éligible au PEA trouvé");
  }

  console.info(
    `[Catalog] ${candidates.length} ETFs éligibles PEA — enrichissement JustETF…`,
  );

  // 3. Compléter avec JustETF (TER, encours, distribution, réplication)
  const catalog: BaseCatalogEntry[] = [];
  const justEtf = await readJustEtf(candidates.map((c) => c.isin));

  for (const c of candidates) {
    if (!c.ticker) continue;
    const jtf = justEtf.get(c.isin);
    const isLeveraged = c.category === "Leveraged";

    catalog.push({
      isin: c.isin,
      name: c.name,
      yahooTicker: `${c.ticker}.PA`,
      category: c.category,
      index: c.index ?? c.name,
      ter: jtf?.ter ?? SEED_CATALOG.find((s) => s.isin === c.isin)?.ter ?? 0.003,
      distribution: mapDistribution(jtf?.distribution ?? c.name),
      replication: mapReplication(jtf?.replication),
      leveraged: isLeveraged,
      // « (2x) », ou « (-1x) » pour un fonds inverse
      ...(isLeveraged
        ? { leverageMultiplier: Number(c.name.match(/\((-?\d)x\)/i)?.[1] ?? 2) }
        : {}),
      justEtf: { ter: jtf?.ter, fundSizeEur: jtf?.fundSizeEur },
    });
  }

  // 4. Fusionner avec SEED_CATALOG : garantir que les ETFs essentiels
  //    sont toujours présents même si Euronext/JustETF les a ratés.
  const catalogIsins = new Set(catalog.map((e) => e.isin));
  let seedAdded = 0;
  for (const seed of SEED_CATALOG) {
    if (!catalogIsins.has(seed.isin)) {
      catalog.push(seed);
      seedAdded++;
    }
  }
  if (seedAdded > 0) {
    console.info(`[Catalog] +${seedAdded} ETFs essentiels ajoutés depuis SEED_CATALOG`);
  }

  console.info(`[Catalog] Catalogue dynamique construit : ${catalog.length} ETFs PEA`);

  const estimated = euronextEtfs.filter((e) => pea.get(e.isin)?.estimated).length;
  if (estimated > euronextEtfs.length * 0.05) {
    throw new PartialResult(catalog, `Éligibilité estimée pour ${estimated}/${euronextEtfs.length} ETF`);
  }
  const withTer = catalog.filter((e) => e.justEtf?.ter !== undefined).length;
  if (withTer < catalog.length * 0.8) {
    throw new PartialResult(catalog, `Frais lus pour ${withTer}/${catalog.length} ETF seulement`);
  }
  return catalog;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Noms affichés. Yahoo coupe ses noms courts à 31 caractères et n'a parfois que le
 * symbole : on part du nom long, sinon de celui d'Euronext.
 */
export function etfNames(
  base: BaseCatalogEntry,
  quote: { longName?: string; shortName?: string } | null | undefined,
): { name: string; shortName: string } {
  const name =
    [quote?.longName, base.name, quote?.shortName].find(
      (n) => n && n !== base.yahooTicker && !/^\*\*\s*SEE\b/i.test(n),
    ) ?? base.yahooTicker;
  const shortName = name
    .replace(/^(?:Multi Units (?:Luxembourg|France)|Amundi Index Solutions)\s*-\s*/i, "")
    .replace(/[\s-]+(?:UCITS|ETF)\b.*$/i, "");
  return { name, shortName };
}

export function extractIssuer(name: string): string {
  if (/\biShares\b/i.test(name)) return "iShares";
  if (/\bAmundi\b/i.test(name)) return "Amundi";
  if (/\bBNP\b/i.test(name)) return "BNP Paribas";
  if (/\bLyxor\b/i.test(name)) return "Lyxor";
  if (/\bInvesco\b/i.test(name)) return "Invesco";
  if (/\bVanguard\b/i.test(name)) return "Vanguard";
  if (/\bXtrackers\b/i.test(name)) return "DWS";
  if (/\bSPDR\b/i.test(name)) return "SPDR";
  const firstWord = name.split(" ")[0];
  return firstWord ?? "—";
}
