import test from "node:test";
import assert from "node:assert/strict";
import { dictationReviewed, dictationScore, diffWords, normalizeDictation, pdfWords, stripWord, unifyApostrophes } from "../js/dictation.js";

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

test("dictationScore: tot bé val 1, i cada error resta una paraula", () => {
  assert.equal(dictationScore("el gat negre dorm", "el gat negre dorm"), 1);
  assert.equal(dictationScore("el gat negre dorm", "el gat negra dorm"), 0.75);
  assert.equal(dictationScore("el gat negre dorm", ""), 0);
});

test("dictationScore: mai no baixa de 0 encara que hi hagi paraules de més", () => {
  assert.equal(dictationScore("hola", "adéu a tothom i bon dia"), 0);
});

test("el text del PDF i la resposta coincideixen encara que l'apòstrof sigui diferent", () => {
  assert.deepEqual(pdfWords("L’home d’aquí, ara."), pdfWords("l'home d'aquí ara"));
  assert.deepEqual(pdfWords("  Hola,\n  món! "), ["hola", "món"]);
});

test("un dictat del 80 % o més es dona per repassat al quadern", () => {
  assert.equal(dictationReviewed(1), true);
  assert.equal(dictationReviewed(0.95), true);
  assert.equal(dictationReviewed(0.8), true);
  assert.equal(dictationReviewed(0.79), false);
  assert.equal(dictationReviewed(0), false);
});

test("la ela geminada escrita amb el caràcter ŀ és la mateixa que amb l·l", () => {
  assert.equal(normalizeDictation("Una noveŀla i una COĿLECCIÓ"), "Una novel·la i una COL·LECCIÓ");
  assert.equal(stripWord("coŀlecció,"), "col·lecció");
  assert.notEqual(normalizeDictation("novela"), normalizeDictation("novel·la"));
});

test("al PDF, una paraula amb ela geminada compta com una sola paraula", () => {
  assert.deepEqual(pdfWords("La noveŀla · il·lustrada"), ["la", "novel·la", "il·lustrada"]);
});
