import test from "node:test";
import assert from "node:assert/strict";
import { pdfWords } from "../js/dictation.js";
import { comparePdfWords } from "../js/pdf.js";

test("la comparació amb el PDF marca les paraules que falten i les afegides", () => {
  const result = comparePdfWords(pdfWords("El gat dorm al sofà."), pdfWords("El gos dorm sofà"));
  assert.equal(result.matches, 3);
  assert.deepEqual(result.differences.filter(item => item.kind !== "match").map(item => `${item.kind}:${item.word}`).sort(),
    ["extra:gos", "missing:al", "missing:gat"]);
});

test("un PDF llarg només es compara fins on arriba la resposta", () => {
  const book = Array.from({ length: 20000 }, (_, index) => `paraula${index}`);
  const answer = book.slice(0, 100);
  const result = comparePdfWords(book, answer);
  assert.equal(result.matches, 100);
  assert.equal(result.total, 20000);
  assert.ok(result.compared < 200);
  assert.equal(result.differences.filter(item => item.kind === "missing").length, result.compared - 100);
});

test("si la resposta és massa llarga per comparar-la, no es construeix la taula", () => {
  const words = count => Array.from({ length: count }, (_, index) => `w${index}`);
  assert.equal(comparePdfWords(words(3000), words(3000).reverse(), 1_000_000), null);
});
