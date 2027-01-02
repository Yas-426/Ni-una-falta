import { splitIntoFragments } from "./fragments.js";

const CA_VOICE = /^ca(?:-|$)/i;

function voiceRank(voice) {
  const name = voice.name.toLowerCase();
  return (name.includes("online") ? 4 : 0)
    + (name.includes("natural") ? 3 : 0)
    + (voice.lang.toLowerCase() === "ca-es" ? 2 : 0)
    + (voice.localService ? 0 : 1);
}

export function createSpeechProvider() {
  const synthesis = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;
  let voices = [];
  let fragments = [];
  let fragmentIndex = 0;
  let lastFragment = "";
  let rate = 0.9;
  let pitch = 1;
  let paused = false;
  let waitingNext = false;
  let delayTimer = null;
  let current = null;
  let ended = () => {};

  function refreshVoices() {
    voices = synthesis?.getVoices().filter(voice => CA_VOICE.test(voice.lang)) ?? [];
    voices.sort((a, b) => voiceRank(b) - voiceRank(a));
  }

  refreshVoices();
  if (synthesis) synthesis.addEventListener("voiceschanged", refreshVoices);

  function waitForVoices(timeout = 1800) {
    refreshVoices();
    if (voices.length || !synthesis) return Promise.resolve(voices);
    return new Promise(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        refreshVoices();
        resolve(voices);
      };
      const timer = setTimeout(finish, timeout);
      synthesis.addEventListener("voiceschanged", finish, { once: true });
    });
  }

  function speakFragment(text, onEnd) {
    const utterance = new Utterance(text);
    utterance.lang = "ca-ES";
    utterance.voice = voices[0];
    utterance.rate = rate;
    utterance.pitch = pitch;
    // Alguns navegadors avisen que ha acabat un fragment que s'ha cancel·lat:
    // només fa avançar el dictat el que s'està llegint ara.
    current = utterance;
    utterance.onend = () => { if (current === utterance) onEnd(); };
    utterance.onerror = event => {
      if (current !== utterance) return;
      if (event.error !== "canceled" && event.error !== "interrupted") {
        console.error("La veu no ha pogut llegir el fragment.", event.error);
        ended(event.error);
      }
    };
    synthesis.speak(utterance);
  }

  function scheduleNext() {
    if (paused) {
      waitingNext = true;
      return;
    }
    if (fragmentIndex >= fragments.length) {
      ended();
      return;
    }
    delayTimer = setTimeout(() => {
      delayTimer = null;
      if (paused) {
        waitingNext = true;
        return;
      }
      const fragment = fragments[fragmentIndex++];
      lastFragment = fragment;
      speakFragment(fragment, scheduleNext);
    }, 350);
  }

  function cancelCurrent() {
    clearTimeout(delayTimer);
    delayTimer = null;
    current = null;
    paused = false;
    waitingNext = false;
    synthesis?.cancel();
  }

  function speak(text, onComplete = () => {}) {
    if (!synthesis || !Utterance || !voices.length) return false;
    cancelCurrent();
    // Chrome i Edge mantenen la síntesi pausada després del cancel(): sense
    // aquest resume(), després de prémer Pausa no tornaria a sonar res.
    synthesis.resume();
    ended = onComplete;
    fragments = splitIntoFragments(text);
    fragmentIndex = 0;
    scheduleNext();
    return true;
  }

  return {
    waitForVoices,
    getVoiceName: () => voices[0]?.name ?? "",
    isSupported: () => Boolean(synthesis && Utterance),
    setRate: value => { rate = Number(value); },
    setPitch: value => { pitch = Number(value); },
    speak,
    repeatLast() {
      if (!lastFragment || !voices.length) return false;
      cancelCurrent();
      synthesis.resume();
      speakFragment(lastFragment, scheduleNext);
      return true;
    },
    pause() {
      if (!synthesis) return;
      paused = true;
      if (delayTimer) {
        clearTimeout(delayTimer);
        delayTimer = null;
        waitingNext = true;
      }
      synthesis.pause();
    },
    resume() {
      if (!synthesis || !paused) return;
      paused = false;
      synthesis.resume();
      if (waitingNext) {
        waitingNext = false;
        scheduleNext();
      }
    },
    stop() {
      cancelCurrent();
      lastFragment = "";
    }
  };
}

export function createBundledAudioProvider() {
  const player = new Audio();
  let fragments = [];
  let fragmentIndex = 0;
  let lastFragmentIndex = -1;
  let rate = 0.9;
  let paused = false;
  let waitingNext = false;
  let delayTimer = null;
  let ended = () => {};
  let failed = () => {};

  function reportPlaybackError(error) {
    if (error?.name !== "AbortError") {
      console.error("No s'ha pogut reproduir el fitxer d'àudio.", error);
      failed(error);
    }
  }

  function playCurrentFragment() {
    if (paused) {
      waitingNext = true;
      return;
    }
    if (fragmentIndex >= fragments.length) {
      ended();
      return;
    }

    lastFragmentIndex = fragmentIndex;
    player.src = fragments[fragmentIndex++];
    player.playbackRate = rate;
    player.onended = () => {
      if (paused) {
        waitingNext = true;
        return;
      }
      delayTimer = setTimeout(() => {
        delayTimer = null;
        playCurrentFragment();
      }, 350);
    };
    player.onerror = () => reportPlaybackError(player.error ?? new Error("Fitxer d'àudio no disponible."));
    const playback = player.play();
    if (playback?.catch) playback.catch(reportPlaybackError);
  }

  function playFragment(index) {
    clearTimeout(delayTimer);
    delayTimer = null;
    paused = false;
    waitingNext = false;
    player.pause();
    player.src = fragments[index];
    player.currentTime = 0;
    player.playbackRate = rate;
    player.onended = () => {
      if (fragmentIndex < fragments.length) {
        delayTimer = setTimeout(() => {
          delayTimer = null;
          playCurrentFragment();
        }, 350);
      } else {
        ended();
      }
    };
    player.onerror = () => reportPlaybackError(player.error ?? new Error("Fitxer d'àudio no disponible."));
    const playback = player.play();
    if (playback?.catch) playback.catch(reportPlaybackError);
  }

  return {
    speak(files, onComplete = () => {}, onError = () => {}) {
      if (!Array.isArray(files) || files.length === 0) return false;
      this.stop();
      fragments = [...files];
      fragmentIndex = 0;
      lastFragmentIndex = -1;
      paused = false;
      waitingNext = false;
      ended = onComplete;
      failed = onError;
      playCurrentFragment();
      return true;
    },
    setRate(value) {
      rate = Number(value);
      player.playbackRate = rate;
    },
    repeatLast() {
      if (lastFragmentIndex < 0) return false;
      playFragment(lastFragmentIndex);
      return true;
    },
    pause() {
      paused = true;
      if (delayTimer) {
        clearTimeout(delayTimer);
        delayTimer = null;
        waitingNext = true;
      }
      player.pause();
    },
    resume() {
      if (!paused) return;
      paused = false;
      if (waitingNext) {
        waitingNext = false;
        playCurrentFragment();
      } else {
        const playback = player.play();
        if (playback?.catch) playback.catch(reportPlaybackError);
      }
    },
    stop() {
      clearTimeout(delayTimer);
      delayTimer = null;
      paused = false;
      waitingNext = false;
      lastFragmentIndex = -1;
      player.onended = null;
      player.onerror = null;
      player.pause();
      player.removeAttribute("src");
      player.load();
    }
  };
}
