import assert from "node:assert/strict";
import { test } from "node:test";
import { computeAllocation } from "./pea-holdings.ts";
import { DEFAULT_TARGET, indicesWith, sameTarget, targetFromStrategy } from "./pea-target.ts";

const WPEA = "IE0002XZSHO1";
const PAEEM = "FR0013412020";
const HLT = "LU1834986900";
const etf = (isin: string, ticker: string, index: string, weight: number) => ({
  isin, ticker, shortName: `Fonds ${ticker}`, index, weight,
});
const position = (isin: string, amount: number) => ({
  isin, name: `Titre ${isin}`, quantity: 1, buyingPrice: amount, lastPrice: amount, amount, gain: 0,
});

test("rattache un ETF à la ligne de son indice, même absent de la liste", () => {
  const { target, extras } = targetFromStrategy([
    etf("LU1681043599", "CW8.PA", "MSCI World", 50), // dans la liste, mais ne porte pas la cible
    etf("FR0000000001", "ABC.PA", "MSCI World", 30), // absent de la liste
    etf(PAEEM, "PAEEM.PA", "MSCI Emerging Markets", 20),
  ]);
  assert.deepEqual(target, { [WPEA]: 80, [PAEEM]: 20 });
  assert.deepEqual(extras, []);
});

test("garde un ETF d'un autre indice sur sa propre ligne, avec de quoi l'acheter", () => {
  const { target, extras } = targetFromStrategy([
    etf(WPEA, "WPEA.PA", "MSCI World", 95),
    etf(HLT, "HLT.PA", "STOXX Europe 600 Health Care", 5),
  ]);
  assert.deepEqual(target, { [WPEA]: 95, [HLT]: 5 });

  const indices = indicesWith(extras);
  const added = indices.at(-1)!;
  assert.equal(added.label, "STOXX Europe 600 Health Care (HLT)");
  assert.equal(added.etfs[0].ticker, "HLT");

  const rows = computeAllocation([position(WPEA, 900), position(HLT, 100)], target, indices);
  const row = rows.find((r) => r.isin === HLT)!;
  assert.equal(row.name, added.label);
  assert.equal(row.amount, 100);
  assert.equal(row.gap, 50);
});

test("montre un titre visé dont l'app ne sait rien au lieu de perdre son poids", () => {
  const target = { [WPEA]: 85, FR0000000001: 15 };
  const rows = computeAllocation([position(WPEA, 1000)], target, indicesWith([]));
  assert.equal(rows.find((r) => r.isin === "FR0000000001")?.target, 15);
  assert.equal(rows.reduce((s, r) => s + r.target, 0), 100);
});

test("sans titre détenu, la cible reste entière et rien n'est détenu", () => {
  const rows = computeAllocation([], DEFAULT_TARGET, indicesWith([]));
  assert.equal(rows.reduce((s, r) => s + r.target, 0), 100);
  assert.ok(rows.every((r) => r.amount === 0 && r.weight === 0));
});

test("compare deux cibles sans tenir compte des lignes à zéro", () => {
  assert.ok(sameTarget({ [WPEA]: 100 }, { [PAEEM]: 0, [WPEA]: 100 }));
  assert.ok(!sameTarget({ [WPEA]: 100 }, { [WPEA]: 90, [PAEEM]: 10 }));
});
