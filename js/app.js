import { loadState, saveState } from "./storage.js";
import { createBundledAudioProvider, createSpeechProvider } from "./voice.js";
import { pickExercises } from "./session.js";
import { continueTarget, notebookEntries, progressFacts, sessionProgress } from "./home.js";
import { dictationScore, diffWords, normalizeDictation, stripWord, unifyApostrophes } from "./dictation.js";

const LEVEL_COUNT = 10;
const PASS_MARK = 0.8;
const labels = {
  gap: "Omple els buits",
  choice: "Tria la forma correcta",
  detect: "Detecta l'error",
  accents: "Accents i apostrofació",
  dictation: "Dictat amb veu"
};
const dialog = document.querySelector("#exercise-dialog");
const exerciseContent = document.querySelector("#exercise-content");
const feedbackRegion = document.querySelector("#session-feedback");
const actions = document.querySelector("#dialog-actions");
const voice = createSpeechProvider();
const bundledAudio = createBundledAudioProvider();
const feedbackSounds = {
  correct: new Audio(new URL("../correct.mp3", import.meta.url)),
  incorrect: new Audio(new URL("../incorrect.mp3", import.meta.url))
};
let state = loadState();
let levels = [];
let contentByLevel = new Map();
let draftAnswer = null;
let renderedDictationId = "";
let toastHandle = null;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function normalize(value) {
  return unifyApostrophes(value).toLocaleLowerCase("ca")
    .replace(/[¿?¡!,.;:…“”()]/gu, " ")
    .replace(/\s+/gu, " ").trim();
}

function reportError(message, error) {
  console.error(message, error);
  showToast(message);
}

function showToast(message) {
  const region = document.querySelector("#toast-region");
  region.innerHTML = `<div class="toast" role="status">${escapeHTML(message)}</div>`;
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => { region.replaceChildren(); }, 4200);
}

function playFeedbackSound(correct) {
  const sound = correct ? feedbackSounds.correct : feedbackSounds.incorrect;
  sound.pause();
  sound.currentTime = 0;
  const playback = sound.play();
  if (playback?.catch) {
    playback.catch(error => console.error("No s'ha pogut reproduir el so de la resposta.", error));
  }
}

function renderNotebook() {
  const notebook = document.querySelector("#notebook-content");
  const { items, more } = notebookEntries(state.mistakes, Date.now());
  if (!items.length) {
    notebook.innerHTML = `<p class="notebook-empty">Encara no hi ha errors desats. Quan en cometis un, hi trobaràs la regla i podràs reforçar-la en sessions futures.</p>`;
    return;
  }
  notebook.innerHTML = `<div class="error-list">${items.map(item => `
    <div class="error-rule"><span class="error-rule-text">${escapeHTML(item.rule)}</span><span class="error-rule-meta">${item.count} ${item.count === 1 ? "error" : "errors"} · repàs ${escapeHTML(item.when)}</span></div>
  `).join("")}</div>${more ? `<p class="notebook-more">i ${more} ${more === 1 ? "regla" : "regles"} més</p>` : ""}`;
}

function availableLevels() {
  return [...contentByLevel.keys()];
}

function renderHero() {
  const target = continueTarget(state, availableLevels());
  const facts = progressFacts(state, Date.now());
  const button = document.querySelector("#hero-continue");
  button.textContent = `${target.label} →`;
  button.dataset.level = String(target.level);
  document.querySelector("#fact-passed").textContent = facts.passed;
  document.querySelector("#fact-score").textContent = facts.lastScore;
  document.querySelector("#fact-review").textContent = String(facts.toReview);
}

function levelStatus(number) {
  if (state.completedLevels.includes(number)) return "completed";
  if (number <= state.unlockedLevel && contentByLevel.has(number)) return "in-progress";
  return "locked";
}

