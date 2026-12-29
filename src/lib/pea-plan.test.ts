import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NO_PLAN,
  changeAmount,
  closeMonth,
  completeMonth,
  firstMissedMonth,
  isMonthDone,
  isUnsettledOrder,
  missedMonths,
  planBudget,
  purchaseTotal,
  purchasesOfMonth,
  startFromMonth,
} from "./pea-plan.ts";

const bought = [{ isin: "IE0000000001", name: "Fonds", quantity: 10, price: 49, quote: 50, fee: 1 }];
const december = new Date(2026, 11, 30, 16);
const january = new Date(2027, 0, 2, 9);
const february = new Date(2027, 1, 1, 0, 5);
const plan = startFromMonth({ ...NO_PLAN, amount: 500 }, december);

test("le reste d'un mois s'ajoute au versement du suivant", () => {
  assert.equal(planBudget(plan, december), 500);
  assert.equal(isMonthDone(plan, december), false);

  const after = completeMonth(plan, bought, december);
  assert.equal(isMonthDone(after, december), true);
  assert.equal(purchaseTotal(purchasesOfMonth(after, december)), 491);
  assert.equal(after.left, 9);

  assert.equal(isMonthDone(after, january), false);
  assert.deepEqual(purchasesOfMonth(after, january), []);
  assert.equal(planBudget(after, january), 509);
});

test("un mois sans achat garde son versement pour le suivant", () => {
  assert.equal(missedMonths(plan, january), 1);
  assert.equal(planBudget(plan, january), 1000);
  assert.equal(planBudget(plan, february), 1500);
  assert.equal(firstMissedMonth(plan, february).getMonth(), 11);
  assert.equal(planBudget(startFromMonth(plan, february), february), 500);
});

test("changer le versement ne touche pas aux sommes déjà versées", () => {
  assert.equal(planBudget(changeAmount(plan, 600, january), january), 1100);
  assert.equal(planBudget(changeAmount(changeAmount(plan, 6, january), 600, january), january), 1100);
  assert.equal(planBudget(changeAmount(plan, 600, december), december), 600);
});

test("un ordre du mois passé reste en question tant que ce mois n'est pas soldé", () => {
  const shownAt = december.toISOString();
  assert.equal(isUnsettledOrder(shownAt, "2026-11", january), true);
  assert.equal(isUnsettledOrder(shownAt, "2026-12", january), false);
  assert.equal(isUnsettledOrder(shownAt, "2026-11", december), false);
});

test("un achat de décembre noté en janvier laisse l'achat de janvier à faire", () => {
  const after = completeMonth(plan, bought, new Date(2026, 11, 31, 12));
  assert.equal(after.done, "2026-12");
  assert.equal(planBudget(after, january), 509);
});

test("l'achat d'un seul mois laisse l'autre versement à investir", () => {
  const after = completeMonth(plan, bought, january);
  assert.equal(isMonthDone(after, january), true);
  assert.equal(after.left, 509);
});

test("noter un achat d'avant ne rouvre pas un mois soldé", () => {
  const after = completeMonth(closeMonth(plan, january), bought, december);
  assert.equal(after.done, "2027-01");
  assert.equal(after.left, 0);
});

test("un versement en plus ne reprend pas celui du mois", () => {
  const after = completeMonth(completeMonth(plan, bought, december), bought, december, 490);
  assert.equal(after.left, 8);
  assert.equal(planBudget(after, december), 8);
});

test("un achat au-dessus de la somme prévue ne crée pas de dette", () => {
  assert.equal(completeMonth({ ...plan, amount: 100 }, bought, december).left, 0);
});
