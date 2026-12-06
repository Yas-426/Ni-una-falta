import test from "node:test";
import assert from "node:assert/strict";
import { splitIntoFragments } from "../js/fragments.js";

test("talla als signes de puntuació i els conserva", () => {
  assert.deepEqual(splitIntoFragments("La Berta va a l'hort, i hi veu un avet."),
    ["La Berta va a l'hort,", "i hi veu un avet."]);
});

test("un text sense puntuació és un sol fragment", () => {
  assert.deepEqual(splitIntoFragments("un text curt"), ["un text curt"]);
});

test("no genera fragments buits amb puntuació seguida", () => {
  assert.ok(splitIntoFragments("Sí...  Potser; no!").every(part => part.length > 0));
});

test("tots els dictats publicats tenen tants àudios com fragments", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const level of [1, 2]) {
    const data = JSON.parse(await readFile(new URL(`../data/nivell-${level}.json`, import.meta.url), "utf8"));
    for (const text of data.texts) {
      assert.equal(text.audio.length, splitIntoFragments(text.text).length, `${text.id} del nivell ${level}`);
    }
  }
});
