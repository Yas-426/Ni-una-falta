import test from "node:test";
import assert from "node:assert/strict";
import { diffWords, normalizeDictation, stripWord, unifyApostrophes } from "../js/dictation.js";

const errors = differences => differences.filter(item => item.kind === "error");

test("els apòstrofs tipogràfics es consideren iguals que l'apòstrof recte", () => {
  assert.equal(unifyApostrophes("l’hort"), "l'hort");
  assert.equal(normalizeDictation("L’avi,  el  Pau."), "L'avi el Pau");
});

test("stripWord treu la puntuació de les vores però no l'apòstrof interior", () => {
  assert.equal(stripWord("«d'ahir»,"), "d'ahir");
});

test("un text idèntic no té cap error", () => {
  assert.equal(errors(diffWords("La Berta va a l'hort", "La Berta va a l'hort")).length, 0);
});

test("una paraula mal escrita es marca i diu què calia escriure", () => {
  const result = diffWords("La Berta va veure una vinya", "La Berta va vore una vinya");
  assert.deepEqual(errors(result), [{ kind: "error", word: "vore", expected: "veure" }]);
});

test("una paraula que falta es marca com a error", () => {
  const result = diffWords("el gat negre dorm", "el gat dorm");
  assert.equal(errors(result).length, 1);
  assert.equal(errors(result)[0].word, "negre");
});

test("una paraula de més es marca com a error", () => {
  const result = diffWords("el gat dorm", "el gat negre dorm");
  assert.equal(errors(result).length, 1);
  assert.equal(errors(result)[0].word, "negre");
});

test("els espais sobrants no compten com a error", () => {
  assert.equal(errors(diffWords("el gat dorm", "  el   gat dorm ")).length, 0);
});
