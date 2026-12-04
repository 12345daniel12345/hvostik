// Голос питомца — только готовые записи (Yandex SpeechKit). Роботического синтеза нет:
// если записи для фразы нет (например, своё имя питомца), питомец молчит, а не говорит чужим голосом.
// Один проигрыватель на всё приложение: iPhone разрешает звук только элементу, который хотя бы раз
// запустили прямо из касания. Первое касание «открывает» его беззвучно, дальше реплики идут сами.
(function (root) {
  'use strict';

  const files = root.HV_VOICE_FILES ?? {};
  const supported = Boolean(root.Audio);
  const key = 'hvostik.v2.voice';
  const player = supported ? new root.Audio() : null;
  let enabled = true;
  let unlocked = false;
  let playToken = 0;
  let onEnd = null;

  try { enabled = root.localStorage.getItem(key) !== '0'; } catch { /* приватный режим: голос остаётся включён */ }

  const fileFor = (text, species) => files[species]?.[String(text ?? '').trim()];
  const firstFile = () => {
    for (const species of Object.keys(files)) {
      const name = Object.values(files[species])[0];
      if (name) return `audio/${species}/${name}`;
    }
    return '';
  };

  function finish(token) {
    if (token !== playToken || !onEnd) return;
    const done = onEnd;
    onEnd = null;
    done();
  }

  if (player) {
    player.preload = 'auto';
    player.addEventListener('ended', () => finish(playToken));
    player.addEventListener('error', () => { if (player.dataset.role === 'line') finish(playToken); });
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    const src = player && firstFile();
    if (!src) return;
    const token = playToken;
    player.dataset.role = 'unlock';
    player.muted = true;
    player.src = src;
    const started = player.play();
    const settle = () => {
      if (token !== playToken || player.dataset.role !== 'unlock') return;
      player.pause();
      player.muted = false;
    };
    if (started?.then) started.then(settle, settle);
    else settle();
  }
  root.addEventListener('pointerdown', unlock, { once: true, capture: true });
  root.addEventListener('keydown', unlock, { once: true, capture: true });
  root.addEventListener('touchend', unlock, { once: true, capture: true });

  function stop() {
    playToken += 1;
    onEnd = null;
    if (player && !player.paused) player.pause();
  }

  // Возвращает true, если запись запущена; options.onEnd вызывается один раз, когда она доиграла или сорвалась.
  function say(text, species = 'cat', options = {}) {
    stop();
    const file = fileFor(text, species);
    if (!enabled || !unlocked || !file || !player) return false;
    const token = playToken;
    onEnd = options.onEnd ?? null;
    player.dataset.role = 'line';
    player.muted = false;
    player.src = `audio/${species}/${file}`;
    const playing = player.play();
    if (playing?.catch) playing.catch(() => finish(token));
    return true;
  }

  function duration(text) {
    if (!text) return 0;
    const words = String(text).split(/\s+/).length;
    return Math.round(words * 420 + 1200);
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    try { root.localStorage.setItem(key, enabled ? '1' : '0'); } catch { /* не сохраняется — не страшно */ }
    if (!enabled) stop();
    root.dispatchEvent(new CustomEvent('hvostik:voice-mode', { detail: { enabled } }));
  }

  root.HVVoice = {
    supported,
    get enabled() { return enabled; },
    get unlocked() { return unlocked; },
    get speaking() { return Boolean(player && !player.paused && player.dataset.role === 'line'); },
    has: (text, species) => Boolean(fileFor(text, species)),
    setEnabled, say, stop, duration,
  };
})(window);
