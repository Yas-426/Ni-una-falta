export const SESSION_EXERCISES = 30;

function shuffle(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function dueRuleSet(mistakes, now) {
  return new Set(Object.entries(mistakes)
    .filter(([, item]) => item.nextReview <= now)
    .map(([rule]) => rule));
}

// Tria els exercicis d'una sessió: primer els de regles que toca repassar
// (ordenats de més a menys errors) i, si en sobra lloc, d'altres a l'atzar.
export function pickExercises(exercises, mistakes, now, size = SESSION_EXERCISES, random = Math.random) {
  const due = dueRuleSet(mistakes, now);
  const priority = exercises
    .filter(item => due.has(item.rule))
    .sort((a, b) => mistakes[b.rule].count - mistakes[a.rule].count);
  const chosen = priority.slice(0, size);
  const rest = shuffle(exercises.filter(item => !chosen.includes(item)), random);
  return shuffle([...chosen, ...rest.slice(0, size - chosen.length)], random);
}
