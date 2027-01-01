import test from "node:test";
import assert from "node:assert/strict";
import { createSpeechProvider } from "../js/voice.js";

// Síntesi de veu falsa: apunta què s'ha demanat llegir i deixa que la prova
// decideixi quan acaba cada fragment.
function fakeSpeech(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const spoken = [];
  const utterances = [];
  globalThis.window = {
    speechSynthesis: {
      getVoices: () => [{ name: "Veu", lang: "ca-ES", localService: true }],
      addEventListener() {},
      speak(utterance) { spoken.push(utterance.text); utterances.push(utterance); },
      cancel() {}, pause() {}, resume() {}
    },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } }
  };
  t.after(() => { delete globalThis.window; });
  const wait = () => t.mock.timers.tick(400);
  const finish = (utterance = utterances.at(-1)) => { utterance.onend(); wait(); };
  return { voice: createSpeechProvider(), spoken, utterances, wait, finish };
}

test("després de repetir un fragment, el dictat continua amb el següent", t => {
  const { voice, spoken, wait, finish } = fakeSpeech(t);
  voice.speak("Un. Dos. Tres.");
  wait();
  finish();
  assert.equal(voice.repeatLast(), true);
  finish();
  finish();
  assert.deepEqual(spoken, ["Un.", "Dos.", "Dos.", "Tres."]);
});

test("el final d'un fragment cancel·lat no fa avançar el dictat", t => {
  const { voice, spoken, utterances, wait, finish } = fakeSpeech(t);
  voice.speak("Un. Dos. Tres.");
  wait();
  voice.repeatLast();
  finish(utterances[0]);
  assert.deepEqual(spoken, ["Un.", "Un."]);
});

test("un cop aturada, la veu no continua amb el fragment següent", t => {
  const { voice, spoken, utterances, wait, finish } = fakeSpeech(t);
  voice.speak("Un. Dos.");
  wait();
  voice.stop();
  finish(utterances[0]);
  assert.deepEqual(spoken, ["Un."]);
  assert.equal(voice.repeatLast(), false);
});
