// Русская речь питомца через доступный голос Web Speech API, включена по умолчанию.
// Браузер разрешает звук только после первого касания или нажатия клавиши.
(function (root) {
  'use strict';

  const synth = root.speechSynthesis;
  const supported = Boolean(synth && root.SpeechSynthesisUtterance);
  const key = 'hvostik.v2.voice';
  const tone = {
    cat: { pitch: 1.15, rate: 1.0 },
    dog: { pitch: 0.85, rate: 1.06 },
  };
  let enabled = true;
  let voice = null;
  let unlocked = false;

  try { enabled = root.localStorage.getItem(key) !== '0'; } catch { /* приватный режим: голос остаётся включён */ }

  function pickVoice() {
    if (!supported) return;
    const ru = synth.getVoices().filter((item) => item.lang?.toLowerCase().startsWith('ru'));
    voice = ru.find((item) => /natural|neural|premium|enhanced|milena|yuri/i.test(item.name))
      ?? ru.find((item) => /google/i.test(item.name)) ?? ru[0] ?? null;
  }
  if (supported) {
    pickVoice();
    synth.addEventListener?.('voiceschanged', pickVoice);
  }

  const unlock = () => { unlocked = true; };
  root.addEventListener('pointerdown', unlock, { once: true, capture: true });
  root.addEventListener('keydown', unlock, { once: true, capture: true });

  function stop() {
    if (supported) synth.cancel();
  }

  function say(text, species = 'cat', options = {}) {
    if (!supported || !enabled || !unlocked || !voice || !text) return false;
    stop();
    const utterance = new root.SpeechSynthesisUtterance(String(text).replace(/[«»]/g, ''));
    const base = tone[species] ?? tone.cat;
    utterance.lang = 'ru-RU';
    utterance.voice = voice;
    utterance.pitch = base.pitch;
    utterance.rate = base.rate * (options.child ? 0.93 : 1);
    utterance.volume = 1;
    synth.speak(utterance);
    return true;
  }

  // Сколько ждать до следующей фразы, чтобы питомец успел договорить.
  function duration(text) {
    if (!supported || !enabled || !unlocked || !voice || !text) return 0;
    const words = String(text).split(/\s+/).length;
    return Math.round(words * 420 + 1200);
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    try { root.localStorage.setItem(key, enabled ? '1' : '0'); } catch { /* не сохраняется — не страшно */ }
    if (!enabled) stop();
  }

  root.HVVoice = {
    supported,
    get enabled() { return enabled; },
    get speaking() { return supported && synth.speaking; },
    setEnabled, say, stop, duration,
  };
})(window);
