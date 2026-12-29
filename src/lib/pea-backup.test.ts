import assert from "node:assert/strict";
import { test } from "node:test";
import { createBackup, parseBackup, restoreBackup } from "./pea-backup.ts";

function fakeStore(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

test("une sauvegarde restaurée ailleurs redonne les mêmes données", () => {
  const phone = fakeStore({ pea_deposits: "900", autre_site: "gardé" });
  const pc = fakeStore({ pea_budget: "500", pea_broker: "boursobank", autre_site: "x" });
  restoreBackup(phone, parseBackup(createBackup(pc))!);
  assert.deepEqual(Object.fromEntries(phone.map), {
    pea_budget: "500",
    pea_broker: "boursobank",
    autre_site: "gardé",
  });
});

test("refuse un fichier qui n'est pas une sauvegarde", () => {
  for (const text of ["", "name;isin", "null", "[]", '{"app":"autre","data":{"pea_budget":"1"}}', '{"app":"pea-etf","data":{"x":"1"}}'])
    assert.equal(parseBackup(text), null, text);
});
