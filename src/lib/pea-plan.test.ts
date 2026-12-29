import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NO_PLAN,
  completeMonth,
  isMonthDone,
  planBudget,
  purchaseTotal,
  purchasesOfMonth,
} from "./pea-plan.ts";

const bought = [{ isin: "IE0000000001", name: "Fonds", quantity: 10, price: 49, quote: 50, fee: 1 }];

test("le reste d'un mois s'ajoute au versement du suivant", () => {
  const december = new Date(2026, 11, 30, 16);
  const plan = { ...NO_PLAN, amount: 500 };
  assert.equal(planBudget(plan), 500);
  assert.equal(isMonthDone(plan, december), false);

  const after = completeMonth(plan, bought, 9, december);
  assert.equal(isMonthDone(after, december), true);
  assert.equal(purchaseTotal(purchasesOfMonth(after, december)), 491);

  const january = new Date(2027, 0, 1, 0, 5);
  assert.equal(isMonthDone(after, january), false);
  assert.deepEqual(purchasesOfMonth(after, january), []);
  assert.equal(planBudget(after), 509);
});

test("un achat au-dessus de la somme prévue ne crée pas de dette", () => {
  assert.equal(completeMonth({ ...NO_PLAN, amount: 500 }, bought, -20, new Date()).left, 0);
});

test("sans versement mensuel, aucun reste n'est à investir", () => {
  assert.equal(planBudget({ ...NO_PLAN, left: 12 }), 0);
});
