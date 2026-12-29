import type { Purchase } from "./pea-holdings";

/** Clé du navigateur où est gardé le plan d'achat mensuel */
export const PLAN_KEY = "pea_plan";

export interface PlannedPurchase extends Pick<Purchase, "isin" | "name" | "quantity" | "price" | "fee"> {
  /** Date ISO de l'enregistrement */
  date: string;
}

export interface PeaPlan {
  /** Versement mensuel */
  amount: number;
  /** Reste du dernier achat, ajouté au suivant */
  left: number;
  /** Dernier mois dont l'achat est fait : AAAA-MM */
  done?: string;
  /** Achats notés dans l'app, du plus ancien au plus récent */
  purchases: PlannedPurchase[];
}

export const NO_PLAN: PeaPlan = { amount: 0, left: 0, purchases: [] };

/** AAAA-MM, à l'heure de l'appareil */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Somme à investir ce mois-ci : le versement et le reste du mois d'avant. */
export function planBudget(plan: PeaPlan): number {
  return plan.amount > 0 ? plan.amount + plan.left : 0;
}

export function isMonthDone(plan: PeaPlan, now: Date): boolean {
  return plan.done === monthOf(now);
}

/** Achats notés pendant le mois de `now` */
export function purchasesOfMonth(plan: PeaPlan, now: Date): PlannedPurchase[] {
  return plan.purchases.filter((p) => monthOf(new Date(p.date)) === monthOf(now));
}

/** Plan après un achat. `left` : somme non dépensée, jamais négative si l'achat a dépassé la somme prévue. */
export function completeMonth(plan: PeaPlan, bought: Purchase[], left: number, now: Date): PeaPlan {
  return {
    ...plan,
    left: Math.max(0, left),
    done: monthOf(now),
    purchases: [
      ...plan.purchases,
      ...bought.map(({ isin, name, quantity, price, fee }) => ({
        date: now.toISOString(),
        isin,
        name,
        quantity,
        price,
        fee,
      })),
    ],
  };
}

export const purchaseTotal = (purchases: PlannedPurchase[]): number =>
  purchases.reduce((s, p) => s + p.quantity * p.price + p.fee, 0);
