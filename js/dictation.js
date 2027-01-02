// Un sol apòstrof i una sola ela geminada. Alguns teclats (el català de Linux,
// per exemple) i alguns PDF escriuen «ŀ» en un sol caràcter: es veu igual que
// «l·», però sense això comptaria com a falta.
export function unifyApostrophes(value) {
  return String(value).normalize("NFC")
    .replace(/[’‘ʼ´`]/gu, "'")
    .replace(/ŀ/gu, "l·").replace(/Ŀ/gu, "L·");
}

export function normalizeDictation(value) {
  return unifyApostrophes(value)
    .replace(/[¿?¡!,.;:…“”()]/gu, " ")
    .replace(/\s+/gu, " ").trim();
}

// Paraules d'un text per comparar-lo amb el PDF: sense majúscules ni
// puntuació, i amb un sol tipus d'apòstrof (els PDF solen portar el
// tipogràfic, ’, i el teclat escriu el recte, '). El punt volat només es
// conserva entre lletres: «col·lecció» és una paraula, no dues.
export function pdfWords(value) {
  return unifyApostrophes(value).toLocaleLowerCase("ca")
    .replace(/[^\p{L}\p{N}'·]+/gu, " ")
    .split(" ").map(word => word.replace(/^·+|·+$/gu, "")).filter(Boolean);
}

export function stripWord(value) {
  return unifyApostrophes(value)
    .replace(/^[^\p{L}\p{N}'’]+|[^\p{L}\p{N}'’]+$/gu, "");
}

// Alinea les paraules del text esperat amb les escrites per l'alumne
// (distància d'edició sobre paraules) i diu quines són bones i quines no.
// En un error, «word» és el que s'ha escrit (buit si falta la paraula) i
// «expected» el que calia escriure (no hi és si la paraula sobra).
export function diffWords(expected, actual) {
  const expectedWords = expected.split(/\s+/u).filter(Boolean);
  const actualWords = actual.split(/\s+/u).filter(Boolean);
  const rows = expectedWords.length + 1;
  const columns = actualWords.length + 1;
  const distances = Array.from({ length: rows }, () => Array(columns).fill(0));
  for (let row = 0; row < rows; row += 1) distances[row][0] = row;
  for (let column = 0; column < columns; column += 1) distances[0][column] = column;
  for (let row = 1; row < rows; row += 1) {
    for (let column = 1; column < columns; column += 1) {
      const sameWord = stripWord(expectedWords[row - 1]) === stripWord(actualWords[column - 1]);
      distances[row][column] = sameWord
        ? distances[row - 1][column - 1]
        : 1 + Math.min(distances[row - 1][column - 1], distances[row - 1][column], distances[row][column - 1]);
    }
  }
  const differences = [];
  let row = expectedWords.length;
  let column = actualWords.length;
  while (row || column) {
    if (row && column && stripWord(expectedWords[row - 1]) === stripWord(actualWords[column - 1])) {
      differences.push({ kind: "correct", word: actualWords[column - 1] });
      row -= 1;
      column -= 1;
    } else if (row && column && distances[row][column] === distances[row - 1][column - 1] + 1) {
      differences.push({ kind: "error", word: actualWords[column - 1], expected: expectedWords[row - 1] });
      row -= 1;
      column -= 1;
    } else if (row && distances[row][column] === distances[row - 1][column] + 1) {
      differences.push({ kind: "error", word: "", expected: expectedWords[row - 1] });
      row -= 1;
    } else {
      differences.push({ kind: "error", word: actualWords[column - 1] });
      column -= 1;
    }
  }
  return differences.reverse();
}

// Fracció de paraules del text esperat que l'alumne ha escrit bé (de 0 a 1).
export function dictationScore(expected, actual) {
  const total = expected.split(/\s+/u).filter(Boolean).length;
  if (!total) return 1;
  const wrong = diffWords(expected, actual).filter(item => item.kind === "error").length;
  return Math.max(0, (total - wrong) / total);
}

// Puntuació a partir de la qual el dictat es dona per bo al quadern d'errors.
// La regla del dictat no la practica cap exercici: si només s'esborrés amb un
// dictat perfecte, quedaria al quadern gairebé per sempre.
export const DICTATION_REVIEW_MARK = 0.8;

export function dictationReviewed(score) {
  return score >= DICTATION_REVIEW_MARK;
}
