import assert from "node:assert/strict";
import { test } from "node:test";
import { dateFromFileName, parsePositionsCsv } from "./boursobank-export.ts";
import {
  addSnapshot,
  computeAllocation,
  computeTotals,
  diffSnapshots,
  historyMatches,
  newerSameDay,
  recordPurchases,
  revalue,
  type PeaSnapshot,
} from "./pea-holdings.ts";

// Portefeuille fictif, au format exact de l'export BoursoBank.
const HEADER =
  "name;isin;quantity;buyingPrice;lastPrice;intradayVariation;amount;amountVariation;variation";
const CSV =
  `\uFEFF${HEADER}\n` +
  '"FONDS MONDE; PART ""A""";IE0000000001;"1 200,00";5,00;6,00;0,25;"7 200,00";"1 200,00";20,00\n' +
  '"FONDS EMERGENT";FR0000000002;60,00;35,00;30,00;-0,96;"1 800,00";-300,00;-14,29\n';

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.005, `${actual} au lieu de ${expected}`);

function snapshot(date: string, csv = CSV): PeaSnapshot {
  return { date, positions: parsePositionsCsv(csv) };
}

test("lit les nombres français, les guillemets et le BOM", () => {
  const [world, emerging] = parsePositionsCsv(CSV);
  assert.deepEqual(world, {
    name: 'FONDS MONDE; PART "A"',
    isin: "IE0000000001",
    quantity: 1200,
    buyingPrice: 5,
    lastPrice: 6,
    amount: 7200,
    gain: 1200,
  });
  assert.equal(emerging.gain, -300);
});

test("accepte les espaces insécables et les fins de ligne Windows", () => {
  const csv = CSV.replaceAll("1 200", "1\u202F200").replaceAll("\n", "\r\n");
  assert.equal(parsePositionsCsv(csv)[0].quantity, 1200);
});

test("refuse un autre fichier, une ligne illisible et un export vide", () => {
  assert.throws(() => parsePositionsCsv("dateOp;dateVal;label;amount\n"), /pas un export de positions/);
  assert.throws(() => parsePositionsCsv(""), /pas un export de positions/);
  assert.throws(() => parsePositionsCsv(`${HEADER}\nFONDS;FR0000000002;;1;1;0;1;0;0`), /Ligne 2 illisible/);
  assert.throws(() => parsePositionsCsv(HEADER), /aucune position/);
});

test("lit la date dans le nom du fichier", () => {
  const date = dateFromFileName("export-positions-instantanees-05-01-2026_21-30-42.csv");
  assert.equal(date?.getTime(), new Date(2026, 0, 5, 21, 30, 42).getTime());
  assert.equal(dateFromFileName("positions.csv"), null);
});

test("calcule les totaux", () => {
  const totals = computeTotals(parsePositionsCsv(CSV));
  assert.equal(totals.amount, 9000);
  assert.equal(totals.cost, 8100);
  assert.equal(totals.gain, 900);
  near(totals.gainRate, 0.1111);
});

test("compare la répartition à la cible, ETF du même indice regroupés", () => {
  const etf = (isin: string) => ({ isin, ticker: isin, name: isin, ter: 0.002 });
  const rows = computeAllocation(
    parsePositionsCsv(CSV),
    { FR0000000004: 90, FR0000000003: 10 },
    [
      { label: "Monde", index: "Monde", etfs: [etf("FR0000000004"), etf("IE0000000001")] },
      { label: "Levier", index: "Levier", etfs: [etf("FR0000000003")] },
    ],
  );
  assert.deepEqual(rows.map((r) => [r.name, r.isin, r.weight, r.target, r.gap]), [
    ["Monde", "FR0000000004", 80, 90, -900],
    ["FONDS EMERGENT", "FR0000000002", 20, 0, 1800],
    ["Levier", "FR0000000003", 0, 10, -900],
  ]);
});

