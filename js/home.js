// Dades que mostra la portada, calculades a partir del progrés desat.
// Funcions pures: no toquen el DOM ni el localStorage.

const DAY = 24 * 60 * 60 * 1000;
const TOTAL_LEVELS = 10;

export function sessionProgress(session) {
  if (!session || session.finished || !Array.isArray(session.itemIds) || !session.itemIds.length) return null;
  if (!Number.isInteger(session.index) || session.index <= 0) return null;
  return session.index / session.itemIds.length;
}

// Quin nivell ofereix el botó principal i amb quin text.
export function continueTarget(state, available) {
  const levels = [...available].sort((a, b) => a - b);
  const inProgress = levels.filter(level => sessionProgress(state.sessions?.[level]) !== null);
  if (inProgress.length) {
    const level = inProgress[inProgress.length - 1];
    return { level, label: `Continua el nivell ${level}` };
  }
  const pending = levels.filter(level => level <= state.unlockedLevel && !state.completedLevels.includes(level));
  if (pending.length) {
    const level = pending[pending.length - 1];
    const fresh = !state.completedLevels.length && level === levels[0];
    return { level, label: fresh ? `Comença el nivell ${level}` : `Continua el nivell ${level}` };
  }
  const last = levels[levels.length - 1] ?? 1;
  return { level: last, label: `Repassa el nivell ${last}` };
}

export function progressFacts(state, now) {
  const completed = state.completedLevels;
  const top = completed.length ? Math.max(...completed) : null;
  const score = top === null ? undefined : state.levelResults?.[top];
  const toReview = Object.values(state.mistakes ?? {}).filter(item => item.nextReview <= now).length;
  return {
    passed: `${completed.length} / ${TOTAL_LEVELS}`,
    lastScore: Number.isFinite(score) ? `${score} %` : "—",
    toReview
  };
}

export function reviewLabel(nextReview, now) {
  const days = Math.floor((nextReview - now) / DAY);
  if (days < 1) return "avui";
  if (days < 2) return "demà";
  return `en ${days} dies`;
}

export function notebookEntries(mistakes, now, limit = 6) {
  const sorted = Object.entries(mistakes ?? {})
    .sort((a, b) => a[1].nextReview - b[1].nextReview)
    .map(([rule, item]) => ({ rule, count: item.count, when: reviewLabel(item.nextReview, now) }));
  return { items: sorted.slice(0, limit), more: Math.max(0, sorted.length - limit) };
}
