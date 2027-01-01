// Запасная комната для телефонов без быстрой графики: снятый Пряник в кресле, та же игра и те же касания.
// Отдаёт тот же набор, что и 3D-комната (PryanikRoom.reading), поэтому дом, поездки и книга работают без отличий.
(function (g) {
  'use strict';
  const room = g.PryanikRoom, care = g.PryanikCare, main = document.querySelector('main'), scene = document.getElementById('scene');
  const css = document.createElement('style');
  css.textContent = '#fl{position:absolute;left:0;right:0;top:-104px;bottom:0;overflow:hidden;background:#6b5136}' +
    '#fl video{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;object-position:58% 50%;opacity:0;transition:opacity .38s}#fl video.on{opacity:1}' +
    '@media(orientation:landscape) and (max-height:560px){#fl{top:0}}';
  document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'fl'; scene.appendChild(box);
  const reel = [0, 1].map(() => { const v = document.createElement('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.muted = true; box.appendChild(v); return v; });

  // Где что лежит на снимке комнаты: доли ширины и высоты кадра и радиус касания.
  const SPOT = {cat: [.5, .42, .2], fish: [.22, .605, .1], food: [.605, .842, .09], water: [.755, .842, .09], book: [.865, .465, .1], window: [.13, .22, .13]};
  const CLIP = {fish: 'fish', food: 'crunch', water: 'sip', window: 'window'}, DEED = {fish: 'play', water: 'water'};
  const cat = {state: 'visit', goal: 'visit', holding: false, ready: true};
  let front = 0, playing = '', dark = false, covered = false, sound = care.status().sound, asked = null, busy = false, held = 0, token = 0;

  function frame() { const r = box.getBoundingClientRect(), k = Math.max(r.width / 360, r.height / 640); return {r, w: 360 * k, h: 640 * k}; }
  function spot(name) {
    const m = main.getBoundingClientRect(), f = frame(), p = SPOT[name] || SPOT.cat;
    const x = f.r.left - m.left + (f.r.width - f.w) * .58 + p[0] * f.w, y = f.r.top - m.top + (f.r.height - f.h) * .5 + p[1] * f.h;
    return {x, y, on: x > 0 && x < m.width && y > 0 && y < m.height};
  }
  function hit(x, y) {
    const f = frame(); let best = '', d = 1;
    for (const k in SPOT) { const s = spot(k), q = Math.hypot(x - s.x, y - s.y) / Math.max(26, SPOT[k][2] * f.w); if (q < d) { d = q; best = k; } }
    return best;
  }

  // Следующий ролик встаёт под текущим и проявляется, когда уже есть кадр: чёрного мига нет.
  function show(name, loop, done) {
    const my = ++token, v = reel[1 - front], old = reel[front];
    playing = name; v.loop = !!loop; v.muted = loop || !sound; v.onended = null; v.src = 'media/' + name + '.mp4';
    let seen = false;
    const up = () => {
      if (seen || my !== token || v.currentTime <= 0) return;
      seen = true; front = 1 - front; v.classList.add('on'); old.classList.remove('on');
      setTimeout(() => { if (my === token) old.pause(); }, 420);
    };
    v.ontimeupdate = up;
    if (done) { let over = false; const end = () => { if (over || my !== token) return; over = true; done(); }; v.onended = end; v.onerror = end; }
    if (!covered) { const p = v.play(); if (p) p.catch(() => { v.muted = true; v.play().catch(() => {}); }); }
  }
  function rest() { busy = false; cat.state = cat.goal === 'sleep' ? 'sleep' : 'visit'; show(dark || cat.goal === 'sleep' ? 'dream' : 'room', true); }
  function once(name, clip, after) {
    busy = true; cat.goal = name; cat.state = name;
    show(clip, false, () => { cat.goal = 'visit'; if (after) after(); rest(); });
  }

  function act(k, direct) {
    asked = {name: k, at: performance.now()};
    if (k === 'read') { if (direct) { if (!busy) rest(); } else if (g.PryanikReading) g.PryanikReading.offer(); return; }      // direct — вернулись домой, книгу открывает только ребёнок
    if (k === 'sleep') { if (cat.goal !== 'sleep') { cat.goal = 'sleep'; rest(); } return; }
    if (cat.goal === 'sleep') { care.complete('wake'); cat.goal = 'visit'; if (!busy) rest(); if (k === 'visit' || k === 'cat') return; }
    if (k === 'food') {
      const st = care.status();
      if (!st.canFeed) { if (g.HvDay) g.HvDay.full(); return; }
      const dish = g.HvDay ? g.HvDay.dish(st.dishes) : 'chicken';
      once('food', CLIP.food, () => care.complete('food', dish)); return;
    }
    if (CLIP[k]) once(k, CLIP[k], () => { if (DEED[k]) care.complete(DEED[k]); });
  }

  // Гладим: пока палец на Прянике, он жмурится и мурлычет.
  let hand = null, purr = null, petted = false, late = 0;
  function pet(on) {
    if (on) {
      busy = cat.holding = true; cat.state = 'visit'; petted = false; held = performance.now(); show('rub', true);
      if (sound) { purr = new Audio('media/purr.mp3'); purr.loop = true; purr.volume = .68; purr.play().catch(() => {}); }
      late = setTimeout(() => { petted = true; care.complete('pet', 1); }, 900);
    } else if (cat.holding) {
      cat.holding = false; clearTimeout(late); if (purr) { purr.pause(); purr = null; }
      setTimeout(() => { if (!cat.holding) rest(); }, petted ? 500 : 900);
    }
  }
  scene.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    const m = main.getBoundingClientRect(), k = hit(e.clientX - m.left, e.clientY - m.top);
    if (!k || busy && k !== 'cat') return;
    hand = e.pointerId; try { scene.setPointerCapture(hand); } catch (x) {}
    if (k === 'cat') { if (cat.goal === 'sleep') act('visit'); else if (!busy) pet(true); } else act(k);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => scene.addEventListener(n, e => { if (e.pointerId === hand) { hand = null; pet(false); } }));

  // Кнопки шапки: крутить здесь нечего, звук тот же.
  ['orbit', 'pause'].forEach(id => { const b = document.getElementById(id); b.hidden = true; b.style.display = 'none'; });
  const bell = document.getElementById('sound');
  bell.setAttribute('aria-pressed', String(sound));
  bell.onclick = () => { sound = !sound; bell.setAttribute('aria-pressed', String(sound)); care.complete('sound', sound); if (!sound) { reel.forEach(v => { v.muted = true; }); if (purr) purr.pause(); } };

  function cover(on) { covered = on; if (on) { pet(false); reel.forEach(v => v.pause()); } else { const p = reel[front].play(); if (p) p.catch(() => {}); if (!busy) rest(); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pet(false); reel.forEach(v => v.pause()); } else if (!covered) reel[front].play().catch(() => {}); });

  care.enter();
  dark = document.documentElement.classList.contains('at-evening');
  const loader = document.getElementById('loading');
  rest();
  let open = false;
  const ready = () => {
    if (open) return; open = true;
    loader.style.transition = 'opacity .4s'; loader.style.opacity = '0'; loader.style.pointerEvents = 'none'; setTimeout(() => loader.remove(), 420);
    room.ready();
    room.reading = {act, cat, say() {}, cover, spot, front() {}, evening(on) { dark = !!on; if (!busy && !covered) rest(); }, get asked() { return asked; },
      lift() {}, near() {}, get busy() { return busy; }, get turned() { return true; }, souvenirs() {}, hide() {}, mouse() {}};
  };
  reel.forEach(v => v.addEventListener('timeupdate', () => { if (v.currentTime > 0) ready(); }));
  setTimeout(ready, 6000);
})(window);