function renderLevels() {
  const grid = document.querySelector("#level-grid");
  const target = continueTarget(state, availableLevels());
  grid.innerHTML = levels.map(level => {
    const status = levelStatus(level.level);
    const result = state.levelResults[level.level];
    const current = status === "in-progress" && level.level === target.level;
    const score = Number.isFinite(result) ? ` · ${result} %` : "";
    const label = status === "completed" ? `✓ Superat${score}`
      : status === "locked" ? "Bloquejat" : `${current ? "En curs" : "Disponible"}${score}`;
    const detail = status === "locked" ? "Supera el nivell anterior" : level.focus;
    const progress = status === "locked" ? null : sessionProgress(state.sessions?.[level.level]);
    const bar = progress === null ? "" : `<span class="level-bar" aria-hidden="true"><i style="width:${Math.round(progress * 100)}%"></i></span>`;
    return `<button class="level-card ${status}${current ? " current" : ""}" data-level="${level.level}" ${status === "locked" ? "disabled" : ""} aria-label="Nivell ${level.level}: ${escapeHTML(level.title)}. ${label}">
      <span class="level-row"><span class="level-number">${level.level.toString().padStart(2, "0")}</span><span class="level-status">${label}</span></span>
      <span class="level-name">${escapeHTML(level.title)}</span>
      <span class="${status === "locked" ? "level-locked" : "level-focus"}">${escapeHTML(detail)}</span>
      ${bar}
    </button>`;
  }).join("");
  grid.querySelectorAll("[data-level]").forEach(button => button.addEventListener("click", () => beginLevel(Number(button.dataset.level))));
}

function allItems(level, session) {
  const data = contentByLevel.get(level);
  const dictation = data.texts.find(text => text.id === session.dictationId);
  return [{ type: "dictation", ...dictation, id: `dictation:${dictation.id}` }, ...session.exerciseItems];
}

function createSession(level) {
  const data = contentByLevel.get(level);
  const dictation = data.texts[Math.floor(Math.random() * data.texts.length)];
  const exercises = pickExercises(data.exercises, state.mistakes, Date.now());
  return {
    dictationId: dictation.id,
    itemIds: [`dictation:${dictation.id}`, ...exercises.map(item => item.id)],
    exerciseItems: exercises,
    index: 0,
    answers: {}
  };
}

function restoreSession(level) {
  const saved = state.sessions?.[level];
  if (!saved || saved.finished) return createSession(level);
  const data = contentByLevel.get(level);
  const itemIds = saved.itemIds;
  const dictationExists = data.texts.some(text => text.id === saved.dictationId);
  const exerciseIds = Array.isArray(itemIds) ? itemIds.slice(1) : [];
  const exerciseItems = exerciseIds.map(id => data.exercises.find(item => item.id === id));
  const answers = saved.answers;
  const canResume = Array.isArray(itemIds)
    && dictationExists
    && itemIds[0] === `dictation:${saved.dictationId}`
    && exerciseIds.length > 0
    && exerciseIds.length <= data.exercises.length
    && new Set(itemIds).size === itemIds.length
    && exerciseItems.every(Boolean)
    && Number.isInteger(saved.index)
    && saved.index >= 0
    && saved.index < itemIds.length
    && answers !== null
    && typeof answers === "object"
    && !Array.isArray(answers)
    && Object.entries(answers).every(([id, answer]) => itemIds.includes(id) && typeof answer?.correct === "boolean");

  if (!canResume) {
    console.warn(`La sessió desada del nivell ${level} és incompatible; se n'iniciarà una de nova.`);
    showToast("La sessió desada no era compatible i s'ha reiniciat. Els nivells superats es conserven.");
    return createSession(level);
  }

  return {
    dictationId: saved.dictationId,
    itemIds,
    exerciseItems,
    index: saved.index,
    answers
  };
}

function persistSession(level, session) {
  state.sessions[level] = {
    dictationId: session.dictationId,
    itemIds: session.itemIds,
    index: session.index,
    answers: session.answers,
    finished: Boolean(session.finished)
  };
  state.activeLevel = level;
  saveState(state);
}

function getRuleRecord(rule) {
  if (!state.mistakes[rule]) {
    state.mistakes[rule] = { count: 0, correctInRow: 0, nextReview: Date.now() };
  }
  return state.mistakes[rule];
}

function registerResult(rule, correct) {
  const existing = state.mistakes[rule];
  if (correct) {
    if (!existing) return;
    existing.correctInRow += 1;
    const intervals = [1, 3, 7, 14];
    const interval = intervals[Math.min(existing.correctInRow - 1, intervals.length - 1)];
    existing.nextReview = Date.now() + interval * 24 * 60 * 60 * 1000;
  } else {
    const record = getRuleRecord(rule);
    record.count += 1;
    record.correctInRow = 0;
    record.nextReview = Date.now() + 24 * 60 * 60 * 1000;
  }
}

