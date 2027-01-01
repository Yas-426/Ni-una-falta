import test from "node:test";
import assert from "node:assert/strict";
import { registerResult } from "../js/review.js";

const at = (day, hour = 0, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const now = at(7, 18, 10);

test("una falta apunta la regla per repassar-la l'endemà", () => {
  const mistakes = {};
  registerResult(mistakes, "regla", false, now);
  assert.deepEqual(mistakes.regla, { count: 1, correctInRow: 0, nextReview: at(8) });
});

test("encertar una regla que no s'ha fallat mai no l'apunta", () => {
  const mistakes = {};
  registerResult(mistakes, "regla", true, now);
  assert.deepEqual(mistakes, {});
});

test("encertar la mateixa regla diverses vegades el mateix dia fa avançar el repàs un sol cop", () => {
  const mistakes = { regla: { count: 1, correctInRow: 0, nextReview: now } };
  for (let index = 0; index < 4; index += 1) registerResult(mistakes, "regla", true, now + index);
  assert.deepEqual(mistakes.regla, { count: 1, correctInRow: 1, nextReview: at(8) });
});

test("els repassos fets quan toca se separen 1, 3, 7 i 14 dies", () => {
  const mistakes = { regla: { count: 1, correctInRow: 0, nextReview: now } };
  const gaps = [];
  let day = 7;
  for (let index = 0; index < 5; index += 1) {
    registerResult(mistakes, "regla", true, at(day, 18));
    const next = [1, 3, 7, 14].find(gap => at(day + gap) === mistakes.regla.nextReview);
    gaps.push(next);
    day += next;
  }
  assert.deepEqual(gaps, [1, 3, 7, 14, 14]);
});

test("fallar després d'encertar torna a començar el repàs", () => {
  const mistakes = { regla: { count: 2, correctInRow: 3, nextReview: at(14) } };
  registerResult(mistakes, "regla", false, now);
  assert.deepEqual(mistakes.regla, { count: 3, correctInRow: 0, nextReview: at(8) });
});

test("una regla que toca avui es pot repassar abans de l'hora en què es va fallar", () => {
  const mistakes = {};
  registerResult(mistakes, "regla", false, at(7, 18, 10));
  registerResult(mistakes, "regla", true, at(8, 9));
  assert.deepEqual(mistakes.regla, { count: 1, correctInRow: 1, nextReview: at(9) });
});

test("els repassos desats amb hora, d'abans d'aquest canvi, també valen tot el dia", () => {
  const mistakes = { regla: { count: 1, correctInRow: 0, nextReview: at(8, 18, 10) } };
  registerResult(mistakes, "regla", true, at(8, 9));
  assert.equal(mistakes.regla.correctInRow, 1);
});
