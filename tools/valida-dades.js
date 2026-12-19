// Valida els fitxers de contingut: node tools/valida-dades.js
// Surt amb codi 1 si hi ha algun error, així es pot fer servir a la CI.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const TYPES = ["gap", "choice", "detect", "accents"];

function validateLevel(data, level, errors, rootDir) {
  const where = `nivell ${level}`;
  const fail = message => errors.push(`${where}: ${message}`);
  if (data.level !== level) fail(`el fitxer declara "level": ${data.level}`);
  if (!Array.isArray(data.texts) || data.texts.length < 15) fail("calen almenys 15 dictats");
  if (!Array.isArray(data.exercises) || data.exercises.length < 40) fail("calen almenys 40 exercicis");
  if (!Array.isArray(data.texts) || !Array.isArray(data.exercises)) return;

  const textIds = new Set();
  for (const text of data.texts) {
    if (textIds.has(text.id)) fail(`dictat repetit: ${text.id}`);
    textIds.add(text.id);
    for (const field of ["text", "author", "license"]) {
      if (!text[field]) fail(`el dictat ${text.id} no té "${field}"`);
    }
    if (!Array.isArray(text.audio) || !text.audio.length) fail(`el dictat ${text.id} no té àudios`);
    for (const file of text.audio ?? []) {
      if (!fs.existsSync(path.join(rootDir, file))) fail(`l'àudio ${file} (dictat ${text.id}) no existeix`);
    }
  }

  const exerciseIds = new Set();
  const typesSeen = new Set();
  for (const item of data.exercises) {
    const name = `exercici ${item.id}`;
    if (exerciseIds.has(item.id)) fail(`${name} repetit`);
    exerciseIds.add(item.id);
    typesSeen.add(item.type);
    if (!TYPES.includes(item.type)) { fail(`${name} té un type desconegut: ${item.type}`); continue; }
    if (!item.prompt) fail(`${name} no té prompt`);
    if (!item.rule) fail(`${name} no té regla (rule)`);
    if (item.type === "gap") {
      if (!item.prompt?.includes("_")) fail(`${name} (gap) no té cap buit "_" al prompt`);
      if (!item.answer) fail(`${name} (gap) no té answer`);
      // Un guió per lletra: si n'hi ha menys, l'alumne n'escriu menys.
      const blanks = (item.prompt ?? "").match(/_/gu)?.length ?? 0;
      if (item.answer && blanks && blanks !== [...item.answer].length) {
        fail(`${name} (gap) té ${blanks} guions però la resposta té ${[...item.answer].length} lletres`);
      }
    }
    if (item.type === "choice") {
      if (!Array.isArray(item.options) || item.options.length < 2) fail(`${name} (choice) necessita almenys 2 options`);
      else if (!item.options.includes(item.answer)) fail(`${name} (choice): la resposta no és entre les opcions`);
    }
    if (item.type === "detect") {
      const marked = [...(item.prompt ?? "").matchAll(/\*\*(.*?)\*\*/gu)].map(match => match[1]);
      if (!marked.length) fail(`${name} (detect) no té cap paraula entre **asteriscos**`);
      // L'aplicació ja diu què cal fer; un enunciat que parli de «la paraula
      // mal escrita» enganya quan la frase és correcta o en té més d'una.
      if (/^\s*Clica\b/iu.test(item.prompt ?? "")) fail(`${name} (detect): el prompt ha de ser només la frase, sense «Clica…»`);
      if (!Array.isArray(item.errors)) fail(`${name} (detect) no té la llista errors`);
      else for (const word of item.errors) {
        if (!marked.includes(word)) fail(`${name} (detect): l'error "${word}" no és una paraula marcada al prompt`);
      }
    }
    if (item.type === "accents" && !item.answer) fail(`${name} (accents) no té answer`);
  }
  for (const type of TYPES) {
    if (!typesSeen.has(type)) fail(`no hi ha cap exercici de tipus ${type}`);
  }
}

function validate(rootDir = root) {
  const errors = [];
  const read = file => JSON.parse(fs.readFileSync(path.join(rootDir, "data", file), "utf8"));
  let levels;
  try {
    levels = read("nivells.json");
  } catch (error) {
    return [`nivells.json: ${error.message}`];
  }
  if (!Array.isArray(levels) || levels.length !== 10) errors.push("nivells.json: ha de tenir exactament deu nivells");
  const files = fs.readdirSync(path.join(rootDir, "data"))
    .map(name => name.match(/^nivell-(\d+)\.json$/))
    .filter(Boolean)
    .map(match => Number(match[1]));
  if (!files.length) errors.push("no hi ha cap fitxer data/nivell-N.json");
  for (const level of files) {
    if (Array.isArray(levels) && !levels.some(entry => entry.level === level)) {
      errors.push(`nivell ${level}: no apareix a nivells.json`);
    }
    try {
      validateLevel(read(`nivell-${level}.json`), level, errors, rootDir);
    } catch (error) {
      errors.push(`nivell ${level}: no s'ha pogut llegir (${error.message})`);
    }
  }
  return errors;
}

module.exports = { validate };

if (require.main === module) {
  const errors = validate();
  if (errors.length) {
    console.error(errors.map(error => `✖ ${error}`).join("\n"));
    process.exit(1);
  }
  console.log("Dades correctes.");
}