function speakWarning() {
  if (!voice.isSupported()) {
    return "Aquest navegador no ofereix lectura en veu alta. Obre l'aplicació amb Microsoft Edge o Google Chrome per provar de carregar una veu catalana.";
  }
  if (!voice.getVoiceName()) {
    return "No s'ha trobat cap veu catalana al dispositiu. Obre l'aplicació amb Microsoft Edge o Google Chrome i comprova que hi hagi instal·lada una veu en català. Pots continuar el dictat llegint el text amb una altra persona.";
  }
  return "";
}

function renderPrompt(text, target) {
  const fragment = document.createDocumentFragment();
  const parts = text.split(/(\*\*.*?\*\*)/gu);
  parts.forEach(part => {
    const match = part.match(/^\*\*(.*?)\*\*$/u);
    if (!match) {
      fragment.append(document.createTextNode(part));
      return;
    }
    const word = match[1];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "error-word";
    button.textContent = word;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      const selected = button.classList.toggle("selected");
      button.setAttribute("aria-pressed", String(selected));
      const current = new Set(draftAnswer ?? []);
      if (selected) current.add(word);
      else current.delete(word);
      draftAnswer = [...current];
    });
    fragment.append(button);
  });
  target.replaceChildren(fragment);
}

function renderDictation(item) {
  const usesBundledAudio = Array.isArray(item.audio) && item.audio.length > 0;
  let speaker = usesBundledAudio ? bundledAudio : voice;
  let nativeVoiceAvailable = false;
  voice.setRate(0.8);
  bundledAudio.setRate(0.8);
  const card = document.createElement("div");
  card.className = "exercise-card";
  card.innerHTML = `<span class="exercise-type">${labels.dictation.toLocaleUpperCase("ca")}</span>
    <p class="exercise-prompt">Escolta el text i escriu-lo tal com l'has sentit.</p>
    <div class="voice-controls">
      <button class="button button-secondary" type="button" data-voice="play">Reprodueix</button>
      <button class="button button-quiet" type="button" data-voice="repeat">Repeteix l'últim fragment</button>
      <button class="button button-quiet" type="button" data-voice="slow">Velocitat lenta</button>
      <button class="button button-quiet" type="button" data-voice="normal">Velocitat normal</button>
      <button class="button button-quiet" type="button" data-voice="pause">Pausa</button>
      <label class="voice-control-setting">Velocitat <input aria-label="Velocitat de la veu" type="range" min="0.6" max="1.1" step="0.1" value="0.8" data-rate></label>
      <label class="voice-control-setting" data-pitch-setting ${usesBundledAudio ? "hidden" : ""}>To <input aria-label="To de la veu" type="range" min="0.8" max="1.2" step="0.1" value="1" data-pitch></label>
    </div>
    <p class="voice-message" data-voice-warning hidden></p>
    <textarea class="answer-input" rows="5" aria-label="Escriu el text del dictat" placeholder="Escriu aquí el text que has sentit..."></textarea>
    <p class="attribution">Text: ${escapeHTML(item.author)} · ${escapeHTML(item.license)}</p>
    ${usesBundledAudio ? '<p class="attribution">Veu sintètica: Piper, model «upc_ona» (dades UPC FestCat, <a href="https://creativecommons.org/licenses/by-sa/3.0/es/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0 ES</a>).</p>' : ""}`;
  exerciseContent.replaceChildren(card);
  const warning = card.querySelector("[data-voice-warning]");
  const textBox = card.querySelector("textarea");
  if (usesBundledAudio) {
    warning.hidden = false;
    warning.classList.add("voice-ready");
    warning.textContent = "Àudio inclòs, sense instal·lacions. Si Windows ofereix una veu catalana, instal·la-la a Configuració > Hora i idioma > Idioma i regió > Català > Opcions d'idioma; després, reinicia el navegador.";
  }
  voice.waitForVoices().then(availableVoices => {
    if (!dialog.open || renderedDictationId !== item.id) return;
    if (availableVoices.length && usesBundledAudio) {
      nativeVoiceAvailable = true;
      card.querySelector("[data-pitch-setting]").hidden = false;
      warning.hidden = false;
      warning.classList.add("voice-ready");
      warning.textContent = "S'utilitza la veu catalana disponible al navegador.";
    } else if (!availableVoices.length && !usesBundledAudio) {
      warning.hidden = false;
      warning.textContent = speakWarning();
    }
  });
  const speak = async () => {
    if (usesBundledAudio) {
      if (nativeVoiceAvailable) {
        bundledAudio.stop();
        if (voice.speak(item.text)) {
          speaker = voice;
          voice.setRate(card.querySelector("[data-rate]").value);
          voice.setPitch(card.querySelector("[data-pitch]").value);
          warning.hidden = true;
          return;
        }
      }
      speaker = bundledAudio;
      bundledAudio.setRate(card.querySelector("[data-rate]").value);
      warning.hidden = true;
      const started = speaker.speak(item.audio, () => {}, error => {
        warning.classList.remove("voice-ready");
        warning.hidden = false;
        warning.textContent = `No s'ha pogut reproduir el dictat inclòs. ${error.message}`;
      });
      if (!started) {
        warning.classList.remove("voice-ready");
        warning.hidden = false;
        warning.textContent = "Aquest dictat encara no té fitxers d'àudio.";
      }
      return;
    }
    const voices = await voice.waitForVoices();
    const warningText = !voices.length ? speakWarning() : "";
    warning.hidden = !warningText;
    warning.textContent = warningText;
    if (voices.length) {
      const started = voice.speak(item.text);
      if (!started) {
        warning.hidden = false;
        warning.textContent = speakWarning();
      }
    }
  };
  card.querySelector("[data-voice=play]").addEventListener("click", speak);
  card.querySelector("[data-voice=repeat]").addEventListener("click", () => {
    if (!speaker.repeatLast()) showToast("Reprodueix el dictat abans de repetir-ne un fragment.");
  });
  card.querySelector("[data-voice=slow]").addEventListener("click", () => {
    card.querySelector("[data-rate]").value = "0.7";
    voice.setRate(0.7);
    bundledAudio.setRate(0.7);
    speak();
  });
  card.querySelector("[data-voice=normal]").addEventListener("click", () => {
    card.querySelector("[data-rate]").value = "0.8";
    voice.setRate(0.8);
    bundledAudio.setRate(0.8);
    speak();
  });
  card.querySelector("[data-voice=pause]").addEventListener("click", event => {
    if (event.currentTarget.textContent === "Pausa") {
      speaker.pause();
      event.currentTarget.textContent = "Continua";
    } else {
      speaker.resume();
      event.currentTarget.textContent = "Pausa";
    }
  });
  card.querySelector("[data-rate]").addEventListener("input", event => {
    voice.setRate(event.target.value);
    bundledAudio.setRate(event.target.value);
  });
  card.querySelector("[data-pitch]")?.addEventListener("input", event => voice.setPitch(event.target.value));
  renderedDictationId = item.id;
  feedbackRegion.replaceChildren();
  actions.replaceChildren();
  addCheckButton(() => {
    const answer = textBox.value;
    const expected = normalizeDictation(item.text);
    const actual = normalizeDictation(answer);
    const correct = expected === actual;
    const score = correct ? 1 : dictationScore(expected, actual);
    const rule = "Repassa les regles del nivell: " + contentByLevel.get(Number(document.querySelector("#dialog-eyebrow").dataset.level)).focus + ".";
    showDictationFeedback(item.text, answer, correct, rule, score);
    finishAnswer(rule, correct, score);
  }, () => textBox.value.trim().length > 0);
}

