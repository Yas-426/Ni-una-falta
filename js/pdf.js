// Comparació del text d'un PDF amb el que ha escrit l'alumne (Pràctica amb PDF).
// Funcions pures: no toquen el DOM.

// Mida màxima de la taula de la comparació amb el PDF (cel·les). Amb
// Uint32Array són uns 64 MB: prou per a respostes de milers de paraules
// sense deixar la pestanya penjada.
export const PDF_MAX_CELLS = 16_000_000;

// Compara les paraules del PDF amb les de la resposta (subseqüència comuna
// més llarga). Només es compara el tros del PDF que l'alumne ha pogut
// arribar a escriure: tantes paraules com la resposta més un marge. La resta
// no es marca com a «falta» però sí que compta per al percentatge.
// Retorna null si, tot i així, la taula superaria maxCells.
export function comparePdfWords(expected, actual, maxCells = PDF_MAX_CELLS) {
  const margin = Math.max(50, Math.ceil(actual.length / 4));
  const window = expected.slice(0, Math.min(expected.length, actual.length + margin));

  // El principi comú sempre forma part de la solució: no cal posar-lo a la taula.
  let start = 0;
  while (start < window.length && start < actual.length && window[start] === actual[start]) start += 1;
  const left = window.slice(start);
  const right = actual.slice(start);

  const rows = left.length + 1;
  const columns = right.length + 1;
  if (rows * columns > maxCells) return null;
  const lcs = new Uint32Array(rows * columns);
  const at = (row, column) => row * columns + column;
  for (let row = left.length - 1; row >= 0; row -= 1) {
    for (let column = right.length - 1; column >= 0; column -= 1) {
      lcs[at(row, column)] = left[row] === right[column]
        ? 1 + lcs[at(row + 1, column + 1)]
        : Math.max(lcs[at(row + 1, column)], lcs[at(row, column + 1)]);
    }
  }

  const differences = window.slice(0, start).map(word => ({ kind: "match", word }));
  let matches = start;
  let row = 0;
  let column = 0;
  while (row < left.length || column < right.length) {
    if (row < left.length && column < right.length && left[row] === right[column]) {
      differences.push({ kind: "match", word: right[column] });
      matches += 1;
      row += 1;
      column += 1;
    } else if (row < left.length && (column === right.length || lcs[at(row + 1, column)] >= lcs[at(row, column + 1)])) {
      differences.push({ kind: "missing", word: left[row] });
      row += 1;
    } else {
      differences.push({ kind: "extra", word: right[column] });
      column += 1;
    }
  }
  return { differences, matches, compared: window.length, total: expected.length };
}
