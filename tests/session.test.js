import test from "node:test";
import assert from "node:assert/strict";
import { pickExercises, dueRuleSet } from "../js/session.js";

const exercises = Array.from({ length: 40 }, (_, index) => ({ id: `e${index}`, rule: `regla ${index % 10}` }));
const fixed = () => 0.5;

test("sense errors desats, tria la mida demanada sense repetir exercicis", () => {
  const picked = pickExercises(exercises, {}, Date.now(), 30, fixed);
  assert.equal(picked.length, 30);
  assert.equal(new Set(picked.map(item => item.id)).size, 30);
});

test("les regles pendents de repàs sempre entren a la sessió", () => {
  const now = 1_000_000;
  const mistakes = { "regla 3": { count: 5, correctInRow: 0, nextReview: now - 1 } };
  const picked = pickExercises(exercises, mistakes, now, 6, fixed);
  const withRule = picked.filter(item => item.rule === "regla 3");
  assert.equal(withRule.length, 4, "els quatre exercicis de la regla fallada hi són");
});

test("una regla amb el repàs programat per més endavant no té prioritat", () => {
  const now = 1_000_000;
  const mistakes = { "regla 3": { count: 9, correctInRow: 2, nextReview: now + 86_400_000 } };
  assert.equal(dueRuleSet(mistakes, now).size, 0);
});

test("si hi ha més exercicis pendents que places, guanyen les regles més fallades", () => {
  const now = 1_000_000;
  const mistakes = {
    "regla 1": { count: 1, correctInRow: 0, nextReview: now },
    "regla 2": { count: 8, correctInRow: 0, nextReview: now }
  };
  const picked = pickExercises(exercises, mistakes, now, 4, fixed);
  assert.ok(picked.every(item => item.rule === "regla 2"));
});

test("si l'aleatori és el mateix, la sessió és reproduïble", () => {
  const a = pickExercises(exercises, {}, 0, 30, () => 0.25).map(item => item.id);
  const b = pickExercises(exercises, {}, 0, 30, () => 0.25).map(item => item.id);
  assert.deepEqual(a, b);
});
