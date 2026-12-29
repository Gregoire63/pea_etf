import type { PricePoint } from "../types/etf";
import type { PeaPosition } from "./boursobank-export";
import type { PeaIndex } from "./pea-etfs";

/** Contenu du PEA à une date donnée : un export importé. */
export interface PeaSnapshot {
  /** Date ISO de l'export */
  date: string;
  positions: PeaPosition[];
}

export interface PeaTotals {
  amount: number;
  cost: number;
  gain: number;
  /** Plus-value rapportée au montant investi (0.12 = +12 %) */
  gainRate: number;
}

/** Montant investi sur une ligne. Plus précis que quantité × prix de revient, tous deux arrondis dans l'export. */
export function positionCost(p: PeaPosition): number {
  return p.amount - p.gain;
}

export function computeTotals(positions: PeaPosition[]): PeaTotals {
  const amount = positions.reduce((s, p) => s + p.amount, 0);
  const gain = positions.reduce((s, p) => s + p.gain, 0);
  const cost = amount - gain;
  return { amount, cost, gain, gainRate: cost > 0 ? gain / cost : 0 };
}

/** Ajoute un export, en remplaçant celui du même jour s'il existe. */
export function addSnapshot(snapshots: PeaSnapshot[], added: PeaSnapshot): PeaSnapshot[] {
  const day = (s: PeaSnapshot) => new Date(s.date).toDateString();
  return [...snapshots.filter((s) => day(s) !== day(added)), added].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

/** Relevé que `added` remplacerait alors qu'il est plus récent : un achat noté depuis serait perdu. */
export function newerSameDay(snapshots: PeaSnapshot[], added: PeaSnapshot): PeaSnapshot | undefined {
  const day = (s: PeaSnapshot) => new Date(s.date).toDateString();
  return snapshots.find((s) => day(s) === day(added) && s.date > added.date);
}

export interface PeaChange {
  isin: string;
  name: string;
  /** Parts achetées (> 0) ou vendues (< 0) entre les deux exports */
  quantity: number;
  /** Prix moyen des achats, déduit de la hausse du montant investi. null pour une vente. */
  unitPrice: number | null;
}

/** Achats et ventes déduits de deux exports successifs. */
export function diffSnapshots(before: PeaSnapshot, after: PeaSnapshot): PeaChange[] {
  const previous = new Map(before.positions.map((p) => [p.isin, p]));
  const current = new Map(after.positions.map((p) => [p.isin, p]));
  const changes: PeaChange[] = [];

  for (const isin of new Set([...current.keys(), ...previous.keys()])) {
    const a = previous.get(isin);
    const b = current.get(isin);
    const quantity = (b?.quantity ?? 0) - (a?.quantity ?? 0);
    // Les quantités de l'export sont arrondies au centième
    if (Math.abs(quantity) < 0.015) continue;

    const costChange = (b ? positionCost(b) : 0) - (a ? positionCost(a) : 0);
    changes.push({
      isin,
      name: (b ?? a)!.name,
      quantity,
      unitPrice: quantity > 0 ? costChange / quantity : null,
    });
  }
  return changes;
}

/** Répartition cible : pourcentage par ISIN. */
export type PeaTarget = Record<string, number>;

export interface AllocationRow {
  /** ISIN qui porte la cible de la ligne */
  isin: string;
  /** Tous les ISIN comptés dans la ligne : les ETF d'un même indice vont ensemble */
  isins: string[];
  name: string;
  amount: number;
  /** Poids réel en % */
  weight: number;
  /** Poids cible en % */
  target: number;
  /** Montant actuel moins montant cible, en euros */
  gap: number;
}

/** Une ligne par indice connu, puis une par titre détenu ou visé hors de ces indices. */
export function computeAllocation(
  positions: PeaPosition[],
  target: PeaTarget,
  indices: PeaIndex[],
): AllocationRow[] {
  const total = positions.reduce((s, p) => s + p.amount, 0);
  const groups = indices.map((g) => ({ name: g.label, isins: g.etfs.map((e) => e.isin) }));
  const grouped = new Set(groups.flatMap((g) => g.isins));
  const others = positions
    .filter((p) => !grouped.has(p.isin))
    .map((p) => ({ name: p.name, isins: [p.isin] }));
  // Titre visé mais ni connu ni détenu, par exemple vendu depuis : sans sa ligne,
  // son poids manquerait dans le total sans explication
  const listed = new Set([...grouped, ...positions.map((p) => p.isin)]);
  const unknown = Object.keys(target)
    .filter((isin) => !listed.has(isin))
    .map((isin) => ({ name: isin, isins: [isin] }));

  return [...groups, ...others, ...unknown]
    .map(({ name, isins }) => {
      const amount = positions
        .filter((p) => isins.includes(p.isin))
        .reduce((s, p) => s + p.amount, 0);
      const targetWeight = isins.reduce((s, isin) => s + (target[isin] ?? 0), 0);
      return {
        isin: isins[0],
        isins,
        name,
        amount,
        weight: total > 0 ? (amount / total) * 100 : 0,
        target: targetWeight,
        gap: amount - (total * targetWeight) / 100,
      };
    })
    .sort((a, b) => b.amount - a.amount || b.target - a.target);
}

const DAY_MS = 86_400_000;

/**
 * Vérifie que l'historique trouvé par ISIN est bien celui du titre détenu :
 * son cours autour de la date de l'export doit être proche de celui de l'export.
 * Évite d'afficher une autre part ou une autre devise.
 */
export function historyMatches(
  position: PeaPosition,
  snapshotDate: string,
  prices: PricePoint[],
): boolean {
  const day = snapshotDate.slice(0, 10);
  const nearest = prices.filter((p) => p.date <= day).at(-1);
  if (!nearest) return false;
  if (Date.parse(day) - Date.parse(nearest.date) > 10 * DAY_MS) return false;
  return Math.abs(nearest.close / position.lastPrice - 1) <= 0.05;
}

/** Positions aux derniers cours connus. Un titre sans cours plus récent garde celui de l'export. */
export function revalue(
  snapshot: PeaSnapshot,
  histories: Record<string, PricePoint[] | null>,
): { positions: PeaPosition[]; date: string } {
  const exportDay = snapshot.date.slice(0, 10);
  let date = exportDay;

  const positions = snapshot.positions.map((p) => {
    const last = histories[p.isin]?.at(-1);
    if (!last || last.date <= exportDay) return p;
    if (last.date > date) date = last.date;
    const amount = p.amount * (last.close / p.lastPrice);
    return { ...p, lastPrice: last.close, amount, gain: amount - positionCost(p) };
  });
  return { positions, date };
}

export interface Purchase {
  isin: string;
  name: string;
  quantity: number;
  /** Prix payé pour une part */
  price: number;
  /** Cours actuel, pour valoriser une ligne pas encore détenue */
  quote: number;
  fee: number;
}

/**
 * Positions après des achats, sans attendre le prochain export. Le prix payé et le courtage
 * n'entrent que dans le prix de revient : la ligne garde son cours, sinon une faute de frappe
 * fausserait la valeur de toutes les parts.
 */
export function recordPurchases(positions: PeaPosition[], purchases: Purchase[]): PeaPosition[] {
  const next = new Map(positions.map((p) => [p.isin, p]));
  for (const { isin, name, quantity: bought, price, quote, fee } of purchases) {
    const held = next.get(isin);
    const quantity = (held?.quantity ?? 0) + bought;
    const cost = (held ? positionCost(held) : 0) + bought * price + fee;
    const lastPrice = held?.lastPrice ?? quote;
    const amount = quantity * lastPrice;
    next.set(isin, {
      isin,
      name: held?.name ?? name,
      quantity,
      buyingPrice: cost / quantity,
      lastPrice,
      amount,
      gain: amount - cost,
    });
  }
  return [...next.values()];
}
