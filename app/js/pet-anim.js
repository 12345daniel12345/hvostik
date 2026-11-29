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

  function travelWindow() {
    const forest = (kind, baseHeight) => {
      const trees = Array.from({ length: 8 }, (_, i) => {
        const x = 40 + i * 80;
        const height = Math.round(baseHeight * (0.78 + (i % 3) * 0.16));
        const width = Math.round(height * 0.24);
        return `<g transform="translate(${x} 310)"><path d="M-3 0H3L2 ${-height}H-2Z" fill="currentColor"/>
          <ellipse cx="0" cy="${-height}" rx="${width}" ry="${Math.round(width * 1.3)}" fill="currentColor"/>
          <ellipse cx="${-width * 0.65}" cy="${-height * 0.72}" rx="${width * 0.75}" ry="${width}" fill="currentColor"/>
          <ellipse cx="${width * 0.65}" cy="${-height * 0.72}" rx="${width * 0.75}" ry="${width}" fill="currentColor"/></g>`;
      }).join('');
      return `<svg class="travel-forest travel-forest-${kind}" viewBox="0 0 1280 320" preserveAspectRatio="none" aria-hidden="true"><g>${trees}</g><g transform="translate(640 0)">${trees}</g></svg>`;
    };
    return `<div class="travel-window" aria-hidden="true">${forest('far', 70)}${forest('mid', 125)}${forest('near', 205)}</div>`;
  }

  function stopTalking() {
    clearTimeout(speechTimer);
    speechEnds = 0;
    if (!current) return;
    current.classList.remove('pet-talking', 'pet-speaking');
    current.querySelector('.pet-video-talk')?.pause();
  }

  function syncPlayback() {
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

  function retire(layer) {
    if (!layer) return;
    layer.querySelectorAll('video').forEach((clip) => clip.pause());
    layer.liveCat?.destroy();
    layer.classList.add('pet-previous');
    setTimeout(() => layer.remove(), motion.matches ? 0 : 450);
  }

  // Живой кот поверх чистого фона места. Если телефон не умеет WebGL — прежний неподвижный кадр.
  function mountLive(stage, file, place) {
    const key = `live:${place}`;
    if (current?.dataset.file === key) return true;
    const layer = document.createElement('div');
    layer.className = 'pet-layer pet-live-scene';
    layer.dataset.file = key;
    layer.dataset.frame = 'live-cat';
    layer.dataset.place = place;
    layer.innerHTML = '<div class="pet-frame"><img alt="" draggable="false"></div><div class="live-host"></div>';
    layer.querySelector('img').src = `img/bg/${place}.webp?v=1`;
    const host = layer.querySelector('.live-host');
    const cat = root.HVLiveCat?.create(host);
    if (!cat) return false;
    stopTalking();
    stage.querySelector('.pet-previous')?.remove();
    retire(current);
    layer.liveCat = cat;
    stage.append(layer);
    current = layer;
    live = cat;
    return true;
  }

  function mount(stage, file, { video = true, live: place = null } = {}) {
    if (place && mountLive(stage, file, place)) return;
    if (current?.dataset.file === file && current.dataset.video === String(video)) return;
    stopTalking();
    const previous = current;
    stage.querySelector('.pet-previous')?.remove();
    retire(previous);
    live = null;
    const layer = document.createElement('div');
    layer.className = 'pet-layer';
    layer.dataset.file = file;
    layer.dataset.frame = file.split('/').at(-1);
    layer.dataset.video = String(video);
    layer.innerHTML = '<div class="pet-frame"><img alt="" draggable="false"></div>';
    const frame = layer.firstElementChild;
    frame.firstElementChild.src = `img/${file}.webp?v=4`;
    if (file.endsWith('-train')) frame.insertAdjacentHTML('beforeend', travelWindow());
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
      // Настоящая реакция кота из ролика вместо покачивания картинки.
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

  document.addEventListener('visibilitychange', syncPlayback);
  motion.addEventListener('change', () => {
    if (motion.matches) stopTalking();
    syncPlayback();
  });
  // Где сейчас тело питомца на экране: для зон поглаживания (голова / спина / живот).
  function body() {
    const node = current?.querySelector(live ? '.live-cat' : '.pet-frame');
    if (!node) return null;
    const r = node.getBoundingClientRect();
    // У живого кота голова начинается ~на 24 % высоты кадра, лапы — на 98 %.
    return live ? { top: r.top + r.height * .24, height: r.height * .74, left: r.left, width: r.width } : r;
  }

  // Ролик-действие кота в месте: video/scenes/<имя>.mp4. Есть не для всех мест — тогда просто живой кот.
  function scene(name) {
    if (!live || !name || motion.matches) return false;
    return live.scene(`video/scenes/${name}.mp4`);
  }

  root.HVPet = { mount, talk, stopTalking, react, fly, hearts, duration, isSwipe, body, scene, isLive: () => Boolean(live) };
})(globalThis);
