// Calendari de repàs del quadern d'errors. Funció pura: no toca el DOM ni el
// localStorage, només l'objecte d'errors que rep.

const INTERVALS = [1, 3, 7, 14];

// Els repassos van per dies de calendari, com els mostra el quadern: una regla
// que toca «avui» es pot repassar a qualsevol hora.
function startOfDay(time, daysLater = 0) {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysLater).getTime();
}

export function registerResult(mistakes, rule, correct, now) {
  const record = mistakes[rule];
  if (!correct) {
    mistakes[rule] = { count: (record?.count ?? 0) + 1, correctInRow: 0, nextReview: startOfDay(now, 1) };
    return;
  }
  // Diversos exercicis d'una sessió comparteixen regla. Només compta l'encert
  // quan toca repassar: si no, tres encerts seguits l'ajornarien una setmana.
  if (!record || startOfDay(record.nextReview) > now) return;
  record.correctInRow += 1;
  record.nextReview = startOfDay(now, INTERVALS[Math.min(record.correctInRow, INTERVALS.length) - 1]);
}
