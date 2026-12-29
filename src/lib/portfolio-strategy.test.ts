import assert from "node:assert/strict";
import { test } from "node:test";
import type { BrokerId } from "@/types/broker";
import type { EtfRankedEntry } from "@/types/etf";
import { computePortfolioStrategy, type RiskProfile } from "./portfolio-strategy.ts";

// Fonds fictifs : seuls la catégorie, l'indice, le nom et le score comptent ici
function fund(
  name: string,
  category: EtfRankedEntry["category"],
  index: string,
  score: number,
  more: Partial<EtfRankedEntry> = {},
): EtfRankedEntry {
  return {
    isin: name, ticker: name, yahooTicker: `${name}.PA`, name, shortName: name, issuer: "Test",
    ter: 0.002, category, distribution: "ACC", replication: "Physical", currency: "EUR", index,
    launchDate: "2020-01-01", leveraged: false, currentPrice: 10, aum: 1e9, volume: 1000,
    fiftyTwoWeekHigh: 11, fiftyTwoWeekLow: 9, ytdReturn: 0.05, return1y: 0.08, return3y: null,
    return5y: null, return10y: null, maxDrawdown: -0.2, sharpeRatio: 0.5, volatility1y: 0.15,
    lastUpdated: "2026-01-01", score, rank: 1,
    scoreBreakdown: {
      terScore: 50, performanceScore: 50, aumScore: 50, sharpeScore: 50, drawdownScore: 50, dataCoverage: 4,
    },
    ...more,
  };
}

const PROFILES: RiskProfile[] = ["agressif", "équilibré", "défensif"];
const WORLD = fund("Monde", "World", "MSCI World", 90);
const EMU = fund("Zone euro", "Eurozone", "MSCI EMU", 60);
const EUROPE = fund("Europe entière", "Europe", "STOXX Europe 600", 60);
const BASE = [
  WORLD, EMU, EUROPE,
  fund("Zone euro distribuant", "Eurozone", "EURO STOXX 50", 50, { distribution: "DIST" }),
  fund("Émergents", "Emerging", "MSCI Emerging Markets", 50),
  fund("Japon", "Japan", "TOPIX", 50),
  fund("Services publics", "Sector", "STOXX Europe 600 Utilities", 50),
];

const strategy = (profile: RiskProfile, etfs: EtfRankedEntry[] | undefined, monthlyInvestment = 1000) =>
  computePortfolioStrategy(
    { birthYear: new Date().getFullYear() - 40, currentPeaCapital: 0, monthlyInvestment, retirementAge: 64 },
    profile,
    etfs,
  );
const reasonOf = (etfs: EtfRankedEntry[], profile: RiskProfile, isin: string) =>
  strategy(profile, etfs).etfs.find((e) => e.isin === isin)?.reason ?? "";

test("n'utilise pas un fonds d'un seul pays, d'une seule région ou de petites valeurs", () => {
  const narrow = [
    fund("Espagne", "Eurozone", "IBEX 35", 99),
    fund("Grèce", "Eurozone", "MSCI Greece", 99, { distribution: "DIST" }),
    fund("France", "France", "CAC 40", 99),
    fund("Inde", "Asia", "MSCI India", 99),
    fund("Brésil", "Emerging", "MSCI Brazil", 99),
    // Même si leur indice était celui du fonds large
    fund("Amerique Latine (MSCI Emerging Latin America)", "Emerging", "MSCI Emerging Markets", 99),
    fund("Asie Émergente (MSCI Emerging Asia)", "Emerging", "MSCI Emerging Markets", 99),
    fund("MSCI EMU Small Cap", "Eurozone", "MSCI EMU", 99),
    fund("MSCI EMU Small Cap Dist", "Eurozone", "MSCI EMU", 99, { distribution: "DIST" }),
    fund("MSCI World ex Europe", "World", "MSCI World", 99),
  ];
  for (const profile of PROFILES) {
    const picked = strategy(profile, [...narrow, ...BASE]).etfs.map((e) => e.isin);
    assert.equal(picked.length, 5, profile);
    assert.deepEqual(picked.filter((isin) => narrow.some((n) => n.isin === isin)), [], profile);
  }
});