function showDictationFeedback(expected, actual, correct, rule, score = correct ? 1 : 0) {
  const feedback = document.createElement("div");
  feedback.className = `feedback ${correct ? "correct" : "incorrect"}`;
  if (correct) {
    feedback.textContent = "Molt bé! Has escrit el dictat correctament.";
  } else {
    const differences = diffWords(expected, actual);
    const markup = differences.map(difference => {
      const title = difference.expected ? ` title="S'escriu: ${escapeHTML(difference.expected)}"` : "";
      return `<span class="${difference.kind === "correct" ? "diff-correct" : "diff-error"}"${title}>${escapeHTML(difference.word)}</span>`;
    }).join(" ");
    feedback.innerHTML = `<strong>Revisa les paraules marcades.</strong> Has escrit bé el ${Math.round(score * 100)} % del dictat.<p class="diff">${markup}</p><p>${escapeHTML(rule)}</p>`;
  }
  feedbackRegion.replaceChildren(feedback);
}

function renderExercise(item) {
  draftAnswer = null;
  if (item.type === "dictation") {
    renderDictation(item);
    return;
  }
  const card = document.createElement("div");
  card.className = "exercise-card";
  card.innerHTML = `<span class="exercise-type">${escapeHTML(labels[item.type].toLocaleUpperCase("ca"))}</span>
    <p class="exercise-prompt"></p>
    <p class="exercise-instruction">${item.type === "detect"
      ? "Clica les paraules que contenen errors d'ortografia. Si el text és correcte, no en seleccionis cap."
      : item.type === "accents" ? "Escriu la frase amb els accents i apòstrofs que hi falten."
        : item.type === "gap" ? "Escriu només la lletra o les lletres que falten."
          : "Tria o escriu la resposta correcta."}</p>`;
  const prompt = card.querySelector(".exercise-prompt");
  if (item.type === "detect") {
    renderPrompt(item.prompt, prompt);
  } else {
    prompt.textContent = item.prompt;
  }
  if (item.hint) {
    const hint = document.createElement("p");
    hint.className = "exercise-hint";
    hint.textContent = `Pista: ${item.hint}`;
    prompt.after(hint);
  }

  if (item.type === "choice") {
    const options = document.createElement("div");
    options.className = "option-list";
    item.options.forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option-button";
      button.textContent = option;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => {
        draftAnswer = option;
        options.querySelectorAll("button").forEach(candidate => {
          candidate.classList.toggle("selected", candidate === button);
          candidate.setAttribute("aria-pressed", String(candidate === button));
        });
      });
      options.append(button);
    });
    card.append(options);
  } else if (item.type === "gap" || item.type === "accents") {
    const input = document.createElement(item.type === "accents" ? "textarea" : "input");
    input.className = "answer-input";
    input.setAttribute("aria-label", item.type === "accents"
      ? "Escriu la frase corregida"
      : item.type === "gap" ? "Escriu les lletres que falten" : "Escriu la paraula que falta");
    if (item.type === "gap") input.maxLength = item.answer.length;
    if (item.type === "accents") input.rows = 2;
    input.addEventListener("input", () => { draftAnswer = input.value; });
    card.append(input);
  }
  exerciseContent.replaceChildren(card);
  feedbackRegion.replaceChildren();
  actions.replaceChildren();
  addCheckButton(() => {
    const answer = item.type === "detect" ? [...(draftAnswer ?? [])] : String(draftAnswer ?? "");
    let correct;
    if (item.type === "detect") {
      const expected = item.errors.map(stripWord).sort();
      const selected = answer.map(stripWord).sort();
      correct = expected.length === selected.length && expected.every((word, index) => word === selected[index]);
    } else {
      correct = normalize(answer) === normalize(item.answer);
    }
    showExerciseFeedback(item, correct);
    finishAnswer(item.rule, correct);
  }, () => item.type === "detect" || String(draftAnswer ?? "").trim().length > 0);
}

