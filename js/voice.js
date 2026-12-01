const CA_VOICE = /^ca(?:-|$)/i;

function voiceRank(voice) {
  const name = voice.name.toLowerCase();
  return (name.includes("online") ? 4 : 0)
    + (name.includes("natural") ? 3 : 0)
    + (voice.lang.toLowerCase() === "ca-es" ? 2 : 0)
    + (voice.localService ? 0 : 1);
}

function splitIntoFragments(text) {
  return text.match(/[^.!?;,:]+[.!?;,:]?/g)?.map(part => part.trim()).filter(Boolean) ?? [text];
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
    utterance.onend = onEnd;
    utterance.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        console.error("La veu no ha pogut llegir el fragment.", event.error);
        ended();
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

  function speak(text, onComplete = () => {}) {
    if (!synthesis || !Utterance || !voices.length) return false;
    synthesis.cancel();
    clearTimeout(delayTimer);
    ended = onComplete;
    fragments = splitIntoFragments(text);
    fragmentIndex = 0;
    paused = false;
    waitingNext = false;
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
      synthesis.cancel();
      clearTimeout(delayTimer);
      paused = false;
      waitingNext = false;
      speakFragment(lastFragment, () => {});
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
      clearTimeout(delayTimer);
      paused = false;
      waitingNext = false;
      lastFragment = "";
      synthesis?.cancel();
    }
  };
}
