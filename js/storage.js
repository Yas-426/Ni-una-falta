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

export function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return freshState();

  try {
    return { ...freshState(), ...JSON.parse(saved) };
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
