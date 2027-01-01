import test from "node:test";
import assert from "node:assert/strict";
import { continueTarget, levelStatus, notebookEntries, progressFacts, reviewLabel, sessionProgress } from "../js/home.js";

const now = Date.UTC(2026, 11, 6);
const DAY = 86_400_000;
const ids = count => Array.from({ length: count }, (_, index) => `e${index}`);
const fresh = (extra = {}) => ({ unlockedLevel: 1, completedLevels: [], levelResults: {}, mistakes: {}, sessions: {}, ...extra });

test("continueTarget: sense progrés, proposa començar el nivell 1", () => {
  assert.deepEqual(continueTarget(fresh(), [1, 2, 3]), { level: 1, label: "Comença el nivell 1" });
});

test("continueTarget: una sessió a mitges té prioritat", () => {
  const state = fresh({ unlockedLevel: 3, completedLevels: [1], sessions: { 2: { index: 5, itemIds: ids(31), finished: false } } });
  assert.deepEqual(continueTarget(state, [1, 2, 3]), { level: 2, label: "Continua el nivell 2" });
});

test("continueTarget: ignora una sessió d'un nivell que ja no està disponible", () => {
  const state = fresh({ sessions: { 7: { index: 5, itemIds: ids(31), finished: false } } });
  assert.notEqual(continueTarget(state, [1, 2, 3]).level, 7);
});

test("continueTarget: sense sessió, el nivell desbloquejat més alt que falta superar", () => {
  const state = fresh({ unlockedLevel: 3, completedLevels: [1, 2] });
  assert.deepEqual(continueTarget(state, [1, 2, 3]), { level: 3, label: "Continua el nivell 3" });
});

test("continueTarget: amb tot superat, proposa repassar l'últim nivell", () => {
  const state = fresh({ unlockedLevel: 3, completedLevels: [1, 2, 3] });
  assert.deepEqual(continueTarget(state, [1, 2, 3]), { level: 3, label: "Repassa el nivell 3" });
});

test("progressFacts: sense dades", () => {
  assert.deepEqual(progressFacts(fresh(), now), { passed: "0 / 10", lastScore: "—", toReview: 0 });
});

test("progressFacts: compta nivells, última nota i regles vençudes", () => {
  const state = fresh({
    completedLevels: [1, 2],
    levelResults: { 1: 90, 2: 85 },
    mistakes: {
      a: { count: 2, correctInRow: 0, nextReview: now - 1 },
      b: { count: 1, correctInRow: 0, nextReview: now + DAY }
    }
  });
  assert.deepEqual(progressFacts(state, now), { passed: "2 / 10", lastScore: "85 %", toReview: 1 });
});

test("reviewLabel: avui, demà i en N dies", () => {
  assert.equal(reviewLabel(now - 1, now), "avui");
  assert.equal(reviewLabel(now + DAY + 1, now), "demà");
  assert.equal(reviewLabel(now + 3 * DAY + 1, now), "en 3 dies");
});

test("notebookEntries: com a molt sis fitxes, ordenades pel repàs", () => {
  const mistakes = Object.fromEntries(Array.from({ length: 8 }, (_, index) => [
    `regla ${index}`, { count: index + 1, correctInRow: 0, nextReview: now + (8 - index) * DAY }
  ]));
  const { items, more } = notebookEntries(mistakes, now);
  assert.equal(items.length, 6);
  assert.equal(more, 2);
  assert.equal(items[0].rule, "regla 7");
  assert.deepEqual(Object.keys(items[0]).sort(), ["count", "rule", "when"]);
});

test("sessionProgress: només per a sessions començades i no acabades", () => {
  assert.equal(sessionProgress({ index: 0, itemIds: ids(40), finished: false }), null);
  assert.equal(sessionProgress({ index: 10, itemIds: ids(40), finished: false }), 0.25);
  assert.equal(sessionProgress({ index: 10, itemIds: ids(40), finished: true }), null);
  assert.equal(sessionProgress(undefined), null);
});

test("reviewLabel: compta dies de calendari, no blocs de 24 hores", () => {
  const noon = new Date(2026, 11, 6, 12, 0, 0).getTime();
  assert.equal(reviewLabel(noon + DAY, noon), "demà");
  assert.equal(reviewLabel(noon + DAY - 1000, noon), "demà");
  assert.equal(reviewLabel(noon + 3 * DAY, noon), "en 3 dies");
  assert.equal(reviewLabel(noon + 6 * 60 * 60 * 1000, noon), "avui");
});

test("continueTarget: un intent suspès ja no compta com a començar de zero", () => {
  const state = fresh({ levelResults: { 1: 70 } });
  assert.deepEqual(continueTarget(state, [1, 2, 3]), { level: 1, label: "Continua el nivell 1" });
});

test("progressFacts: l'última nota inclou un intent suspès", () => {
  assert.equal(progressFacts(fresh({ levelResults: { 1: 70 } }), now).lastScore, "70 %");
  assert.equal(progressFacts(fresh({ completedLevels: [1], levelResults: { 1: 90, 2: 60 } }), now).lastScore, "60 %");
});

test("un nivell sense activitats surt en preparació, també amb l'anterior superat", () => {
  const state = { ...fresh, unlockedLevel: 3, completedLevels: [1, 2, 3] };
  assert.equal(levelStatus(4, state, [1, 2, 3]), "coming");
  assert.equal(levelStatus(3, state, [1, 2, 3]), "completed");
});

test("un nivell amb activitats està bloquejat fins que se supera l'anterior", () => {
  const state = { ...fresh, unlockedLevel: 2, completedLevels: [1] };
  assert.equal(levelStatus(2, state, [1, 2, 3]), "in-progress");
  assert.equal(levelStatus(3, state, [1, 2, 3]), "locked");
});
