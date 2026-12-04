// Непрерывный звук пути в живом вагоне: поезд не замолкает после фильма.
// Только по opt-in: общий переключатель голоса + касание; снятие muted — в момент жеста.
// Под репликой Веры громкость опускается (duck), после реплики возвращается.
(function (root) {
  'use strict';

  const player = new Audio();
  player.src = 'audio/ambience/train.mp3?v=20261203-amb1';
  player.loop = true;
  player.preload = 'none';
  player.muted = true;

  const BASE = 0.35;
  const DUCK = 0.12;
  let active = false;
  let ducked = false;
  let lastTap = 0;

  function volume() { player.volume = ducked ? DUCK : BASE; }

  function sync() {
    const voice = root.HVVoice;
    const optedIn = Boolean(voice?.enabled && voice?.unlocked);
    const activation = root.navigator.userActivation;
    const gesture = activation ? activation.isActive : Date.now() - lastTap < 1500;
    player.muted = !(optedIn && gesture);
  }

  function start() {
    if (active) { sync(); return; }
    active = true;
    player.preload = 'auto';
    volume();
    // Воспроизведение всегда начинается беззвучным — инвариант приложения.
    player.muted = true;
    player.play().catch(() => {});
    sync();
  }

  function stop() {
    active = false;
    player.pause();
  }

  function duck(on) {
    ducked = Boolean(on);
    volume();
  }

  const tap = () => { lastTap = Date.now(); sync(); };
  root.addEventListener('pointerdown', tap, true);
  root.addEventListener('keydown', tap, true);
  root.addEventListener('touchend', tap, true);
  root.addEventListener('hvostik:voice-mode', sync);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) player.pause();
    else if (active) player.play().catch(() => {});
  });

  root.HVAmbience = { start, stop, duck, get active() { return active; }, get player() { return player; } };
})(window);
