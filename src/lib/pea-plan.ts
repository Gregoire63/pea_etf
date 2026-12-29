import type { Purchase } from "./pea-holdings";

/** Clé du navigateur où est gardé le plan d'achat mensuel */
export const PLAN_KEY = "pea_plan";

export interface PlannedPurchase extends Pick<Purchase, "isin" | "name" | "quantity" | "price" | "fee"> {
  /** Date ISO de l'achat */
  date: string;
}

export interface PeaPlan {
  /** Versement mensuel */
  amount: number;
  /** Somme déjà sur le PEA et pas encore investie */
  left: number;
  /** Dernier mois soldé : AAAA-MM. Les versements suivants restent à investir. */
  done?: string;
  /** Achats notés dans l'app, du plus ancien au plus récent */
  purchases: PlannedPurchase[];
}

export const NO_PLAN: PeaPlan = { amount: 0, left: 0, purchases: [] };

/** AAAA-MM, à l'heure de l'appareil */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const previousMonth = (now: Date) => monthOf(new Date(now.getFullYear(), now.getMonth() - 1, 1));

const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5));

/** Mois passés sans achat, dont le versement attend toujours */
export function missedMonths(plan: PeaPlan, now: Date): number {
  return plan.done ? Math.max(0, monthIndex(monthOf(now)) - monthIndex(plan.done) - 1) : 0;
}

/** Premier jour du plus ancien mois sans achat, pour le nommer */
export function firstMissedMonth(plan: PeaPlan, now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth() - missedMonths(plan, now), 1);
}

export function isMonthDone(plan: PeaPlan, now: Date): boolean {
  return plan.done !== undefined && plan.done >= monthOf(now);
}

/** Somme à investir : versements dus, reste du dernier achat et versement en plus éventuel. */
export function planBudget(plan: PeaPlan, now: Date, extra = 0): number {
  const due = isMonthDone(plan, now) ? 0 : 1 + missedMonths(plan, now);
  return due * plan.amount + plan.left + extra;
}

/** Achats faits pendant le mois de `now` */
export function purchasesOfMonth(plan: PeaPlan, now: Date): PlannedPurchase[] {
  return plan.purchases.filter((p) => monthOf(new Date(p.date)) === monthOf(now));
}

/** Fait partir les versements du mois de `now` : ceux d'avant sont tenus pour investis. */
export function startFromMonth(plan: PeaPlan, now: Date): PeaPlan {
  return { ...plan, done: previousMonth(now) };
}

/** Change le versement mensuel. Les mois sans achat gardent l'ancienne somme, déjà versée. */
export function changeAmount(plan: PeaPlan, amount: number, now: Date): PeaPlan {
  const missed = missedMonths(plan, now);
  if (missed === 0) return { ...plan, amount };
  return { ...startFromMonth(plan, now), left: plan.left + missed * plan.amount, amount };
}

/** Un ordre affiché un mois passé, jamais noté : il faut savoir s'il a été passé avant d'en proposer un autre. */
export function isUnsettledOrder(shownAt: string, settled: string | undefined, now: Date): boolean {
  const month = monthOf(new Date(shownAt));
  return month < monthOf(now) && month > (settled ?? "");
}

/** Solde le mois de `now` sans achat noté, quand il est déjà dans les positions. */
export function closeMonth(plan: PeaPlan, now: Date): PeaPlan {
  return { ...plan, left: 0, done: monthOf(now) };
}

/** Plan après un achat fait le `on`. Un achat au-dessus de la somme prévue ne crée pas de dette. */
export function completeMonth(plan: PeaPlan, bought: Purchase[], on: Date, extra = 0): PeaPlan {
  const added = bought.map(({ isin, name, quantity, price, fee }) => ({
    date: on.toISOString(),
    isin,
    name,
    quantity,
    price,
    fee,
  }));
  return {
    ...plan,
    left: Math.max(0, planBudget(plan, on, extra) - purchaseTotal(added)),
    done: isMonthDone(plan, on) ? plan.done : monthOf(on),
    purchases: [...plan.purchases, ...added].toSorted((a, b) => a.date.localeCompare(b.date)),
  };
}

export const purchaseTotal = (purchases: PlannedPurchase[]): number =>
  purchases.reduce((s, p) => s + p.quantity * p.price + p.fee, 0);
