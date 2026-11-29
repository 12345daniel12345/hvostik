// Готовые русские MP3 для известных реплик; локальный Web Speech API — для изменяемых фраз.
// Звук включается по умолчанию после первого касания или нажатия клавиши.
(function (root) {
  'use strict';

  const synth = root.speechSynthesis;
  const files = root.HV_VOICE_FILES ?? {};
  const supported = Boolean(root.Audio || (synth && root.SpeechSynthesisUtterance));
  const key = 'hvostik.v2.voice';
  const tone = {
    cat: { pitch: 1.12, rate: 1.0 },
    dog: { pitch: 0.88, rate: 1.06 },
  };
  let enabled = true;
  let voice = null;
  let unlocked = false;
  let currentAudio = null;
  let playToken = 0;

  try { enabled = root.localStorage.getItem(key) !== '0'; } catch { /* приватный режим: голос остаётся включён */ }

  function pickVoice() {
    if (!synth) return;
    const ru = synth.getVoices().filter((item) => item.lang?.toLowerCase().startsWith('ru'));
    const local = ru.filter((item) => item.localService);
    voice = local.find((item) => /natural|neural|premium|enhanced|irina|pavel/i.test(item.name))
      ?? local[0] ?? ru[0] ?? null;
  }
  if (synth) {
    pickVoice();
    synth.addEventListener?.('voiceschanged', pickVoice);
  }

  const unlock = () => { unlocked = true; };
  root.addEventListener('pointerdown', unlock, { once: true, capture: true });
  root.addEventListener('keydown', unlock, { once: true, capture: true });

  function stop() {
    playToken += 1;
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
    }
    if (synth) synth.cancel();
  }

  function synthesize(text, species, options) {
    if (!synth || !root.SpeechSynthesisUtterance || !voice) return false;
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

  function say(text, species = 'cat', options = {}) {
    if (!enabled || !unlocked || !text) return false;
    stop();
    const clean = String(text).trim();
    const file = files[species]?.[clean];
    if (file && root.Audio) {
      const token = playToken;
      const audio = new root.Audio(`audio/${species}/${file}`);
      currentAudio = audio;
      audio.preload = 'auto';
      audio.volume = 1;
      let failed = false;
      const fallback = () => {
        if (failed || token !== playToken) return;
        failed = true;
        if (currentAudio === audio) currentAudio = null;
        synthesize(clean, species, options);
      };
      audio.addEventListener('error', fallback, { once: true });
      audio.addEventListener('ended', () => { if (currentAudio === audio) currentAudio = null; }, { once: true });
      const playing = audio.play();
      if (playing?.catch) playing.catch(fallback);
      return true;
    }
    return synthesize(clean, species, options);
  }

  function duration(text) {
    if (!enabled || !unlocked || !text) return 0;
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
    get speaking() { return Boolean(currentAudio && !currentAudio.paused) || Boolean(synth?.speaking); },
    setEnabled, say, stop, duration,
  };
})(window);
