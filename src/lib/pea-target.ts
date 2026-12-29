import { DEFAULT_PORTFOLIO } from "./constants.ts";
import { PEA_INDICES, type PeaEtf, type PeaIndex } from "./pea-etfs.ts";
import type { PeaTarget } from "./pea-holdings";
import type { StrategyEtf } from "./portfolio-strategy";

/** Clé du navigateur où la cible choisie est enregistrée */
export const TARGET_KEY = "pea_target";
/** Clé du navigateur où sont décrits les ETF de la cible absents de PEA_INDICES */
export const TARGET_ETFS_KEY = "pea_target_etfs";
/** Dernier ordre affiché avant de quitter l'app. Pas dans la sauvegarde : il ne vaut que sur l'appareil. */
export const SHOWN_ORDER_KEY = "pea_shown_order";

/** Cible proposée tant que l'utilisateur n'a pas choisi la sienne */
export const DEFAULT_TARGET: PeaTarget = Object.fromEntries(
  DEFAULT_PORTFOLIO.holdings.map((h) => [h.isin, Math.round(h.allocation * 100)]),
);

/** ETF visé mais absent de PEA_INDICES : son éligibilité n'a pas été vérifiée à la main. */
export interface TargetEtf extends Pick<PeaEtf, "isin" | "ticker" | "name"> {
  /** Indice suivi */
  index: string;
}

export const NO_TARGET_ETFS: TargetEtf[] = [];

const normalize = (index: string) => index.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Traduit une répartition de Portfolio en cible par indice, celle que lit Mon PEA.
 * Un ETF d'un indice connu renforce la ligne de cet indice, même s'il n'est pas dans la liste.
 */
export function targetFromStrategy(
  etfs: Pick<StrategyEtf, "isin" | "ticker" | "shortName" | "index" | "weight">[],
): { target: PeaTarget; extras: TargetEtf[] } {
  const target: PeaTarget = {};
  const extras: TargetEtf[] = [];

  for (const { isin, ticker, shortName, index, weight } of etfs) {
    const known =
      PEA_INDICES.find((g) => g.etfs.some((e) => e.isin === isin)) ??
      PEA_INDICES.find((g) => normalize(g.index) === normalize(index));
    const key = known ? known.etfs[0].isin : isin;
    target[key] = (target[key] ?? 0) + weight;
    // Portfolio utilise les symboles Yahoo (HLT.PA), BoursoBank ceux d'Euronext (HLT)
    if (!known) extras.push({ isin, ticker: ticker.split(".")[0], name: shortName, index });
  }
  return { target, extras };
}

/** Indices de Mon PEA, complétés par les ETF propres à la cible. */
export function indicesWith(extras: TargetEtf[]): PeaIndex[] {
  return [
    ...PEA_INDICES,
    ...extras.map(({ isin, ticker, name, index }) => ({
      label: `${index} (${ticker})`,
      index,
      // Seul ETF de sa ligne : ses frais annuels ne servent à aucune comparaison
      etfs: [{ isin, ticker, name, ter: 0 }],
    })),
  ];
}

/** Deux cibles identiques, lignes à zéro ignorées. */
export function sameTarget(a: PeaTarget, b: PeaTarget): boolean {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(
    (isin) => (a[isin] ?? 0) === (b[isin] ?? 0),
  );
}
