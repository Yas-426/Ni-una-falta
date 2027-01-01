import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RENAMED_RULES, loadState } from "../js/storage.js";

test("les faltes desades amb l'explicació antiga passen a la corregida", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  const [[before, after]] = Object.entries(RENAMED_RULES);
  const mistakes = {
    [before]: { count: 2, correctInRow: 1, nextReview: 50 },
    [after]: { count: 1, correctInRow: 0, nextReview: 90 }
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: { getItem: () => JSON.stringify({ mistakes }) }
  });
  assert.deepEqual(loadState().mistakes, { [after]: { count: 3, correctInRow: 0, nextReview: 50 } });
});

test("cada explicació corregida és la d'algun exercici, i l'antiga ja no", () => {
  const rules = [1, 2, 3].flatMap(level => JSON.parse(readFileSync(new URL(`../data/nivell-${level}.json`, import.meta.url))).exercises.map(item => item.rule));
  for (const [before, after] of Object.entries(RENAMED_RULES)) {
    assert.ok(rules.includes(after), after);
    assert.ok(!rules.includes(before), before);
  }
});
