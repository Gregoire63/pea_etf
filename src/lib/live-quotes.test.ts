import assert from "node:assert/strict";
import { test } from "node:test";
import { applyLiveQuotes, computeDayMove } from "./live-quotes.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const position = (isin: string, quantity: number, lastPrice: number, cost: number) => ({
  isin,
  name: isin,
  quantity,
  buyingPrice: cost / quantity,
  lastPrice,
  amount: quantity * lastPrice,
  gain: quantity * lastPrice - cost,
});
const held = [position("A", 100, 10, 900), position("B", 10, 50, 600)];
const quote = (price: number, previousClose: number, at = "2026-12-30 15:42:10") => ({
  price,
  previousClose,
  at,
});

test("valorise au cours en direct sans toucher au montant investi", () => {
  const [a, b] = applyLiveQuotes(held, { A: quote(11, 10), B: null });
  near(a.amount, 1100);
  near(a.gain, 200);
  assert.equal(b, held[1]);
});

test("ignore le cours d'un autre titre", () => {
  assert.equal(applyLiveQuotes(held, { A: { ...quote(11, 10), isin: "Z" } })[0], held[0]);
  assert.equal(applyLiveQuotes(held, { A: quote(30, 10) })[0], held[0]);
  assert.equal(computeDayMove(held, { A: quote(30, 10), B: null }), null);
  // Parts divisées par 10 : le relevé compte encore les anciennes
  assert.equal(applyLiveQuotes(held, { A: quote(1.01, 1) })[0], held[0]);
});

test("variation du jour : titres échangés pendant la dernière séance seulement", () => {
  const move = computeDayMove(held, { A: quote(11, 10), B: quote(60, 50, "2026-12-29 17:35:00") })!;
  assert.equal(move.day, "2026-12-30");
  assert.equal(move.time, "15:42");
  near(move.change, 100);
  near(move.rates.A, 0.1);
  assert.deepEqual(Object.keys(move.rates), ["A"]);
});

test("les parts achetées le jour même varient depuis leur prix d'achat", () => {
  const bought = [{ isin: "A", quantity: 40, price: 10.5, date: "2026-12-30" }];
  near(computeDayMove(held, { A: quote(11, 10) }, bought)!.change, 60 * 1 + 40 * 0.5);
  near(computeDayMove(held, { A: quote(11, 10) }, [{ ...bought[0], date: "2026-12-29" }])!.change, 100);
});
