import test from "node:test";
import assert from "node:assert/strict";
import { loadState, saveState } from "../js/storage.js";

function withStorage(t, storage) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, ...storage });
  t.mock.method(console, "warn", () => {});
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
}

test("si el navegador bloqueja el localStorage, es comença amb un progrés nou", t => {
  withStorage(t, { get() { throw new Error("SecurityError"); } });
  assert.equal(loadState().unlockedLevel, 1);
  assert.equal(saveState(loadState()), false);
});

test("si no hi ha espai, desar no atura l'aplicació", t => {
  withStorage(t, { value: { getItem: () => null, setItem() { throw new Error("QuotaExceededError"); } } });
  assert.equal(saveState(loadState()), false);
});

test("el progrés desat es torna a llegir igual", t => {
  const data = new Map();
  withStorage(t, { value: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } });
  const state = { ...loadState(), unlockedLevel: 2, completedLevels: [1], levelResults: { 1: 90 } };
  assert.equal(saveState(state), true);
  assert.deepEqual(loadState(), state);
});