test("remplace l'export du même jour et garde l'ordre", () => {
  const list = [snapshot("2026-02-01T10:00:00.000Z"), snapshot("2026-01-01T10:00:00.000Z")]
    .reduce(addSnapshot, [] as PeaSnapshot[]);
  assert.deepEqual(list.map((s) => s.date.slice(0, 7)), ["2026-01", "2026-02"]);
  assert.equal(addSnapshot(list, snapshot("2026-02-01T12:00:00.000Z")).length, 2);
});

test("déduit achats et ventes de deux exports", () => {
  const before = snapshot("2026-01-01T10:00:00.000Z");
  // +100 parts achetées 6 € : investi 6 000 → 6 600 ; fonds émergent vendu
  const after = snapshot(
    "2026-02-01T10:00:00.000Z",
    `${HEADER}\nFONDS MONDE;IE0000000001;"1 300,00";5,08;6,00;0;"7 800,00";"1 200,00";18,18`,
  );
  const [buy, sell] = diffSnapshots(before, after);
  assert.equal(buy.quantity, 100);
  near(buy.unitPrice!, 6);
  assert.equal(sell.quantity, -60);
  assert.equal(sell.unitPrice, null);
  assert.deepEqual(diffSnapshots(before, before), []);
});

test("écarte un historique qui ne correspond pas au titre", () => {
  const [world] = parsePositionsCsv(CSV);
  const date = "2026-01-05T20:00:00.000Z";
  assert.equal(historyMatches(world, date, [{ date: "2026-01-02", close: 5.95 }]), true);
  assert.equal(historyMatches(world, date, [{ date: "2026-01-02", close: 7 }]), false);
  assert.equal(historyMatches(world, date, [{ date: "2025-11-02", close: 6 }]), false);
  assert.equal(historyMatches(world, date, []), false);
});

test("estime la valeur aux derniers cours, sans toucher aux titres sans cours récent", () => {
  const s = snapshot("2026-01-05T20:00:00.000Z");
  const latest = revalue(s, {
    IE0000000001: [{ date: "2026-01-09", close: 6.6 }],
    FR0000000002: [{ date: "2026-01-04", close: 99 }],
  });
  const totals = computeTotals(latest.positions);
  near(totals.amount, 7920 + 1800);
  near(totals.cost, 6000 + 2100);
  assert.equal(latest.date, "2026-01-09");
  assert.deepEqual(revalue(s, { IE0000000001: null }), { positions: s.positions, date: "2026-01-05" });
});

test("ajoute un achat : prix de revient moyen, courtage compris", () => {
  const { positions } = snapshot("2026-01-05T20:00:00.000Z");
  const [world, emerging, added] = recordPurchases(positions, [
    { isin: "IE0000000001", name: "Autre nom", quantity: 100, price: 7, quote: 7, fee: 5 },
    { isin: "FR0000000003", name: "Nouveau", quantity: 10, price: 20, quote: 21, fee: 0 },
  ]);
  assert.equal(world.name, 'FONDS MONDE; PART "A"');
  assert.equal(world.quantity, 1300);
  assert.equal(world.lastPrice, 6); // le cours reste celui du marché, pas le prix payé
  near(world.amount, 7800);
  near(world.buyingPrice, (6000 + 705) / 1300);
  near(world.gain, 7800 - 6705);
  assert.equal(emerging, positions[1]);
  assert.deepEqual(added, {
    isin: "FR0000000003",
    name: "Nouveau",
    quantity: 10,
    buyingPrice: 20,
    lastPrice: 21,
    amount: 210,
    gain: 10,
  });
});

test("un export plus ancien que le relevé du même jour est signalé", () => {
  const at = (date: string): PeaSnapshot => ({ date, positions: [] });
  const recorded = at("2026-12-30T15:00:00.000Z");
  assert.equal(newerSameDay([recorded], at("2026-12-30T09:00:00.000Z")), recorded);
  assert.equal(newerSameDay([recorded], at("2026-12-30T16:00:00.000Z")), undefined);
  assert.equal(newerSameDay([recorded], at("2026-12-28T09:00:00.000Z")), undefined);
});
