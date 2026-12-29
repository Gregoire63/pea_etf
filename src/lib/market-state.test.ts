import assert from "node:assert/strict";
import { test } from "node:test";
import { getMarketState } from "./market-state.ts";

const series = (closes: number[]) =>
  closes.map((close, i) => ({
    date: new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
    close,
  }));
const flat = Array<number>(251).fill(100);

test("moins d'un an de cours : pas d'état", () => {
  assert.equal(getMarketState(series(flat)), null);
});

test("dernier cours au-dessus de la moyenne : haussier, à son plus haut", () => {
  const state = getMarketState(series([...flat, 110]))!;
  assert.equal(state.mode, "haussier");
  assert.equal(state.fromHigh, 0);
  assert.ok(state.fromAverage > 0.09 && state.fromAverage < 0.1);
});

test("dernier cours sous la moyenne : baissier, écart au plus haut négatif", () => {
  const state = getMarketState(series([...flat, 80]))!;
  assert.equal(state.mode, "baissier");
  assert.ok(Math.abs(state.fromHigh + 0.2) < 1e-9);
  assert.ok(state.fromAverage < 0);
});
