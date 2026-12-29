/**
 * Indices proposés dans « Mon PEA » et ETF éligibles qui les suivent.
 * Deux ETF du même indice comptent ensemble dans la répartition : on peut garder
 * l'un et acheter l'autre s'il coûte moins cher.
 * Éligibilité PEA vérifiée sur les fiches Boursorama le 29/12/2026.
 */
export interface PeaEtf {
  isin: string;
  /** Symbole Euronext Paris */
  ticker: string;
  name: string;
  /** Frais annuels du fonds (0.002 = 0,20 %) */
  ter: number;
}

export interface PeaIndex {
  label: string;
  /** Nom de l'indice tel que le donne le catalogue */
  index: string;
  /** Le premier ETF porte la cible enregistrée pour l'indice */
  etfs: PeaEtf[];
}

export const PEA_INDICES: PeaIndex[] = [
  {
    label: "Monde (MSCI World)",
    index: "MSCI World",
    etfs: [
      { isin: "IE0002XZSHO1", ticker: "WPEA", name: "iShares MSCI World Swap PEA", ter: 0.002 },
      { isin: "FR001400U5Q4", ticker: "DCAM", name: "Amundi PEA Monde", ter: 0.002 },
      { isin: "LU1681043599", ticker: "CW8", name: "Amundi MSCI World Swap", ter: 0.0038 },
    ],
  },
  {
    label: "États-Unis (S&P 500)",
    index: "S&P 500",
    etfs: [
      { isin: "FR0011871128", ticker: "PSP5", name: "Amundi PEA S&P 500", ter: 0.0012 },
      { isin: "IE000DQLYVB9", ticker: "SPEA", name: "iShares S&P 500 Swap PEA", ter: 0.001 },
    ],
  },
  {
    label: "Pays émergents (MSCI Emerging)",
    index: "MSCI Emerging Markets",
    etfs: [{ isin: "FR0013412020", ticker: "PAEEM", name: "Amundi PEA Emergent", ter: 0.003 }],
  },
  {
    label: "Europe (STOXX Europe 600)",
    index: "STOXX Europe 600",
    etfs: [{ isin: "FR0011550193", ticker: "ETZ", name: "BNP Paribas Easy Stoxx Europe 600", ter: 0.0019 }],
  },
  {
    label: "États-Unis, levier x2",
    index: "MSCI USA Leveraged 2x",
    etfs: [{ isin: "FR0010755611", ticker: "CL2", name: "Amundi MSCI USA x2", ter: 0.005 }],
  },
];

/** Durée sur laquelle on compare courtage à l'achat et frais annuels */
const COMPARISON_YEARS = 10;

/** ETF le moins cher de l'indice, courtage compris. `buyFee` : courtage à l'achat (0.005 = 0,5 %). */
export function cheapestEtf<T extends { ter: number; buyFee: number }>(etfs: T[]): T | undefined {
  const cost = (e: T) => e.buyFee + e.ter * COMPARISON_YEARS;
  return etfs.reduce<T | undefined>((best, e) => (!best || cost(e) < cost(best) ? e : best), undefined);
}

const BY_ISIN = new Map(PEA_INDICES.flatMap((g) => g.etfs.map((e) => [e.isin, e])));

/** ETF de la liste vérifiée, par ISIN */
export const knownEtf = (isin: string): PeaEtf | undefined => BY_ISIN.get(isin);
