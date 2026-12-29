import assert from "node:assert/strict";
import { test } from "node:test";
import { fmtClock, ofMonth, shortName, titleName } from "./pea-format.ts";

test("rend lisibles les noms en majuscules de l'export", () => {
  assert.equal(shortName("PEA PROFILE DYNAMIQUE C"), "PEA Profile Dynamique C");
  assert.equal(shortName("AMUNDI MSCI WORLD UCITS ETF EUR (ACC)"), "Amundi MSCI World");
  assert.equal(shortName("Monde (MSCI World)"), "Monde (MSCI World)");
  assert.equal(shortName("IE000ABCDEF7"), "IE000ABCDEF7");
  assert.equal(titleName({ isin: "FR0011550193", name: "BNP" }), "BNP Paribas Easy Stoxx Europe 600");
});

test("écrit les mois et les heures à la française", () => {
  assert.equal(ofMonth(new Date(2026, 11, 1)), "de décembre");
  assert.equal(ofMonth(new Date(2027, 3, 1)), "d'avril");
  assert.equal(fmtClock("09:05"), "9\u00a0h\u00a005");
});
