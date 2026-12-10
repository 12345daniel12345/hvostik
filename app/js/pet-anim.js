(function (root) {
  'use strict';

  function isSwipe(direction, dx, dy) {
    if (direction === 'side') return Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.25;
    if (direction === 'up') return -dy >= 44 && -dy > Math.abs(dx) * 1.25;
    if (direction === 'down') return dy >= 44 && dy > Math.abs(dx) * 1.25;
    return false;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { isSwipe };
    return;
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current;
  let speechEnds = 0;
  let speechTimer;

  function makeVideo(kind) {
    const video = document.createElement('video');
    video.className = `pet-video pet-video-${kind}`;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = kind === 'idle' ? 'auto' : 'none';
    video.src = `video/cat-home-${kind}.mp4?v=1`;
    return video;
  }

  // Чистовой фильм поездки со звуком: зациклен бесшовно на всю дорогу (решение владельца 03.12).
  const TRIP_FILM = 'train-cat-trip';
  // Фильм выезда из дома (сборы + выход, 32,8 с): один раз в начале поездки кота, без петли, затем дорога (владелец 05.12).
  const DEPARTURE_FILM = 'sbory-vykhod';
  const CLIP_VERSION = { [TRIP_FILM]: '20261203-music1', [DEPARTURE_FILM]: '20261206-mashina0205', 'cat-intro-nataly': '20261209-nataly1' };

  function makeSceneVideo(name) {
    const video = document.createElement('video');
    video.className = 'pet-video pet-video-scene';
    video.muted = true;
    video.defaultMuted = true;
    video.loop = name !== DEPARTURE_FILM;
    // Свой сведённый звук есть у дороги (40,6 с) и у выезда (32,8 с, микс 05.12) — оба по opt-in.
    if (name === TRIP_FILM || name === DEPARTURE_FILM) video.dataset.tripSound = '1';
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.preload = 'auto';
    video.src = `video/scenes/${name}.mp4?v=${CLIP_VERSION[name] ?? '20261202-original1'}`;
    return video;
  }

  let lastTap = 0;

  // Звук поезда только по opt-in: общий переключатель голоса включён и касание уже было.
  // Снятие muted на iPhone — только в момент жеста, иначе ролик со звуком останавливается.
  // На остальных платформах после первого взаимодействия со страницей звук возвращается сам —
  // иначе после 33-секундного фильма выезда дорога начиналась бы немой (аудит 05.12).
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
  function syncTripSound() {
    const clip = current?.querySelector('.pet-video-scene[data-trip-sound]');
    if (!clip) return;
    const voice = root.HVVoice;
    const optedIn = Boolean(voice?.enabled && voice?.unlocked);
    const activation = root.navigator.userActivation;
    const gesture = activation ? activation.isActive : Date.now() - lastTap < 1500;
    const allowed = gesture || (!isIOS && Boolean(activation?.hasBeenActive));
    clip.muted = !(optedIn && allowed);
  }

  function stopTalking() {
    clearTimeout(speechTimer);
    speechEnds = 0;
    if (!current) return;
    current.classList.remove('pet-talking', 'pet-speaking');
    current.querySelector('.pet-video-talk')?.pause();
  }

  function syncPlayback() {
    if (current?.dataset.clip) {
      const clip = current.querySelector('.pet-video-scene');
      if (document.hidden || motion.matches) {
        current.classList.remove('pet-live');
        clip?.pause();
      } else if (clip && !clip.ended) {
        clip.play().catch(() => {});
        syncTripSound();
      }
      return;
    }
    if (current?.dataset.frame !== 'cat-home') return;
    const idle = current.querySelector('.pet-video-idle');
    const talk = current.querySelector('.pet-video-talk');
    if (document.hidden || motion.matches) {
      current.classList.remove('pet-live', 'pet-talking');
      idle?.pause();
      talk?.pause();
      return;
    }
    idle?.play().catch(() => {});
    if (speechEnds > Date.now()) talk?.play().catch(() => {});
  }

  let live = null;

  function destroyLayer(layer) {
    if (!layer) return;
    layer.querySelectorAll('video').forEach((clip) => clip.pause());
    layer.liveCat?.destroy();
    layer.remove();
  }

  function retire(layer) {
    if (!layer) return;
    layer.classList.add('pet-previous');
    setTimeout(() => destroyLayer(layer), motion.matches ? 0 : 450);
  }

  // Живой питомец поверх чистого фона места. Если телефон не умеет WebGL — неподвижный кадр.
  function mountLive(stage, file, place, animal) {
    const key = `live:${animal}:${place}`;
    if (current?.dataset.file === key) return true;
    const layer = document.createElement('div');
    layer.className = 'pet-layer pet-live-scene';
    layer.dataset.file = key;
    layer.dataset.frame = 'live-cat';
    layer.dataset.place = place;
    layer.dataset.pet = animal;
    layer.innerHTML = '<div class="pet-frame"><img alt="" draggable="false"></div><div class="live-host"></div>';
    layer.querySelector('img').src = `img/bg/${place}.webp?v=20261129-winter1`;
    const host = layer.querySelector('.live-host');
    const cat = root.HVLiveCat?.create(host, animal);
    if (!cat) return false;
    stopTalking();
    stage.querySelectorAll('.pet-previous').forEach(destroyLayer);
    retire(current);
    layer.liveCat = cat;
    stage.append(layer);
    current = layer;
    live = cat;
    const fallback = () => {
      if (current !== layer) return;
      retire(layer);
      current = null;
      live = null;
      mount(stage, file, { video: false, animal });
    };
    cat.videos.idle.addEventListener('error', fallback, { once: true });
    setTimeout(() => { if (!cat.ready) fallback(); }, 6000);
    return true;
  }

  function mountFullScene(stage, file, name) {
    const key = `scene:${name}`;
    if (current?.dataset.file === key) return;
    stopTalking();
    const previous = current;
    stage.querySelectorAll('.pet-previous').forEach(destroyLayer);
    retire(previous);
    live = null;
    const layer = document.createElement('div');
    layer.className = 'pet-layer pet-full-scene';
    layer.dataset.file = key;
    layer.dataset.frame = file.split('/').at(-1);
    layer.dataset.video = 'true';
    layer.dataset.clip = name;
    layer.innerHTML = '<div class="pet-frame"><img alt="" draggable="false"></div>';
    const frame = layer.firstElementChild;
    frame.firstElementChild.src = `img/scenes/${name}.webp?v=20261129-winter1`;
    const clip = makeSceneVideo(name);
    clip.addEventListener('playing', () => {
      if (layer === current && !motion.matches && !document.hidden) layer.classList.add('pet-live');
    });
    clip.addEventListener('error', () => {
      // Если фильм не загрузился, уезжаем в ту же живую карту, а не в статичный постер.
      if (name === TRIP_FILM && layer === current) root.dispatchEvent(new CustomEvent('hvostik:trip-film-ended'));
      // Незагрузившийся фильм выезда просто пропускаем: дальше сразу зацикленная дорога.
      if (name === DEPARTURE_FILM && layer === current) root.dispatchEvent(new CustomEvent('hvostik:departure-ended'));
      clip.remove();
    });
    // Выезд играется один раз: по окончании переходим к зацикленной дороге.
    if (name === DEPARTURE_FILM) clip.addEventListener('ended', () => {
      if (layer === current) root.dispatchEvent(new CustomEvent('hvostik:departure-ended'));
    });
    frame.append(clip);
    stage.append(layer);
    current = layer;
    syncPlayback();
  }

  function mount(stage, file, { video = true, live: place = null, clip = null, animal = 'cat' } = {}) {
    if (clip) {
      mountFullScene(stage, file, clip);
      return;
    }
    if (place && mountLive(stage, file, place, animal)) return;
    if (current?.dataset.file === file && current.dataset.video === String(video)) return;
    stopTalking();
    const previous = current;
    stage.querySelectorAll('.pet-previous').forEach(destroyLayer);
    retire(previous);
    live = null;
    const layer = document.createElement('div');
    layer.className = 'pet-layer';
    layer.dataset.file = file;
    layer.dataset.frame = file.split('/').at(-1);
    layer.dataset.video = String(video);
    layer.innerHTML = '<div class="pet-frame"><img alt="" draggable="false"></div>';
    const frame = layer.firstElementChild;
    frame.firstElementChild.src = `img/${file}.webp?v=20261129-winter1`;
    if (file === 'cat-home' && video) {
      const idle = makeVideo('idle');
      const talk = makeVideo('talk');
      idle.addEventListener('playing', () => {
        if (!motion.matches && !document.hidden) layer.classList.add('pet-live');
      });
      talk.addEventListener('playing', () => {
        if (layer === current && speechEnds > Date.now() && !motion.matches && !document.hidden) {
          layer.classList.add('pet-talking');
        }
      });
      frame.append(idle, talk);
    }
    stage.append(layer);
    current = layer;
    syncPlayback();
  }

  function duration(line) {
    return Math.max(1650, line.trim().split(/\s+/).length * 390 + 680);
  }

  function talk(line) {
    if (!current || !line) return;
    stopTalking();
    if (motion.matches) return;
    if (live) {
      live.play('talk');
      return;
    }
    const ms = duration(line);
    speechEnds = Date.now() + ms;
    current.classList.add('pet-speaking');
    syncPlayback();
    speechTimer = setTimeout(stopTalking, ms);
  }

  function react(stage, kind) {
    stage.getAnimations().forEach((animation) => animation.cancel());
    if (motion.matches) return;
    if (live) {
      // Настоящая реакция из ролика вместо покачивания картинки.
      const clip = { head: 'pet', back: 'pet', belly: 'pet', eat: 'eat', love: 'joy', joy: 'joy' }[kind];
      if (clip) live.play(clip, true);
      return;
    }
    const transform = {
      head: 'translateY(2px) scale(1.012)',
      back: 'translateX(3px) scale(1.014)',
      belly: 'rotate(-.65deg) scale(1.021)',
      much: 'translateY(3px) scale(1.007)',
      eat: 'translateY(4px) scale(1.016)',
      love: 'translateY(-5px) scale(1.023)',
    }[kind];
    if (!transform) return;
    const frames = [{ transform: 'none' }, { transform }, { transform: 'none' }];
    if (kind === 'eat') frames.splice(2, 0, { transform: 'translateY(1px)' }, { transform });
    stage.animate(frames, { duration: kind === 'eat' ? 550 : 420, easing: 'ease-in-out' });
  }

  async function fly(stage, markup, origin) {
    const frame = stage.getBoundingClientRect();
    const markers = getComputedStyle(current);
    const mouth = live?.mouth();
    const x = mouth ? mouth.x - frame.left : frame.width * parseFloat(markers.getPropertyValue('--bite-x')) / 100;
    const y = mouth ? mouth.y - frame.top : frame.height * parseFloat(markers.getPropertyValue('--bite-y')) / 100;
    if (motion.matches) return { x, y };
    const startX = origin.left + origin.width / 2 - frame.left;
    const startY = origin.top + origin.height / 2 - frame.top;
    const dx = x - startX;
    const dy = y - startY;
    const bite = document.createElement('span');
    bite.className = 'flying-treat';
    bite.style.left = `${startX}px`;
    bite.style.top = `${startY}px`;
    bite.innerHTML = markup;
    stage.append(bite);
    const animation = bite.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * .5}px), calc(-50% + ${dy * .6 - 30}px)) rotate(-13deg) scale(1.14)` },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.32)`, opacity: 0 },
    ], { duration: 480, easing: 'ease-out' });
    try { await animation.finished; } catch { /* Сцена могла закрыться во время полёта. */ }
    bite.remove();
    return { x, y };
  }

  function hearts(stage, x, y, markup, count) {
    if (motion.matches) return;
    const burst = document.createElement('span');
    burst.className = 'heart-burst';
    burst.style.left = `${x}px`;
    burst.style.top = `${y}px`;
    for (let i = 0; i < count; i++) {
      const particle = document.createElement('span');
      const spread = count === 1 ? 0 : i / (count - 1) - .5;
      particle.style.setProperty('--dx', `${spread * (count > 5 ? 132 : 72)}px`);
      particle.style.setProperty('--dy', `${-42 - Math.random() * 40}px`);
      particle.style.setProperty('--delay', `${i * (count > 5 ? 15 : 28)}ms`);
      particle.innerHTML = markup;
      burst.append(particle);
    }
    stage.append(burst);
    setTimeout(() => burst.remove(), 720);
  }

  // Повтор фильма поездки — только по явному действию владельца экрана, не автоматически.
  function replayClip() {
    const clip = current?.querySelector('.pet-video-scene');
    if (!clip) return;
    clip.currentTime = 0;
    if (clip.paused) clip.play().catch(() => {});
    syncTripSound();
  }

  document.addEventListener('visibilitychange', syncPlayback);
  const noteTap = () => { lastTap = Date.now(); syncTripSound(); };
  root.addEventListener('pointerdown', noteTap, true);
  root.addEventListener('keydown', noteTap, true);
  root.addEventListener('touchend', noteTap, true);
  root.addEventListener('hvostik:voice-mode', syncTripSound);
  motion.addEventListener('change', () => {
    if (motion.matches) stopTalking();
    syncPlayback();
  });
  // Где сейчас тело питомца на экране: для зон поглаживания (голова / спина / живот).
  function body() {
    const node = current?.querySelector(live ? '.live-cat' : '.pet-frame');
    if (!node) return null;
    const r = node.getBoundingClientRect();
    // У кота голова начинается на 24 % кадра, у пса с высокими ушами — на 20 %.
    const head = live?.species === 'dog' ? .2 : .24;
    return live ? { top: r.top + r.height * head, height: r.height * (1 - head), left: r.left, width: r.width } : r;
  }

  // Снятое действие питомца в месте: video/scenes/<имя>.mp4. Иначе остаётся живой экран.
  function scene(name) {
    if (!live || !name || motion.matches) return false;
    return live.scene(`video/scenes/${name}.mp4`);
  }

  root.HVPet = { mount, talk, stopTalking, react, fly, hearts, duration, isSwipe, body, scene, replayClip, isLive: () => Boolean(live) };
})(globalThis);
