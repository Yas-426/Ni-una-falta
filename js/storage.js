const STORAGE_KEY = "niUnaFalta.v1";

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
      mistakes[rule] = {
        count: Number.isFinite(value.count) ? Math.max(0, value.count) : 0,
        correctInRow: Number.isFinite(value.correctInRow) ? Math.max(0, value.correctInRow) : 0,
        nextReview: Number.isFinite(value.nextReview) ? value.nextReview : 0
      };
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
