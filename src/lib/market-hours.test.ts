import assert from "node:assert/strict";
import { test } from "node:test";
import { getTradingSession } from "./market-hours.ts";

const session = (iso: string) => getTradingSession(new Date(iso));

test("séance en cours, à l'heure de Paris été comme hiver", () => {
  assert.deepEqual(session("2027-01-04T08:00:00Z"), { open: true, day: "2027-01-04", half: false });
  assert.equal(session("2027-01-04T07:59:00Z").open, false);
  assert.equal(session("2027-07-05T07:00:00Z").open, true);
  assert.equal(session("2027-07-05T15:31:00Z").open, false);
});

test("après la clôture, le week-end et les jours fériés, donne la séance suivante", () => {
  assert.equal(session("2026-12-29T22:00:00Z").day, "2026-12-30");
  // Jeudi 31 décembre après-midi, puis vendredi 1er janvier et le week-end
  assert.equal(session("2026-12-31T14:00:00Z").day, "2027-01-04");
  // Pâques 2027 : fermé le vendredi 26 et le lundi 29 mars
  assert.equal(session("2027-03-25T18:00:00Z").day, "2027-03-30");
  assert.equal(session("2026-12-25T10:00:00Z").day, "2026-12-28");
});

test("signale les séances écourtées", () => {
  assert.deepEqual(session("2026-12-31T09:00:00Z"), { open: true, day: "2026-12-31", half: true });
  assert.deepEqual(session("2026-12-30T20:00:00Z"), { open: false, day: "2026-12-31", half: true });
});
