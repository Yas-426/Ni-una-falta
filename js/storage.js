const STORAGE_KEY = "niUnaFalta.v1";

function freshState() {
  return {
    unlockedLevel: 1,
    completedLevels: [],
    levelResults: {},
    mistakes: {},
    sessions: {},
    activeLevel: null,
    daily: { date: "", seconds: 0 },
    streak: { lastDate: "", count: 0 }
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return freshState();

  try {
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
      activeLevel: Number.isInteger(parsed.activeLevel) ? parsed.activeLevel : defaults.activeLevel,
      daily: isRecord(parsed.daily)
        ? {
          date: typeof parsed.daily.date === "string" ? parsed.daily.date : defaults.daily.date,
          seconds: Number.isFinite(parsed.daily.seconds) ? Math.max(0, parsed.daily.seconds) : defaults.daily.seconds
        }
        : defaults.daily,
      streak: isRecord(parsed.streak)
        ? {
          lastDate: typeof parsed.streak.lastDate === "string" ? parsed.streak.lastDate : defaults.streak.lastDate,
          count: Number.isFinite(parsed.streak.count) ? Math.max(0, parsed.streak.count) : defaults.streak.count
        }
        : defaults.streak
    };
  } catch (error) {
    console.warn("No s'ha pogut llegir el progrés desat; se'n crearà un de nou.", error);
    return freshState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function todayKey() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}