test("le texte de la ligne Europe suit la zone du fonds choisi", () => {
  const withEurope = BASE.filter((e) => e !== EMU);
  const withEurozone = BASE.filter((e) => e !== EUROPE);
  for (const profile of PROFILES) {
    const europe = reasonOf(withEurope, profile, EUROPE.isin);
    assert.match(europe, /Royaume-Uni et la Suisse/, profile);
    assert.doesNotMatch(europe, /pas de risque de change/, profile);

    const eurozone = reasonOf(withEurozone, profile, EMU.isin);
    assert.match(eurozone, /zone euro, cotées en euros : pas de risque de change/, profile);
    assert.doesNotMatch(eurozone, /Royaume-Uni/, profile);
  }
});

test("aucun texte ne cite d'entreprise ni de nombre propres à un autre fonds", () => {
  for (const profile of PROFILES)
    for (const amount of [100, 1000])
      for (const { reason } of strategy(profile, BASE, amount).etfs) {
        assert.doesNotMatch(reason, /LVMH|TotalEnergies|SAP|600 entreprises|17 pays|1 500|\.\./);
      }
});

test("le texte général décrit les lignes affichées", () => {
  const simple = strategy("équilibré", BASE, 100);
  assert.equal(simple.etfs.length, 1);
  assert.match(simple.rationale, /un seul ETF mondial/);
  assert.doesNotMatch(simple.rationale, /émergents|secteur défensif/);
  assert.doesNotMatch(strategy("défensif", BASE, 100).rationale, /secteur défensif/);
  assert.match(strategy("défensif", BASE).rationale, /secteur défensif.* 5 ETF/);
});

test("un fonds choisi pour ses frais n'est pas présenté comme le mieux noté", () => {
  const cheaper = fund("Monde Amundi", "World", "MSCI World", 85, { issuer: "Amundi" });
  const { etfs } = computePortfolioStrategy(
    { birthYear: new Date().getFullYear() - 40, currentPeaCapital: 0, monthlyInvestment: 1000, retirementAge: 64 },
    "agressif",
    [{ ...WORLD, score: 90.1 }, cheaper, ...BASE.slice(1)],
    "boursobank",
  );
  assert.equal(etfs[0].isin, cheaper.isin);
  assert.doesNotMatch(etfs[0].reason, /Meilleur score/);
  assert.match(etfs[0].reason, /différence de score \(5\.1 pts\)/);
});

test("sans données, le fonds Europe de secours n'est pas annoncé sans risque de change", () => {
  for (const profile of PROFILES) {
    const etz = strategy(profile, undefined).etfs.find((e) => e.isin === "FR0011550193");
    assert.match(etz?.shortName ?? "", /^BNP Paribas/);
    assert.doesNotMatch(etz?.reason ?? "", /risque de change/);
  }
});

test("le rendement affiché suit l'historique long, pas la dernière bonne ou mauvaise année", () => {
  const range = (etfs: EtfRankedEntry[] | undefined, profile: RiskProfile, brokerId?: BrokerId, amount = 1000) => {
    const { expectedReturnMin, expectedReturnMax } = computePortfolioStrategy(
      { birthYear: new Date().getFullYear() - 40, currentPeaCapital: 0, monthlyInvestment: amount, retirementAge: 64 },
      profile, etfs, brokerId,
    );
    return [expectedReturnMin, expectedReturnMax];
  };
  const after = (rate: number) => BASE.map((e) => ({ ...e, return1y: rate, return3y: rate, return5y: rate }));
  for (const profile of PROFILES) {
    for (const etfs of [undefined, BASE, after(0.4), after(-0.3)])
      // Chez un courtier cher, les frais d'un ordre ne sont pas perdus de nouveau chaque année
      for (const [brokerId, amount] of [[undefined, 1000], ["hello-bank", 100], ["boursobank", 500]] as const) {
        const [min, max] = range(etfs, profile, brokerId, amount);
        assert.ok(min < max, `${profile} : ${min} à ${max}`);
        assert.ok(min >= 0.05 && max <= 0.09, `${profile} : ${min} à ${max}`);
      }
    // Un point de frais en plus, un point de rendement en moins
    const costly = range(BASE.map((e) => ({ ...e, ter: e.ter + 0.01 })), profile);
    range(BASE, profile).forEach((rate, i) => assert.ok(Math.abs(rate - 0.01 - costly[i]) < 1e-9, profile));
  }
});
