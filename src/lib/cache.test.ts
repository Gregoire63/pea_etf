import assert from "node:assert/strict";
import { test } from "node:test";
import { isPartial, PartialResult, runOnce } from "./cache.ts";

test("un calcul en cours est partagé, puis relancé au prochain appel", async () => {
  let runs = 0;
  const compute = async () => ++runs;
  assert.deepEqual(await Promise.all([runOnce("a", 0, compute), runOnce("a", 0, compute)]), [1, 1]);
  assert.equal(await runOnce("a", 0, compute), 2);
});

test("un échec n'est pas retenté avant la fin de la pause", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  let runs = 0;
  const compute = async () => {
    runs++;
    throw new PartialResult([1], "source en panne");
  };
  const attempt = () => runOnce("b", 1000, compute).catch((e: unknown) => e);

  const error = await attempt();
  assert.ok(isPartial(error));
  assert.deepEqual(error.value, [1]);
  await attempt();
  assert.equal(runs, 1);

  t.mock.timers.tick(1000);
  await attempt();
  assert.equal(runs, 2);
});
