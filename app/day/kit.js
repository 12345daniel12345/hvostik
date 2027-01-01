// «День с Пряником»: общие приёмы. Кадр во весь экран, ролик с остановками, потянуть настоящую вещь,
// тёплый блик вместо значков. Точки на картинке задаются в процентах самой картинки.
(function (g) {
  'use strict';
  const J = 'journeys/media/';
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let root, layer, media = null, tick = 0, live = 0;
  // Все отложенные шаги сцены гаснут вместе с ней.
  let jobs = [];
  function later(ms, fn) { const my = live, id = setTimeout(() => { if (my === live) fn(); }, ms); jobs.push(id); return id; }

  function mount(host) {
    root = el('<section id="day" hidden aria-label="Пряник"><div class="d-media"></div><div class="d-layer"></div><p class="d-line" role="status"></p></section>');
    host.appendChild(root);
    layer = root.querySelector('.d-layer');
    g.addEventListener('resize', place);
    document.addEventListener('visibilitychange', () => {
      if (!media || !media.video) return;
      if (document.hidden) media.video.pause(); else if (media.run) go(media.video);
    });
    root.addEventListener('pointerdown', () => hint.touch(), true);
    root.addEventListener('pointerup', () => hint.rest(), true);
    root.addEventListener('contextmenu', e => e.preventDefault());
    return root;
  }
  // Новая сцена: картинка может остаться, предметы и подсказки уходят.
  function clear(all) {
    live++;
    jobs.forEach(clearTimeout); jobs = [];
    cancelAnimationFrame(tick);
    hint.off();
    layer.textContent = '';
    line('');
    if (media) { media.run = null; media.marks.textContent = ''; }
    if (all) drop();
  }
  function drop() {
    if (!media) return;
    const v = media.video;
    media.box.remove(); media = null;
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
  }
  // Темнота между сценами: снаружи прошло время.
  function dusk(on) { root.classList.toggle('dusk', on); }
  // Звук ролика уходит вместе с картинкой.
  function quieter(v, ms) { const from = performance.now(), a = v.volume; (function f() { const k = 1 - (performance.now() - from) / ms; v.volume = Math.max(0, a * k); if (k > 0) requestAnimationFrame(f); })(); }
  function line(text) { root.querySelector('.d-line').textContent = text; }

  // ---------- Кадр ----------
  const SIZE = {'sbory-vykhod': [648, 1152], 'train-cat-trip': [648, 1152], 'tula-three-drops': [1280, 720], 'tula-room': [552, 932]};
  // Съёмки Сергиева Посада и Ярославля.
  ['posad-kupola', 'posad-polka', 'posad-bolshaya', 'posad-malenkaya', 'sergiev-posad-matryoshka-talk-nataly',
    'yaroslavl-strelka-talk-nataly', 'volga-medved', 'volga-lavka', 'volga-drug'].forEach(k => { SIZE[k] = [720, 1280]; });
  function frame(key, {video = false, fx = 50, src} = {}) {
    if (media && media.key === key) { media.fx = fx; place(); return media; }
    drop();
    const box = el('<div class="d-box"><img alt="" draggable="false" src="' + (src || J + key + '.webp') + '">' +
      (video ? '<video playsinline webkit-playsinline preload="auto"></video>' : '') + '<div class="d-marks"></div></div>');
    root.querySelector('.d-media').appendChild(box);
    const v = box.querySelector('video');
    media = {key, box, video: v, marks: box.querySelector('.d-marks'), fx, size: SIZE[key] || [540, 836], run: null};
    if (v) { v.src = J + key + '.mp4'; v.load(); }
    place();
    return media;
  }
  function place() {
    if (!media) return;
    const W = root.clientWidth, H = root.clientHeight, [w, h] = media.size, k = Math.max(W / w, H / h);
    const bw = w * k, bh = h * k, s = media.box.style;
    s.width = bw + 'px'; s.height = bh + 'px';
    s.left = clamp(W / 2 - bw * media.fx / 100, W - bw, 0) + 'px';
    s.top = (H - bh) / 2 + 'px';
  }
  function mark(node, x, y) { node.style.left = x + '%'; node.style.top = y + '%'; media.marks.appendChild(node); return node; }
  function put(node, x, y) { node.style.left = x + '%'; node.style.top = y + '%'; layer.appendChild(node); return node; }
  // Точка картинки на экране.
  function at(x, y) { const r = media.box.getBoundingClientRect(); return {x: r.left + r.width * x / 100, y: r.top + r.height * y / 100}; }
  function screen(x, y) { const r = root.getBoundingClientRect(); return {x: r.left + r.width * x / 100, y: r.top + r.height * y / 100}; }
  const mid = (n) => { const r = n.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; };

  // ---------- Звук ----------
  let voice = null;
  function soundOn() { try { return !g.PryanikCare || g.PryanikCare.status().sound; } catch (e) { return true; } }
  function say(name) {
    hush();
    if (!soundOn()) return;
    voice = new Audio(name.indexOf('/') < 0 ? J + name + '.mp3' : name);
    voice.play().catch(() => {});
  }
  function hush() { if (voice) { voice.pause(); voice = null; } }
  function chime(ok) {
    if (!soundOn()) return;
    const a = new Audio(ok ? 'media/purr.mp3' : 'media/mew.mp3');
    a.volume = ok ? .5 : .28; a.play().catch(() => {});
    if (ok) setTimeout(() => a.pause(), 1300);
  }

  // ---------- Ролик от секунды до секунды ----------
  function go(v) {
    let p;
    try { p = v.play(); } catch (e) { return; }
    // Телефон не дал включить со звуком — показываем без звука, история не должна встать.
    if (p) p.catch(() => { if (document.hidden || v.muted) return; v.muted = true; const q = v.play(); if (q) q.catch(() => {}); });
  }
  // cue: {at, run} — дело на ходу, ролик при этом не останавливается.
  function film(from, to, done, {volume = 1, cue = null} = {}) {
    const v = media.video, my = live;
    v.muted = !soundOn(); v.volume = volume;
    // Остановились и продолжаем с того же кадра: перематывать нельзя, будет рывок.
    if (Math.abs(v.currentTime - from) > .3) v.currentTime = from;
    const job = media.run = {to};
    let seen = -1, moved = performance.now();
    const end = () => { if (media && media.run === job) { media.run = null; v.pause(); done(); } };
    const watch = () => {
      if (my !== live || !media || media.run !== job) return;
      if (v.currentTime !== seen) { seen = v.currentTime; moved = performance.now(); if (v.currentTime > .02) media.box.classList.add('rolling'); }
      if (document.hidden) moved = performance.now();
      if (cue && v.currentTime >= cue.at) { const c = cue; cue = null; c.run(v); }
      // Ролик не открылся: остаётся картинка, путь продолжается.
      if ((v.currentTime >= to - .02 && !v.seeking) || v.ended || v.error || performance.now() - moved > 20000) { end(); return; }
      tick = requestAnimationFrame(watch);
    };
    go(v); watch();
  }
  // Открыли игру посреди пути: сразу показать кадр этой секунды.
  function still(t) { const v = media.video; if (v && Math.abs(v.currentTime - t) > .3) { v.currentTime = t; v.addEventListener('seeked', () => media && media.box.classList.add('rolling'), {once: true}); } }

  // ---------- Подсказка без значков ----------
  // По настоящей вещи (ручка двери, капля, рыбка в комнате) проходит тёплый блик.
  const hint = (function () {
    let plan = null, timer = 0, ray = null, anim = null;
    function hide() { clearTimeout(timer); if (anim) { anim.onfinish = null; anim.cancel(); anim = null; } if (ray) { ray.remove(); ray = null; } }
    function show() {
      const pts = plan && plan();
      if (!pts || pts.length < 2 || document.hidden) { rest(); return; }
      const base = root.getBoundingClientRect();
      ray = el('<div class="d-ray"></div>'); root.appendChild(ray);
      const f = pts.map((p, i) => ({transform: 'translate(' + (p.x - base.left) + 'px,' + (p.y - base.top) + 'px)', opacity: i === pts.length - 1 ? 0 : 1}));
      f.unshift(Object.assign({}, f[0], {opacity: 0}));
      anim = ray.animate(f, {duration: 1000 + 220 * pts.length, easing: 'ease-in-out'});
      anim.onfinish = () => { hide(); timer = setTimeout(show, 3000); };
    }
    function rest() { hide(); if (plan) timer = setTimeout(show, 3000); }
    // Один проход по всем вещам: блики зажигаются друг за другом, всё вместе занимает total мс.
    let row = [];
    function stop() { row.forEach(r => { clearTimeout(r.t); if (r.n) r.n.remove(); }); row = []; }
    function tour(fns, total, next) {
      hide(); stop(); plan = null;
      const step = total / (fns.length + .6);
      row = fns.map((fn, i) => {
        const r = {n: null};
        r.t = setTimeout(() => {
          const pts = fn(); if (!pts) return;
          const base = root.getBoundingClientRect(), to = p => 'translate(' + (p.x - base.left) + 'px,' + (p.y - base.top) + 'px) scale(1.25)';
          r.n = el('<div class="d-ray"></div>'); root.appendChild(r.n);
          r.n.animate([{transform: to(pts[0]), opacity: 0}, {transform: to(pts[0]), opacity: 1, offset: .35}, {transform: to(pts[1]), opacity: 0}], {duration: step * 1.6, easing: 'ease-in-out'}).onfinish = () => { if (r.n) r.n.remove(); };
        }, step * i);
        return r;
      });
      timer = setTimeout(next, total);
    }
    return {on(fn, soon) { hide(); stop(); plan = fn; timer = setTimeout(show, soon ? 1200 : 3000); }, off() { plan = null; hide(); stop(); }, touch() { hide(); stop(); }, rest, tour};
  })();

  // ---------- Потянуть ----------
  // Потянуть вниз (dy > 0) или вверх (dy < 0) на столько точек.
  function pull(node, dy, done, {follow = true} = {}) {
    let id = null, y0 = 0, off = false;
    node.classList.add('d-drag'); node.style.touchAction = 'none';
    node.onpointerdown = e => { if (off || !e.isPrimary) return; e.preventDefault(); id = e.pointerId; y0 = e.clientY; try { node.setPointerCapture(id); } catch (x) {} node.classList.add('held'); node.classList.remove('back'); };
    node.onpointermove = e => {
      if (e.pointerId !== id) return;
      const d = dy > 0 ? clamp(e.clientY - y0, 0, dy * 1.2) : clamp(e.clientY - y0, dy * 1.2, 0);
      if (follow) node.style.setProperty('--dy', d + 'px');
      if (Math.abs(d) >= Math.abs(dy)) { id = null; off = true; node.classList.remove('held'); done(); }
    };
    node.onpointerup = node.onpointercancel = e => { if (e.pointerId !== id) return; id = null; node.classList.remove('held'); node.classList.add('back'); node.style.setProperty('--dy', '0px'); };
    return {stop() { off = true; }, start() { off = false; node.classList.add('back'); node.style.setProperty('--dy', '0px'); }};
  }
  // ---------- Кадры под пальцем ----------
  // Перемотка ролика на телефоне дёргается, поэтому место, где движение ведёт ребёнок, лежит отдельными картинками.
  // Снимок n соответствует секунде from + n / 24 того же ролика.
  function strip(name, n, from) {
    const v = media.video, c = document.createElement('canvas'), my = live; let last = -1;
    c.width = 720; c.height = 1280; media.box.insertBefore(c, media.marks);
    const pics = Array.from({length: n}, (_, i) => { const p = new Image(); p.src = 'day/kadry/' + name + '-' + String(i).padStart(2, '0') + '.webp'; if (p.decode) p.decode().catch(() => {}); return p; });
    return {
      at: t => (t - from) * 24, n,
      show(k) { const i = clamp(Math.round(k), 0, n - 1), p = pics[i]; if (i === last || !p.complete || !p.naturalWidth) return; c.getContext('2d').drawImage(p, 0, 0, 720, 1280); last = i; c.style.opacity = 1; },
      // Дальше снова ролик: сначала он встаёт на ту же секунду, потом картинка уходит.
      play(t, to, done, opt) {
        let gone = false;
        const go2 = () => { if (gone || my !== live) return; gone = true; film(t, to, done, opt); setTimeout(() => { c.style.opacity = 0; }, 60); };
        if (Math.abs(v.currentTime - t) < .02) { go2(); return; }
        v.addEventListener('seeked', go2, {once: true}); later(500, go2); v.currentTime = t;
      }
    };
  }
  // Ждём живым кадром: туда-обратно между двумя снимками, со скоростью съёмки.
  function sway(s, a, b, start) {
    let k = start === undefined ? a : start, way = -1, prev = performance.now(), id = 0; const my = live;
    (function f() { if (my !== live) return; const now = performance.now(); k += way * (now - prev) / 1000 * 17; prev = now; if (k <= a) { k = a; way = 1; } else if (k >= b) { k = b; way = -1; } s.show(k); id = requestAnimationFrame(f); })();
    return {stop() { cancelAnimationFrame(id); return k; }};
  }
  // Вести палец по направлению way (точки экрана) — снимки от a до b идут за ним; past — где уже видно движение.
  // stay — отпустил, и всё осталось; иначе вещь сама возвращается. Кто только нажимает, тоже справится.
  function lead(node, s, way, {a, b, past = a, stay = false, wait = null, back = null}, done) {
    const len = Math.hypot(way[0], way[1]), my = live;
    let id = null, x0 = 0, y0 = 0, k = a, base = a, moved = false, tries = 0, off = false, slide = 0, rock = null;
    node.style.touchAction = 'none';
    const idle = () => { if (wait) rock = sway(s, wait[0], wait[1], k); };
    const set = n => { k = clamp(n, a, b); s.show(k); };
    const end = () => { if (off) return; off = true; cancelAnimationFrame(slide); if (my === live) done(); };
    function glide(n, ms, then) {
      cancelAnimationFrame(slide);
      const from = k, t0 = performance.now();
      (function f() { if (my !== live) return; const u = Math.min(1, (performance.now() - t0) / ms); set(from + (n - from) * u * (2 - u)); if (u < 1) slide = requestAnimationFrame(f); else if (then) then(); })();
    }
    idle();
    node.onpointerdown = e => {
      if (off || !e.isPrimary) return;
      e.preventDefault(); hint.touch(); id = e.pointerId; x0 = e.clientX; y0 = e.clientY; moved = false;
      if (rock) { k = Math.max(a, rock.stop()); rock = null; }
      cancelAnimationFrame(slide); base = k;
      try { node.setPointerCapture(id); } catch (x) {}
    };
    node.onpointermove = e => {
      if (e.pointerId !== id || off) return;
      const d = ((e.clientX - x0) * way[0] + (e.clientY - y0) * way[1]) / len;
      if (!moved && Math.abs(d) < 4) return;
      moved = true;
      // Первые 12 точек сразу доводят до места, где вещь пошла.
      const from = Math.max(base, past);
      if (d <= 0) set(stay ? base + d / len * (b - a) : base);
      else if (d < 12 && base < past) set(base + (past - base) * d / 12);
      else set(from + (d - (base < past ? 12 : 0)) / len * (b - past));
      if (k >= b - .3) { id = null; end(); }
    };
    node.onpointerup = node.onpointercancel = e => {
      if (e.pointerId !== id || off) return;
      id = null; tries++;
      const far = (k - a) / (b - a);
      if (far > .8 || tries >= 4) glide(b, 420, end);
      else if (stay) { if (!moved) glide(Math.min(b, k + (b - a) * .3), 380, () => { if (k >= b - .3) end(); }); }
      else if (!moved) glide(past + 1, 160, () => glide(a, 260, () => { if (back) back(); idle(); }));
      else glide(a, 420, () => { if (back) back(); idle(); });
    };
  }
  // Коснуться настоящей вещи на кадре.
  function touch(node, done) { node.style.touchAction = 'none'; node.onpointerdown = e => { if (!e.isPrimary) return; e.preventDefault(); node.onpointerdown = null; done(); }; }
  g.DayKit = {strip, sway, lead, touch, mount, clear, frame, mark, put, at, screen, mid, say, hush, chime, film, still, hint, pull, later, line, dusk, quieter, el, clamp, drop,
    get root() { return root; }, get layer() { return layer; }, get media() { return media; }, soundOn};
})(window);
