import assert from "node:assert/strict";
import { test } from "node:test";
import { PEA_BROKERS } from "../data/pea-brokers.ts";
import type { BrokerId } from "../types/broker.ts";
import { estimateTradeFee, getBrokerById, getBrokers, getEffectiveMinOrder } from "./brokers.ts";

const fee = (id: BrokerId, amount: number, orderIndex = 0) =>
  estimateTradeFee(getBrokerById(id), amount, orderIndex);

test("BoursoBank : 1,99 € jusqu'à 500 €, jamais plus de 0,50 % de l'ordre", () => {
  assert.equal(getEffectiveMinOrder(getBrokerById("boursobank")), 100);
  assert.equal(fee("boursobank", 100), 0.5);
  assert.equal(fee("boursobank", 398), 1.99);
  assert.equal(fee("boursobank", 500), 1.99);
  assert.equal(fee("boursobank", 1000), 5);
});

test("Fortuneo : le premier ordre du mois n'est gratuit que jusqu'à 500 €", () => {
  assert.equal(fee("fortuneo", 500), 0);
  assert.equal(fee("fortuneo", 600), 2.1);
  assert.equal(fee("fortuneo", 400, 1), 1.4);
});

test("Société Générale : le taux dépend du montant, sur tout l'ordre", () => {
  assert.equal(fee("societe-generale", 2000), 10);
  assert.equal(fee("societe-generale", 4000), 18);
  assert.equal(fee("societe-generale", 10000), 35);
});

test("paliers et plafonds relevés dans les brochures", () => {
  assert.equal(fee("bourse-direct", 100), 0.5);
  assert.equal(fee("bourse-direct", 1500), 2.9);
  assert.equal(fee("bourse-direct", 4000), 3.8);
  assert.equal(fee("bourse-direct", 10000), 9);
  assert.equal(fee("saxo-banque", 200), 1);
  assert.equal(fee("saxo-banque", 1000), 2);
  assert.equal(fee("monabanq", 1000), 5);
  assert.equal(fee("monabanq", 3000), 9.9);
  assert.equal(fee("hello-bank", 1000), 3.5);
  assert.equal(fee("bnp-paribas", 5000), 25);
});

test("plafonds légaux du PEA : garde 0,40 %/an, transfert 15 € par ligne", () => {
  for (const { id, fees } of PEA_BROKERS) {
    assert.ok(fees.custody.max <= 0.4, `${id} : garde ${fees.custody.max} %`);
    assert.ok(fees.transferOut.max <= 15, `${id} : transfert ${fees.transferOut.max} €`);
  }
});

test("aucune promotion n'était expirée à la date de vérification", () => {
  for (const { id, promotions, lastChecked } of PEA_BROKERS) {
    for (const p of promotions) {
      assert.ok(!p.validUntil || p.validUntil >= lastChecked, `${id} : ${p.description}`);
    }
  }
});

test("la liste affichée ne contient que les courtiers de pea-brokers.ts", async () => {
  // Cache rempli par une ancienne version, qui y gardait des courtiers découverts
  const fakeId: string = "plus-de-5-ans";
  Object.assign(globalThis, {
    __brokerDriftCache: {
      timestamp: Date.now(),
      data: {
        driftMap: new Map(),
        overrideMap: new Map(),
        partnershipMap: new Map(),
        discovery: { newBrokers: [{ brokerStub: { ...PEA_BROKERS[0], id: fakeId } }] },
      },
    },
  });

  const shown = await getBrokers();
  assert.deepEqual(shown.map((b) => b.id), PEA_BROKERS.map((b) => b.id));
  assert.throws(() => getBrokerById(fakeId as BrokerId), /Courtier inconnu/);
});
