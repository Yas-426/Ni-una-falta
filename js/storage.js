const STORAGE_KEY = "niUnaFalta.v1";

// El quadern desa cada falta amb el text de la regla. Si se'n corregeix una
// explicació, cal apuntar-la aquí (antiga → nova) o la falta quedaria al
// quadern amb el text equivocat i sense cap exercici per repassar-la.
export const RENAMED_RULES = {
  "Apostrofem l'article davant de vocal; àvia és esdrúixola i infusió és aguda acabada en vocal + s.":
    "Apostrofem l'article davant de vocal; àvia és esdrúixola i infusió és aguda acabada en vocal.",
  "Apostrofem l'article davant de vocal; Àngel és esdrúixola.":
    "Apostrofem l'article davant de vocal; Àngel és plana acabada en consonant (l) i porta accent."
};

function freshState() {
  return {
    unlockedLevel: 1,
    completedLevels: [],
    levelResults: {},
    mistakes: {},
    sessions: {},
    activeLevel: null
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return freshState();
    const parsed = JSON.parse(saved);
    if (!isRecord(parsed)) throw new TypeError("El progrés desat no té el format esperat.");
    const defaults = freshState();
    const mistakes = {};
    for (const [rule, value] of Object.entries(isRecord(parsed.mistakes) ? parsed.mistakes : {})) {
      if (!isRecord(value)) continue;
      const record = {
        count: Number.isFinite(value.count) ? Math.max(0, value.count) : 0,
        correctInRow: Number.isFinite(value.correctInRow) ? Math.max(0, value.correctInRow) : 0,
        nextReview: Number.isFinite(value.nextReview) ? value.nextReview : 0
      };
      const name = RENAMED_RULES[rule] ?? rule;
      const other = mistakes[name];
      mistakes[name] = other ? {
        count: other.count + record.count,
        correctInRow: Math.min(other.correctInRow, record.correctInRow),
        nextReview: Math.min(other.nextReview, record.nextReview)
      } : record;
    }

    return {
      ...defaults,
      ...parsed,
      unlockedLevel: Number.isInteger(parsed.unlockedLevel) ? parsed.unlockedLevel : defaults.unlockedLevel,
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter(level => Number.isInteger(level) && level >= 1 && level <= 10)
        : defaults.completedLevels,
      levelResults: isRecord(parsed.levelResults) ? parsed.levelResults : defaults.levelResults,
      mistakes,
      sessions: isRecord(parsed.sessions) ? parsed.sessions : defaults.sessions,
      activeLevel: Number.isInteger(parsed.activeLevel) ? parsed.activeLevel : defaults.activeLevel
    };
  } catch (error) {
    console.warn("No s'ha pogut llegir el progrés desat; se'n crearà un de nou.", error);
    return freshState();
  }
}

// Retorna false si el navegador no deixa desar (galetes bloquejades, sense
// espai): es pot continuar practicant, però el progrés es perdrà en tancar.
export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.warn("No s'ha pogut desar el progrés.", error);
    return false;
  }
}
