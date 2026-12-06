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
  const { readFile, readdir } = await import("node:fs/promises");
  const dataDir = new URL("../data/", import.meta.url);
  const files = (await readdir(dataDir)).filter(name => /^nivell-\d+\.json$/.test(name));
  assert.ok(files.length >= 3, "s'esperaven almenys tres nivells");
  for (const file of files) {
    const data = JSON.parse(await readFile(new URL(file, dataDir), "utf8"));
    for (const text of data.texts) {
      assert.equal(text.audio.length, splitIntoFragments(text.text).length, `${text.id} de ${file}`);
    }
  }
});