let currentSession = null;
let currentLevel = null;
let currentIndex = 0;

function addCheckButton(check, canCheck) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button button-primary";
  button.textContent = "Comprova la resposta";
  button.disabled = !canCheck();
  const input = exerciseContent.querySelector(".answer-input");
  if (input) input.addEventListener("input", () => { button.disabled = !canCheck(); });
  let checked = false;
  let next;
  if (input) {
    input.addEventListener("keydown", event => {
      const confirm = input.tagName === "TEXTAREA"
        ? (event.ctrlKey || event.metaKey) && event.key === "Enter"
        : event.key === "Enter";
      if (!confirm || event.repeat) return;
      event.preventDefault();
      if (checked) next?.click();
      else if (!button.disabled) button.click();
    });
  }
  exerciseContent.querySelectorAll(".option-button, .error-word").forEach(element => {
    element.addEventListener("click", () => { button.disabled = !canCheck(); });
  });
  button.addEventListener("click", () => {
    if (button.disabled || checked) return;
    checked = true;
    button.disabled = true;
    check();
    button.remove();
    next = document.createElement("button");
    next.type = "button";
    next.className = "button button-primary";
    next.textContent = currentIndex + 1 === currentSession.itemIds.length ? "Acaba la sessió" : "Continua";
    next.addEventListener("click", advanceSession);
    actions.replaceChildren(next);
  });
  actions.append(button);
}

