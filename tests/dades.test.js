import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { cpSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const { validate } = createRequire(import.meta.url)("../tools/valida-dades.js");
const root = resolve(import.meta.dirname, "..");

function copyWith(change) {
  const dir = mkdtempSync(join(tmpdir(), "dictats-"));
  cpSync(join(root, "data"), join(dir, "data"), { recursive: true });
  symlinkSync(join(root, "assets"), join(dir, "assets"));
  const file = join(dir, "data", "nivell-1.json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  change(data);
  writeFileSync(file, JSON.stringify(data));
  return dir;
}

test("els continguts publicats són vàlids", () => {
  assert.deepEqual(validate(root), []);
});

test("detecta un exercici de buits sense cap buit al prompt", () => {
  const dir = copyWith(data => { data.exercises.find(item => item.type === "gap").prompt = "sense buit"; });
  assert.ok(validate(dir).some(error => error.includes("(gap)")));
});

test("detecta un buit amb menys guions que lletres té la resposta", () => {
  const dir = copyWith(data => {
    const item = data.exercises.find(entry => entry.type === "gap");
    item.answer = `${item.answer}x`;
  });
  assert.ok(validate(dir).some(error => error.includes("guions")));
});

test("detecta una opció correcta que no és entre les opcions", () => {
  const dir = copyWith(data => { data.exercises.find(item => item.type === "choice").answer = "zzz"; });
  assert.ok(validate(dir).some(error => error.includes("(choice)")));
});

test("detecta un error de detecció que no és una paraula marcada", () => {
  const dir = copyWith(data => { data.exercises.find(item => item.type === "detect").errors = ["inexistent"]; });
  assert.ok(validate(dir).some(error => error.includes("(detect)")));
});

test("detecta un enunciat de detecció que diu quantes paraules cal clicar", () => {
  const dir = copyWith(data => {
    const item = data.exercises.find(entry => entry.type === "detect");
    item.prompt = `Clica la paraula mal escrita: ${item.prompt}`;
  });
  assert.ok(validate(dir).some(error => error.includes("sense «Clica…»")));
});

test("detecta identificadors d'exercici repetits i àudios que falten", () => {
  const dir = copyWith(data => {
    data.exercises[1].id = data.exercises[0].id;
    data.texts[0].audio = ["assets/audio/nivell-1/no-hi-és.wav"];
  });
  const errors = validate(dir);
  assert.ok(errors.some(error => error.includes("repetit")));
  assert.ok(errors.some(error => error.includes("no existeix")));
});
