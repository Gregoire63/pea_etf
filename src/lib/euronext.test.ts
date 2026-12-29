import assert from "node:assert/strict";
import { test } from "node:test";
import { detectCategory } from "./euronext.ts";

const check = (cases: [name: string, category: string, index: string][]) => {
  for (const [name, category, index] of cases) assert.deepEqual(detectCategory(name), { category, index }, name);
};

test("donne l'indice écrit dans le nom, pas celui du fonds plus large", () => {
  check([
    ["Amundi PEA Amerique Latine (MSCI Emerging Latin America) Selection UCITS ETF", "Emerging", "MSCI Emerging Latin America"],
    ["Amundi PEA Asie Emergente (MSCI Emerging Asia) Screened UCITS ETF", "Emerging", "MSCI Emerging Asia"],
    ["Amundi PEA Asie Pacifique (MSCI AC Asia Pacific Ex Japan) UCITS ETF Acc", "Asia", "MSCI AC Asia Pacific Ex Japan"],
    ["Amundi PEA Immobilier Europe (FTSE EPRA/NAREIT) UCITS ETF Acc", "Sector", "FTSE EPRA/NAREIT"],
    ["Amundi MSCI EMU Small Cap ESG Broad Transition UCITS ETF DIST", "Eurozone", "MSCI EMU Small Cap ESG Broad Transition"],
    ["Amundi MSCI EMU High Dividend UCITS ETF Acc", "Eurozone", "MSCI EMU High Dividend"],
    ["Amundi MSCI EMU ESG Selection - UCITS ETF DR - EUR (C)", "Eurozone", "MSCI EMU ESG Selection"],
    ["BNP Paribas EASY CAC 40(R) ESG UCITS ETF", "France", "CAC 40 ESG"],
    ["Ossiam Bloomberg Japan PAB NR - UCITS ETF 1C (EUR)", "Japan", "Bloomberg Japan PAB"],
    ["WisdomTree Eurozone Quality Dividend Growth UCITS ETF - EUR Acc", "Dividend", "WisdomTree Eurozone Quality Dividend Growth"],
    ["Amundi LevDax Daily (2x) leveraged UCITS ETF Acc", "Leveraged", "LevDax"],
  ]);
});

test("garde le même nom d'indice pour les fonds qui suivent le même indice", () => {
  check([
    ["iShares MSCI World Swap PEA UCITS ETF EUR (Acc)", "World", "MSCI World"],
    ["AMUNDI PEA MONDE MSCI World UCITS ETF Acc", "World", "MSCI World"],
    ["Amundi PEA S&P 500 Screened UCITS ETF - Acc", "US", "S&P 500"],
    ["BNP Paribas Easy S&P 500 Scored and Screened UCITS ETF", "US", "S&P 500"],
    ["BNP Paribas Easy S&P 500 UCITS ETF EUR Hedged Capitalisation", "US", "S&P 500"],
    ["Amundi PEA Emergent (MSCI Emerging) ESG Transition UCITS ETF", "Emerging", "MSCI Emerging Markets"],
    ["iShares MSCI Emerging Markets Swap PEA UCITS ETF EUR (Acc)", "Emerging", "MSCI Emerging Markets"],
    ["BNP Paribas Easy Stoxx Europe 600 UCITS ETF Capitalisation", "Europe", "STOXX Europe 600"],
    ["Amundi EURO STOXX 50 II UCITS ETF Acc", "Eurozone", "EURO STOXX 50"],
    ["Amundi Euro stoxx UCITS ETF Dist", "Eurozone", "EURO STOXX"],
    ["OSSIAM CAC 40 NR - UCITS ETF 1C (EUR)", "France", "CAC 40"],
    ["Amundi PEA Japon (TOPIX) UCITS ETF EUR Acc", "Japan", "TOPIX"],
    ["Amundi MSCI USA Daily (2x) Leveraged UCITS ETF Acc", "Leveraged", "MSCI USA"],
    ["Amundi STOXX Europe 600 Healthcare UCITS ETF Acc", "Sector", "STOXX Europe 600 Health Care"],
  ]);
});

test("un fonds géré activement n'annonce pas d'indice", () => {
  check([
    ["OFI INVEST EMU EQUITY ACTIVE UCITS ETF", "Eurozone", "Aucun (gestion active)"],
    ["Indépendance AM Europe Mid UCITS ETF E (C) EUR", "Europe", "Aucun (gestion active)"],
  ]);
});