function showExerciseFeedback(item, correct) {
  const result = document.createElement("div");
  result.className = `feedback ${correct ? "correct" : "incorrect"}`;
  result.textContent = correct ? `Correcte. ${item.rule}` : `Encara no. ${item.rule} Resposta correcta: ${item.answer ?? (item.errors.length ? item.errors.join(", ") : "no hi ha cap error")}.`;
  feedbackRegion.replaceChildren(result);
}

function finishAnswer(rule, correct, score = correct ? 1 : 0) {
  playFeedbackSound(correct);
  currentSession.answers[renderedDictationId || currentSession.itemIds[currentIndex]] = { correct, score };
  registerResult(rule, correct);
  persistSession(currentLevel, currentSession);
  document.querySelector("#session-progress-label").textContent = `${currentIndex + 1} / ${currentSession.itemIds.length}`;
  document.querySelector("#session-progress-bar").style.width = `${(currentIndex + 1) / currentSession.itemIds.length * 100}%`;
  if (!correct) {
    document.querySelector("#session-feedback .feedback")?.setAttribute("tabindex", "-1");
    document.querySelector("#session-feedback .feedback")?.focus();
  }
}

function advanceSession() {
  voice.stop();
  bundledAudio.stop();
  currentIndex += 1;
  currentSession.index = currentIndex;
  persistSession(currentLevel, currentSession);
  if (currentIndex >= currentSession.itemIds.length) {
    finishSession();
  } else {
    renderCurrentItem();
  }
}

function finishSession() {
  const answers = Object.values(currentSession.answers);
  const points = answers.reduce((total, result) => total + (result.score ?? (result.correct ? 1 : 0)), 0);
  const correctCount = answers.filter(result => result.correct).length;
  const percentage = Math.round(points / answers.length * 100);
  state.levelResults[currentLevel] = percentage;
  const passed = percentage >= PASS_MARK * 100;
  const hasNextLevel = contentByLevel.has(currentLevel + 1);
  if (passed && !state.completedLevels.includes(currentLevel)) {
    state.completedLevels.push(currentLevel);
    state.unlockedLevel = Math.max(state.unlockedLevel, Math.min(highestAvailableLevel(), currentLevel + 1));
  }
  currentSession.finished = true;
  persistSession(currentLevel, currentSession);
  state.activeLevel = null;
  saveState(state);
  renderLevels();
  renderNotebook();
  renderHero();
  const content = document.createElement("div");
  content.className = "celebration";
  content.innerHTML = `<div class="celebration-icon" aria-hidden="true">${passed ? "🎉" : "✏️"}</div>
    <h3>${passed ? "Nivell superat!" : "Bon esforç!"}</h3>
    <p>Has encertat ${correctCount} de ${answers.length} activitats (${percentage} %).</p>
    <p>${passed ? hasNextLevel ? "El nivell següent ja està desbloquejat." : "Has completat els nivells disponibles. Aviat hi haurà nous reptes." : "Cal arribar al 80 % per superar el nivell. Pots tornar-ho a provar quan vulguis."}</p>`;
  exerciseContent.replaceChildren(content);
  feedbackRegion.replaceChildren();
  actions.replaceChildren();
  const done = document.createElement("button");
  done.type = "button";
  done.className = "button button-secondary";
  done.textContent = "Torna als nivells";
  done.addEventListener("click", () => dialog.close());
  actions.append(done);
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "button button-primary";
  retry.textContent = passed && hasNextLevel ? "Continua al nivell següent" : "Repeteix el nivell";
  retry.addEventListener("click", () => {
    dialog.close();
    beginLevel(passed && hasNextLevel ? currentLevel + 1 : currentLevel);
  });
  actions.append(retry);
}

function renderCurrentItem() {
  const items = allItems(currentLevel, currentSession);
  const item = items.find(candidate => candidate.id === currentSession.itemIds[currentIndex]);
  if (!item) {
    const error = new Error(`Activitat desconeguda: ${currentSession.itemIds[currentIndex]}`);
    console.error("La sessió no conté l'activitat que tocava mostrar.", error);
    showToast("No s'ha pogut recuperar aquesta activitat. La sessió s'ha reiniciat.");
    currentSession = createSession(currentLevel);
    currentIndex = 0;
    persistSession(currentLevel, currentSession);
    renderCurrentItem();
    return;
  }
  document.querySelector("#dialog-eyebrow").textContent = `NIVELL ${currentLevel}`;
  document.querySelector("#dialog-eyebrow").dataset.level = String(currentLevel);
  document.querySelector("#dialog-title").textContent = contentByLevel.get(currentLevel).title;
  document.querySelector("#session-progress-label").textContent = `${currentIndex} / ${currentSession.itemIds.length}`;
  document.querySelector("#session-progress-bar").style.width = `${currentIndex / currentSession.itemIds.length * 100}%`;
  renderedDictationId = "";
  renderExercise(item);
}

