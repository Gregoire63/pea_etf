import assert from "node:assert/strict";
import { test } from "node:test";
import { computeBuyList } from "./buy-list.ts";
import { getMarketState } from "./market-state.ts";
import { cheapestEtf } from "./pea-etfs.ts";

const free = () => 0;
const line = (label: string, amount: number, target: number, price: number, fee = free as (a: number) => number) => ({
  label, amount, target, etf: { price }, fee,
});
const summary = (r: ReturnType<typeof computeBuyList<ReturnType<typeof line>>>) =>
  r.orders.map((o) => [o.line.label, o.quantity]);

test("répartit la somme selon le retard sur la cible", () => {
  // PEA de 1 000 € + 1 000 € : cible 1 600 / 400, donc 1 000 € de retard pour A et 0 pour B
  const r = computeBuyList([line("A", 600, 80, 10), line("B", 400, 20, 10)], 1000, 1000, 100);
  assert.deepEqual(summary(r), [["A", 100]]);
  assert.equal(r.left, 0);
});

test("n'achète pas une ligne au-dessus de sa cible", () => {
  const r = computeBuyList([line("A", 9000, 50, 10), line("B", 1000, 50, 10)], 10000, 500, 100);
  assert.deepEqual(summary(r), [["B", 50]]);
});

test("ne passe aucun ordre sous le minimum et garde la ligne la plus en retard", () => {
  const r = computeBuyList([line("A", 0, 80, 7), line("B", 0, 20, 7)], 0, 200, 100);
  assert.deepEqual(summary(r), [["A", 28]]);
  assert.ok(r.orders.every((o) => o.amount >= 100));
});

test("indique la somme nécessaire quand elle est trop petite", () => {
  const r = computeBuyList([line("A", 0, 100, 61)], 0, 80, 100);
  assert.deepEqual(r.orders, []);
  assert.equal(r.minBudget, 122);
  assert.equal(r.left, 80);
});

test("ne dépasse jamais la somme, frais compris", () => {
  for (let budget = 0; budget <= 3000; budget += 37) {
    const lines = [
      line("A", 5000, 70, 7.27, (a) => a * 0.005),
      line("B", 300, 20, 61.17, (a) => Math.min(1.99, a * 0.005)),
      line("C", 0, 10, 33.69),
    ];
    const r = computeBuyList(lines, 6000, budget, 100);
    const spent = r.orders.reduce((s, o) => s + o.amount + o.fee, 0);
    assert.ok(spent <= budget + 1e-9, `${spent} dépensés pour ${budget}`);
    assert.ok(Math.abs(spent + r.left - budget) < 1e-6);
    assert.ok(r.orders.every((o) => o.amount >= 100));
    if (r.orders.length > 0) assert.ok(r.left < 62);
  }
});

test("sans cible, aucun ordre ni minimum", () => {
  assert.deepEqual(computeBuyList([line("A", 0, 0, 10)], 0, 500, 100), {
    orders: [], left: 500, minBudget: null,
  });
});

test("préfère l'ETF le moins cher, courtage compris", () => {
  const paid = { id: "payant", ter: 0.002, buyFee: 0.005 };
  assert.equal(cheapestEtf([paid, { id: "gratuit", ter: 0.002, buyFee: 0 }])?.id, "gratuit");
  assert.equal(cheapestEtf([paid, { id: "gratuit mais cher", ter: 0.0038, buyFee: 0 }])?.id, "payant");
  assert.equal(cheapestEtf([]), undefined);
});

test("mesure l'écart au plus haut d'un an et à la moyenne", () => {
  const prices = Array.from({ length: 300 }, (_, i) => ({
    date: `jour ${i}`,
    close: i < 40 ? 500 : i === 250 ? 200 : i === 299 ? 90 : 100,
  }));
  const state = getMarketState(prices)!;
  assert.equal(state.date, "jour 299");
  assert.ok(Math.abs(state.fromHigh - (90 / 200 - 1)) < 1e-9); // les 500 datent de plus d'un an
  assert.ok(Math.abs(state.fromAverage - (90 / 100.45 - 1)) < 1e-9);
  assert.equal(getMarketState(prices.slice(0, 100)), null);
});