function beginLevel(level) {
  if (!contentByLevel.has(level)) {
    showToast("Aquest nivell encara no té activitats publicades.");
    return;
  }
  currentLevel = level;
  currentSession = restoreSession(level);
  currentIndex = currentSession.index;
  if (currentSession.finished) {
    currentSession = createSession(level);
    currentIndex = 0;
  }
  const alreadyAnswered = Boolean(currentSession.answers[currentSession.itemIds[currentIndex]]);
  if (alreadyAnswered) {
    currentIndex += 1;
    currentSession.index = currentIndex;
  }
  state.activeLevel = level;
  persistSession(level, currentSession);
  if (currentIndex >= currentSession.itemIds.length) {
    finishSession();
  } else {
    renderCurrentItem();
  }
  dialog.showModal();
}

function validateLevelData(data) {
  if (!Array.isArray(data.texts) || data.texts.length < 15 || !Array.isArray(data.exercises) || data.exercises.length < 40) {
    throw new Error(`El nivell ${data.level} necessita almenys 15 textos i 40 exercicis.`);
  }
  const types = new Set(data.exercises.map(item => item.type));
  if (!["gap", "choice", "detect", "accents"].every(type => types.has(type))) {
    throw new Error(`El nivell ${data.level} no inclou tots els tipus d'exercici obligatoris.`);
  }
  if (new Set(data.exercises.map(item => item.id)).size !== data.exercises.length) {
    throw new Error(`El nivell ${data.level} conté identificadors d'exercici repetits.`);
  }
}

async function loadLevelData(level) {
  const response = await fetch(`./data/nivell-${level}.json`);
  if (!response.ok) throw new Error(`No s'ha pogut carregar el contingut del nivell ${level}.`);
  const data = await response.json();
  if (data.level !== level) throw new Error(`El fitxer del nivell ${level} declara el nivell ${data.level}.`);
  validateLevelData(data);
  return data;
}

function highestAvailableLevel() {
  return Math.max(1, ...contentByLevel.keys());
}

async function initialize() {
  renderNotebook();
  try {
    const metadataResponse = await fetch("./data/nivells.json");
    if (!metadataResponse.ok) throw new Error("No s'ha pogut carregar el mapa de nivells.");
    levels = await metadataResponse.json();
    if (!Array.isArray(levels) || levels.length !== LEVEL_COUNT) throw new Error("El mapa ha de contenir exactament deu nivells.");
    const loaded = await Promise.all(levels.filter(level => level.available).map(level => loadLevelData(level.level)));
    loaded.forEach(data => contentByLevel.set(data.level, data));
    if (!contentByLevel.size) throw new Error("Cap nivell té contingut publicat.");
    const top = highestAvailableLevel();
    state.unlockedLevel = Math.max(1, Math.min(top, state.unlockedLevel));
    state.completedLevels.forEach(level => { state.unlockedLevel = Math.max(state.unlockedLevel, Math.min(top, level + 1)); });
    renderLevels();
    renderHero();
  } catch (error) {
    reportError("No s'ha pogut iniciar l'aplicació. Serveix la carpeta per HTTP (Live Server o python3 -m http.server) i comprova que els fitxers de dades siguin vàlids.", error);
    document.querySelector("#level-grid").innerHTML = `<p role="alert">No s'han pogut carregar els nivells. Serveix la carpeta per HTTP i actualitza la pàgina.</p>`;
  }
}

dialog.addEventListener("close", () => {
  voice.stop();
  bundledAudio.stop();
  if (contentByLevel.size) {
    renderLevels();
    renderNotebook();
    renderHero();
  }
});
document.querySelector("#close-dialog").addEventListener("click", () => dialog.close());
document.querySelector("#hero-continue").addEventListener("click", event => {
  const level = Number(event.currentTarget.dataset.level);
  if (level) beginLevel(level);
});
document.querySelectorAll('.topbar nav a').forEach(link => link.addEventListener("click", () => {
  if (link.hash === "#quadern") renderNotebook();
}));

initialize();
