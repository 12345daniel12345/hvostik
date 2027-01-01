// Живой вагон: дорога до Тулы. Ребёнок показывает за окно, Пряник смотрит туда и оглядывается на него.
// Ролик не запускается: пейзаж едет сам отдельным слоем, а по снятым кадрам движется «место» кота.
// Кадры лежат одним файлом vagon/kadry.bin. Проба — «Проба/Живой вагон», владелец принял 25.12.2026.
(function (g) {
  'use strict';
  const DIR = 'day/vagon/', Q = location.search;
  const IW = 720, IH = 1280, PX = 244, PY = 380, PW = 476, PH = 756, GW = 280, GH = 832, FPS = 24, PAN = .35;
  const FAST_RIDE = /[?&]ride=(\d+)/.exec(Q), RIDE = FAST_RIDE ? +FAST_RIDE[1] : 75;      // сколько секунд едем до того, как поезд начнёт тормозить
  const FIRST = {ch: 70, fl: 60, A: 1, B: 0}, LAST = {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const near = (dt, time) => 1 - Math.exp(-dt / time);
  const chance = Math.random;

  // Кадры берём заранее, пока идёт ролик посадки. Не вышло — следующий вызов попробует снова.
  let pack = null;
  function load() {
    const get = name => fetch(DIR + name).then(r => { if (!r.ok) throw Error(name + ' ' + r.status); return r; });
    return pack = pack || Promise.all([get('kadry.json').then(r => r.json()), g.HvWeb.frames(DIR + 'kadry.bin')]).then(([map, all]) => {
      for (const n in FIRST) LAST[n] = FIRST[n] + map[n].length - 2;
      const cut = (a, b, type) => all.slice(a, b, type);
      return {map, clip: (n, i) => cut(map[n][i - FIRST[n]], map[n][i - FIRST[n] + 1], 'image/webp'), part: (r, type) => cut(r[0], r[1], type)};
    }).catch(e => { pack = null; throw e; });
  }

  // host — экран игры, sound — включён ли звук, leave — темно и видна строка «Вот и Тула!», пора показывать приезд, lost — кадры не открылись.
  function open(host, {sound: loud = true, leave, lost, town = 'Вот и Тула!', linger = 1, long = RIDE}) {
    const stage = document.createElement('div');
    stage.id = 'vagon'; stage.setAttribute('aria-label', 'Пряник едет в поезде у окна. Ему можно показать, что за окном, и его можно погладить.');
    stage.innerHTML = '<p></p>'; stage.firstChild.textContent = town;
    host.appendChild(stage);
    let K = null, over = false, frameId = 0;
    const timers = [], later = (f, s) => timers.push(setTimeout(f, s * 1000));

    // ---------- Кадры ----------
    let canvas, gl, flat, plate, mask, flow, far, cat, shown = false;
    const cache = new Map(), KEEP = 44;
    let clock = 0, stalls = 0, moved = 0;
    function bring(blob, exact) {
      const c = {tex: null}, G = gl;
      c.wait = createImageBitmap(blob, exact ? {premultiplyAlpha: 'none', colorSpaceConversion: 'none'} : {}).then(m => {
        if (c.gone || over || G !== gl) { m.close(); return; }
        if (flat) { c.tex = m; return; }
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m);
        for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
        m.close(); c.tex = t;
      }).catch(() => {});
      return c;
    }
    function want(clip, i) {
      i = clamp(Math.round(i), FIRST[clip], LAST[clip]);
      const key = clip + i; let c = cache.get(key);
      if (!c) { c = bring(K.clip(clip, i)); c.key = key; cache.set(key, c); }
      c.used = clock; return c;
    }
    const drop = c => { c.gone = true; if (c.tex) flat ? c.tex.close() : gl.deleteTexture(c.tex); };
    function tidy() {
      if (cache.size <= KEEP) return;
      [...cache.values()].filter(c => c.used < clock).sort((a, b) => a.used - b.used).slice(0, cache.size - KEEP).forEach(c => { drop(c); cache.delete(c.key); });
    }

    // ---------- Картинка ----------
    function build(frag, names) {
      const p = gl.createProgram();
      const add = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); };
      add(gl.VERTEX_SHADER, 'attribute vec2 a;uniform vec4 view;varying vec2 q;void main(){vec2 t=vec2(a.x*.5+.5,.5-a.y*.5);q=view.xy+t*view.zw;gl_Position=vec4(a,0.,1.);}');
      add(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 q;' + frag);
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p);
      const u = {p}; for (const n of names) u[n] = gl.getUniformLocation(p, n); return u;
    }
    // Телефон может отобрать ускоренную графику посреди дороги: тогда ставим новый холст и едем с того же места.
    function surface() {
      if (canvas) canvas.remove();
      cache.clear(); bufA = null;
      canvas = document.createElement('canvas'); stage.insertBefore(canvas, stage.firstChild);
      gl = /[?&]flat/.test(Q) ? null : canvas.getContext('webgl', {alpha: false, antialias: false});
      if (gl && gl.isContextLost()) gl = null;
      if (!gl) flat = canvas.getContext('2d');
      if (!gl && !flat) { canvas.remove(); canvas = document.createElement('canvas'); stage.insertBefore(canvas, stage.firstChild); flat = canvas.getContext('2d'); }
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!over && !ended) surface(); });
      plate = bring(K.part(K.map.plate, 'image/webp')); mask = bring(K.part(K.map.mask, 'image/png'), true); flow = {};
      if (gl) {
        flat = null;
        for (const n in K.map.potok) flow[n] = bring(K.part(K.map.potok[n], 'image/png'), true);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        // Вагон и то, что за окном. Иней и рама в слое пейзажа неподвижны, край спрятан по раме.
        far = build(`uniform sampler2D plate,mask,a0,a1,b0,b1;uniform float fa,fb,m;
          void main(){vec2 s=q/vec2(${IW}.,${IH}.),u=q/vec2(${GW}.,${GH}.);vec3 c=texture2D(plate,s).rgb;
            float k=texture2D(mask,s).r*step(u.x,1.)*step(u.y,1.);
            vec3 l=mix(mix(texture2D(a0,u).rgb,texture2D(a1,u).rgb,fa),mix(texture2D(b0,u).rgb,texture2D(b1,u).rgb,fb),m);
            gl_FragColor=vec4(mix(c,l,k),1.);}`, ['view', 'plate', 'mask', 'a0', 'a1', 'b0', 'b1', 'fa', 'fb', 'm']);
        ['plate', 'mask', 'a0', 'a1', 'b0', 'b1'].forEach((n, i) => gl.uniform1i(far[n], i));
        // Кот. Между двумя съёмками он переходит по движению (flow), поэтому мордочка не двоится. Шерсть подаётся за пальцем.
        cat = build(`uniform sampler2D mask,a0,a1,b0,b1,flow;uniform float fa,fb,m,mc,useFlow,press;uniform vec2 head,lean,hand,drag;
          void main(){float k=texture2D(mask,q/vec2(${IW}.,${IH}.)).g;if(k<.004)discard;
            vec2 p=q;p-=lean*(1.-smoothstep(.25,1.,length((p-head)/vec2(185.,175.))));
            vec2 d=p-hand;float e=exp(-dot(d,d)/(46.*46.));p-=drag*e;p+=d*e*.055*press;
            vec2 z=vec2(${PW}.,${PH}.),u=(p-vec2(${PX}.,${PY}.))/z,h=clamp(u,.003,.997)*vec2(.5,1.);
            vec2 ab=(texture2D(flow,h).rg*255.-128.)*.25,ba=(texture2D(flow,h+vec2(.5,0.)).rg*255.-128.)*.25;
            if(useFlow<0.){vec2 t=ab;ab=ba;ba=t;}
            float o=abs(useFlow);vec2 ua=u-ab*m*o/z,ub=u-ba*(1.-m)*o/z;
            vec3 c=mix(mix(texture2D(a0,ua).rgb,texture2D(a1,ua).rgb,fa),mix(texture2D(b0,ub).rgb,texture2D(b1,ub).rgb,fb),mc);
            gl_FragColor=vec4(c*(1.-.10*e*press),k);}`, ['view', 'mask', 'a0', 'a1', 'b0', 'b1', 'flow', 'fa', 'fb', 'm', 'mc', 'useFlow', 'press', 'head', 'lean', 'hand', 'drag']);
        ['mask', 'a0', 'a1', 'b0', 'b1', 'flow'].forEach((n, i) => gl.uniform1i(cat[n], i));
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      fit();
    }
    const view = {x: 0, y: 0, w: IW, h: IH, css: 1};
    function fit() {
      if (!canvas) return;
      const w = stage.clientWidth, h = stage.clientHeight, d = Math.min(g.devicePixelRatio || 1, 2);
      if (!w || !h) return;
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
      const s = Math.max(w / IW, h / IH);
      view.css = s; view.w = w / s; view.h = h / s; view.x = PAN * (IW - view.w); view.y = (IH - view.h) / 2;   // узкий экран: у края окна меньше инея, у кота больше места справа
      if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    }

    // ---------- За окном: едет само, рука на него не влияет ----------
    // A — поле и ёлки, C — его продолжение (ёлка снята вдвое медленнее, поэтому кадры идут чаще), B — берёзы.
    const PART = {A: {set: 'A', from: 1, out: 209}, C: {set: 'A', from: 222, out: 358}, B: {set: 'B', from: 0, out: 180}};
    const FAST = 2.4, ORDER = ['A', 'C', 'B', 'A', 'B'], TREES = {A: [46, 150], C: [240], B: [10, 80]};
    let land, landOld, landFade, turnNo, rate, ride, arriving, tree;
    function road(dt) {
      ride += dt;
      if (!arriving && ride > long && land.part === 'A' && land.at < 200) arriving = true;
      const next = arriving && land.part === 'A' ? 'C' : ORDER[(turnNo + 1) % ORDER.length], quick = land.part === 'C' || land.part === 'A' && next === 'C' && land.at > 212;
      // На подъезде к Туле поезд замедляется: сначала на последней ёлке поля, потом до самой остановки.
      const slow = !arriving || land.part === 'B' ? 1 : land.part === 'A' ? mix(1, .78, smooth(170, 222, land.at)) : mix(.78, .2, smooth(222, 372, land.at));
      rate += (slow * (quick ? FAST : 1) - rate) * near(dt, .35);
      const from = land.at, step = c => { const at = Math.min(c.at + rate * FPS * dt, LAST[c.set]); if (want(c.set, Math.floor(at)).tex && want(c.set, Math.ceil(at)).tex) { c.at = at; moved = clock; } else stalls++; };
      step(land); if (landOld) step(landOld);
      if (landFade < 1 && want(land.set, land.at).tex) { landFade = Math.min(1, landFade + dt / .55); if (landFade >= 1) landOld = null; }
      if (TREES[land.part].some(t => from < t && land.at >= t)) tree = clock;
      if (land.part === 'A' && next === 'C') { if (land.at >= 222) { land.part = 'C'; turnNo++; } }
      else if (land.at >= PART[land.part].out && landFade >= 1 && !arriving) { landOld = land; land = {part: next, set: PART[next].set, at: PART[next].from}; landFade = 0; turnNo++; }
      for (let i = 0; i < (rate > 1.2 ? 14 : 7); i++) want(land.set, land.at + i);
      for (let i = 0; i < 3; i++) { if (land.at > PART[land.part].out - 30) want(PART[next].set, PART[next].from + i); }
    }

    // ---------- Место кота в снятых кадрах ----------
    // ch — основная съёмка: 72–84 открывает глаза, 84–96 жмурится, 122–246 сидит, 246–304 поворачивается к окну.
    // fl — вторая: 188–300 у окна, 300–368 сам оборачивается, дальше 68–107 смотрит на ребёнка, 108–188 возвращается к окну.
    // Все повороты сыграны вперёд, как сняты: глаза идут первыми, голова за ними.
    let now, old, fade, fadeTime, bend, state, since, way, turnAt, dwell, lastLook, looks;
    const log = [];
    function go(clip, at, time, speed, name, back) { old = now; now = {clip, at, speed}; fade = 0; fadeTime = time; bend = name ? {name, side: back ? -1 : 1} : null; }
    function be(s, time) { state = s; since = 0; turnAt = 0; dwell = time || 0; log.push([+clock.toFixed(2), s]); if (log.length > 300) log.shift(); }
    const ready = c => !!(want(c.clip, Math.floor(c.at)).tex && want(c.clip, Math.ceil(c.at)).tex);
    function run(c, dt) { const at = clamp(c.at + c.speed * FPS * dt, FIRST[c.clip], LAST[c.clip]); if (!ready({clip: c.clip, at})) { stalls++; return; } c.at = at; }
    let step = 0;
    const pace = (v, time) => { now.speed += (v - now.speed) * near(step, time || .14); };
    // Живёт на месте: бродит по спокойным кадрам туда и обратно, поворачивая плавно и каждый раз в другом месте.
    function wander(lo, hi, v) {
      if (now.at < lo) way = 1; else if (now.at > hi) way = -1; else if (since > turnAt) { if (turnAt) way = -way; turnAt = since + 1.6 + 2.6 * chance(); }
      if (now.at > hi - 5 && way > 0 || now.at < lo + 5 && way < 0) way = -way;
      pace(way * v, .28);
    }

    // ---------- Рука ----------
    const hand = {on: false, cat: false, glass: false, x: 0, y: 0, vx: 0, vy: 0, last: 0, pace: 0, moved: 0};
    let pet = 0, gap = 9, rough = 0, ask = 9, held = 0, asked = false, touch = 0;
    const HEAD = [430, 530];
    const onCat = (x, y) => { const dx = (x - HEAD[0]) / 150, dy = (y - HEAD[1]) / 140; return dx * dx + dy * dy < 1 || (x > 292 && x < 700 && y > 620 && y < 1120); };
    const onGlass = (x, y) => x < 272 && y < 800 - x * .33;
    function feel(dt) {
      if (clock - hand.moved > .12) { hand.pace *= Math.exp(-dt * 9); hand.vx *= Math.exp(-dt * 14); hand.vy *= Math.exp(-dt * 14); }
      const v = hand.pace / view.w, touching = hand.on && hand.cat;
      rough = clamp(rough + (touching && v > 2.6 ? dt * 2.4 : -dt * .9), 0, 1);
      const aim = !touching || rough > .55 ? 0 : v < .06 ? .35 : 1;
      pet += (aim - pet) * near(dt, aim > pet ? .18 : .45);
      if (touching) touch = gap > .1 ? 0 : touch + dt;
      gap = touching && rough < .55 ? 0 : gap + dt;
      ask = hand.on && hand.glass ? 0 : ask + dt;      // показывают за окно
      held = ask ? 0 : held + dt; if (!ask) asked = true;
    }

    // ---------- Как он себя ведёт ----------
    const scene = () => clock - tree < 2.2 || TREES[land.part].some(t => t > land.at && t - land.at < 36 * rate) || land.part !== 'B' && land.at > PART[land.part].out - 40;
    function live(dt) {
      since += dt; step = dt; lastLook += dt;
      const still = fade >= 1, petted = pet > .25, stroked = gap < (touch > .4 ? .8 : 1.5), shown = ask < .6, fresh = shown && held < 2.5;
      const toWindow = () => { go('ch', 246, .3, 1.1, now.at < 178 ? 'sit1' : 'sit2'); be('turn'); };
      const squint = (at, speed, name) => { go('ch', at, .4, speed, name); be('squint'); };
      if (state === 'sit') {
        wander(150, 242, .8);
        if (!still) return;
        if (petted) squint(118, -1.4, 'pet');
        else if (shown || arriving) toWindow();
        else if (since > dwell && (clock - tree < .3 || since > dwell + 5)) toWindow();      // сам что-то заметил
      } else if (state === 'turn') {
        pace(1.05);
        if (still && now.at >= 304) { go('fl', 250, .42, .8, 'win'); be('win', shown || asked ? .9 + .6 * chance() : 2.4 + 1.6 * chance()); }
      } else if (state === 'win') {
        wander(240, 298, .8);
        if (!still) return;
        if (petted) now.at < 200 ? squint(85, .5, 'petD') : squint(84, .5, 'petC');
        else if (arriving || fresh || since < dwell) return;
        else if (asked) { if (lastLook > 4.5 && (clock - tree > 1.2 || since > dwell + 1.5)) { asked = false; be('out'); } }      // ему показали: «видел?»
        else if (scene() && since < dwell + 5) return;      // едет ёлка или вот-вот въедут берёзы — досмотрит
        else be(!looks || chance() < .5 ? 'out' : 'away');      // первый взгляд на ребёнка обязателен: это приглашение
      } else if (state === 'out' || state === 'away') {      // сам отворачивается от окна: к ребёнку или на место
        const turning = now.at > 180;
        pace(!turning ? 1.1 : now.at < 300 ? 2.2 : now.at < 345 ? 1.25 : 1.6, .2);
        if (!still) return;
        if (petted && turning && (now.at < 312 || now.at > 324)) now.at < 312 ? squint(84, .5, 'petC') : now.at < 348 ? squint(98, -1, 'petO') : squint(118, -1.4, 'leave');
        else if (fresh && turning && now.at < 312) be('win', 1.6 + chance());
        else if (now.at >= 368 && state === 'out') go('fl', 68, .4, 1.1, 'loop');
        else if (now.at >= 368) { go('ch', 118, .42, 1, 'leave'); be('sit', 4 + 4 * chance()); }
        else if (!turning && now.at >= 86) { be('gaze'); lastLook = 0; looks++; }
      } else if (state === 'gaze') {      // смотрит на ребёнка; съёмка идёт только вперёд, взгляд не застывает
        pace(.55, .2);
        if (petted) be('lull');
        else if (now.at >= 107 || since > .5 && (fresh || arriving)) be('back');
      } else if (state === 'back') {
        pace(1.2, .2);
        if (petted) be('lull');
        else if (now.at >= 188) be('win', shown ? 1.6 : 2.6 + 3 * chance());
      } else if (state === 'lull') {      // погладили во время взгляда: сразу отводит глаза и жмурится
        pace(now.at < 150 ? 2.2 : 1.2, .12);
        if (now.at >= 156 && now.at <= 170) squint(96, -.6, 'petR');
        else if (now.at >= 181) squint(85, .5, 'petD');
      } else if (state === 'squint') {
        if (now.at > 95) pace(now.at > 98 ? -1.4 : -.8); else if (now.at < 86) pace(.7); else wander(86, 95, .15);
        // Открывает глаза, когда рука точно ушла с него, а не между двумя касаниями.
        if (still && since > 1 && (!stroked || held > .25 && gap > .5)) be('open');
      } else if (state === 'open') {      // перестали гладить: открыл глаза и оглянулся
        pace(-1);
        if (petted && since > .5) be('squint');
        else if (now.at <= 74) { if (shown || arriving) { go('fl', 206, .42, .8, 'openW'); be('win', 1.8 + chance()); } else { asked = false; go('fl', 314, .42, 1.1, 'openC'); be('out'); } }
      }
    }

    // ---------- Мелкие движения вслед за рукой ----------
    const lean = {x: 0, y: 0, vx: 0, vy: 0}, drag = {x: 0, y: 0}; let press = 0;
    function follow(dt) {
      const dx = hand.x - HEAD[0], dy = hand.y - HEAD[1], n = Math.hypot(dx, dy) || 1, show = hand.on && hand.glass && state !== 'sit' ? 4 : 0;
      const k = Math.max(pet * 6 * smooth(15, 110, n), show), tx = dx / n * k, ty = dy / n * k;
      lean.vx += ((tx - lean.x) * 38 - lean.vx * 11) * dt; lean.vy += ((ty - lean.y) * 38 - lean.vy * 11) * dt;
      lean.x += lean.vx * dt; lean.y += lean.vy * dt;
      const touching = hand.on && hand.cat, v = Math.hypot(hand.vx, hand.vy) || 1, g = touching ? Math.min(v * .012, 6) : 0, e = near(dt, .09);
      drag.x += (hand.vx / v * g - drag.x) * e; drag.y += (hand.vy / v * g - drag.y) * e;
      press += ((touching ? 1 : 0) - press) * near(dt, .14);
    }

    // ---------- Звук: колёса и мурчание ----------
    let sound = null, hush = 1;
    const wake = () => { if (sound) sound.ctx.resume(); };
    // Готовится до дороги, чтобы первое касание не замирало; звучать начинает, когда телефон разрешит.
    function tune() {
      const C = g.AudioContext || g.webkitAudioContext; if (!C || !loud) return;
      const ctx = new C(); sound = {ctx};
      const add = (name, blob, mixTime) => {
        const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination);
        new Response(blob).arrayBuffer().then(b => ctx.decodeAudioData(b)).then(a => {
          if (over) return;
          // Кольцо без щелчка: конец записи вмешан в её начало.
          const n = Math.floor(a.sampleRate * mixTime), skip = Math.floor(a.sampleRate * .08), L = a.length - n - 2 * skip, o = ctx.createBuffer(a.numberOfChannels, L, a.sampleRate);
          for (let c = 0; c < a.numberOfChannels; c++) { const f = a.getChannelData(c), t = o.getChannelData(c); for (let i = 0; i < L; i++) t[i] = i < n ? f[skip + i] * Math.sqrt(i / n) + f[skip + L + i] * Math.sqrt(1 - i / n) : f[skip + i]; }
          const src = ctx.createBufferSource(); src.buffer = o; src.loop = true; src.connect(gain); src.start(); sound[name] = {src, gain};
        }).catch(() => {});
      };
      add('purr', K.part(K.map.purr, 'audio/mpeg'), .6); add('train', K.part(K.map.train, 'audio/mpeg'), 1.5);
    }
    function hear() {
      if (!sound || sound.ctx.state !== 'running') return;
      const t = sound.ctx.currentTime;
      if (sound.purr) { const aim = hush * (pet > .08 ? .2 + .6 * pet : gap < 3 ? .14 : 0); sound.purr.gain.gain.setTargetAtTime(aim, t, aim > sound.purr.gain.gain.value ? .35 : 1.1); }
      if (sound.train) { const slow = arriving ? clamp(land.part === 'C' ? rate / FAST : rate, .22, 1) : 1; sound.train.gain.gain.setTargetAtTime(hush * (.5 - .16 * pet) * mix(.6, 1, slow), t, hush ? .5 : .9); sound.train.src.playbackRate.setTargetAtTime(mix(.55, 1, (slow - .22) / .78), t, .6); }
    }

    // ---------- Приехали ----------
    let ended = false;
    function arrive() {
      ended = true; hush = 0; hear(); hand.on = false; stage.classList.add('dark');
      later(() => stage.classList.add('read'), .7);
      later(() => { stage.classList.add('town'); leave(); }, 2.1);      // под строкой уже идёт приезд
      later(() => stage.classList.remove('read'), 2.1 + linger);      // дальше кот ловит снег или говорит, строка не мешает
      later(close, 4.8);
    }
    function start() {
      land = {part: 'A', set: 'A', at: 1}; landOld = null; landFade = 1; turnNo = 0; rate = 1; ride = 0; arriving = false; tree = -9;
      now = {clip: 'ch', at: 200, speed: .5}; old = null; fade = 1; fadeTime = .4; bend = null; way = 1; lastLook = 9; looks = 0;
      pet = rough = 0; gap = ask = 9; asked = false; be('sit', 5);
    }

    // ---------- Ход времени ----------
    const ENTRY = {sit: [['ch', 246, 1], ['ch', 118, -1]], turn: [['fl', 250, 1]], win: [['ch', 84, 1]], out: [['fl', 68, 1], ['ch', 98, -1], ['ch', 118, -1]], away: [['ch', 118, 1], ['ch', 98, -1]], gaze: [['ch', 96, -1]], back: [['ch', 96, -1], ['ch', 85, 1]], lull: [['ch', 96, -1], ['ch', 85, 1]], open: [['fl', 314, 1], ['fl', 206, 1]]};
    function ahead() {
      const s = now.speed < 0 ? -1 : 1;
      for (let i = -1; i < (Math.abs(now.speed) > 1.5 ? 12 : 8); i++) want(now.clip, Math.floor(now.at) + i * s);
      for (const [c, i, d] of ENTRY[state] || []) for (let k = 0; k < 3; k++) want(c, i + k * d);
    }
    function tick(dt) {
      clock += dt;
      if (ended) { hear(); return; }
      road(dt); feel(dt); live(dt);
      run(now, dt); if (old) run(old, dt);
      if (fade < 1 && ready(now)) { fade = Math.min(1, fade + dt / fadeTime); if (fade >= 1) old = null; }
      follow(dt); ahead(); tidy(); hear();
      if (arriving && land.part === 'C' && land.at >= 372) arrive();
      // Кадры перестали приходить: дорога не должна встать навсегда.
      else if (clock - moved > 8) { if (shown) arrive(); else fail(); }
    }
    // Медленно — соседние кадры перетекают. С обычной скоростью показываем снятый кадр целиком, иначе мордочка двоится.
    const part = (at, speed) => mix(at % 1 < .5 ? 0 : 1, at % 1, smooth(14.5, 12.5, Math.abs(speed) * FPS));
    const bind = (unit, c) => { if (!c.tex) return false; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, c.tex); return true; };
    const pair = c => [want(c.set || c.clip, Math.floor(c.at)), want(c.set || c.clip, Math.ceil(c.at))];
    const first = () => { if (!shown) { shown = true; stage.classList.add('go'); } };
    function draw() {
      if (ended || !plate.tex || !mask.tex) return;
      if (flat) { plain(); return; }
      let a = landOld || land, [x, y] = pair(a), [z, w] = pair(land);
      if (!x.tex || !y.tex) return; if (!z.tex || !w.tex) { z = x; w = y; }
      const c = old || now, [i, j] = pair(c); let [k, l] = pair(now);
      if (!i.tex || !j.tex) return; if (!k.tex || !l.tex) { k = i; l = j; }
      const f = bend && flow[bend.name] && flow[bend.name].tex ? flow[bend.name] : flow.sit1;
      if (!f.tex) return;
      gl.disable(gl.BLEND); gl.useProgram(far.p);
      [plate, mask, x, y, z, w].forEach((c, i) => bind(i, c));
      gl.uniform4f(far.view, view.x, view.y, view.w, view.h);
      gl.uniform1f(far.fa, part(a.at, rate)); gl.uniform1f(far.fb, part(land.at, rate)); gl.uniform1f(far.m, landOld ? smooth(0, 1, landFade) : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.useProgram(cat.p);
      [mask, i, j, k, l, f].forEach((c, i) => bind(i, c));
      gl.uniform4f(cat.view, view.x, view.y, view.w, view.h);
      gl.uniform1f(cat.fa, part(c.at, c.speed)); gl.uniform1f(cat.fb, part(now.at, now.speed)); gl.uniform1f(cat.m, old ? smooth(0, 1, fade) : 0);
      gl.uniform1f(cat.mc, old ? smooth(.33, .67, fade) : 0);      // форма переходит весь стык, сама картинка — только в середине: глаза не бледнеют
      gl.uniform1f(cat.useFlow, old && bend && f === flow[bend.name] ? bend.side : 0); gl.uniform1f(cat.press, press);
      gl.uniform2f(cat.head, HEAD[0], HEAD[1]); gl.uniform2f(cat.lean, lean.x, lean.y); gl.uniform2f(cat.hand, hand.x, hand.y); gl.uniform2f(cat.drag, drag.x, drag.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      first();
    }
    // Запасной вид без ускоренной графики: те же кадры и то же поведение, переходы простые.
    let bufA, bufB, cutA, cutB;
    function cutter(channel) {
      const c = document.createElement('canvas'); c.width = IW; c.height = IH; const p = c.getContext('2d', {willReadFrequently: true}); p.drawImage(mask.tex, 0, 0);
      const d = p.getImageData(0, 0, IW, IH); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i + channel]; p.putImageData(d, 0, 0); return c;
    }
    function plain() {
      if (!bufA) { cutA = cutter(0); cutB = cutter(1); bufA = document.createElement('canvas'); bufA.width = GW; bufA.height = GH; bufB = document.createElement('canvas'); bufB.width = PW; bufB.height = PH; }
      const s = canvas.width / view.w, top = view.y * s;
      const layer = (buf, cut, x, y, w, h, a, b, m, va, vb) => {
        const p = buf.getContext('2d'); p.globalCompositeOperation = 'source-over'; let any = false;
        const put = (c, alpha, v) => { const [r, q] = pair(c), k = part(c.at, v); if (!r.tex || !q.tex) return; any = true; p.globalAlpha = alpha; p.drawImage(k > .5 ? q.tex : r.tex, 0, 0); };
        put(a, 1, va); if (m > 0) put(b, m, vb); if (!any) return false;
        p.globalAlpha = 1; p.globalCompositeOperation = 'destination-in'; p.drawImage(cut, -x, -y); flat.drawImage(buf, (x - view.x) * s, y * s - top, w * s, h * s); return true;
      };
      flat.drawImage(plate.tex, -view.x * s, -top, IW * s, IH * s);
      const far = layer(bufA, cutA, 0, 0, GW, GH, landOld || land, land, landOld ? smooth(0, 1, landFade) : 0, rate, rate);
      const cat = layer(bufB, cutB, PX, PY, PW, PH, old || now, now, old ? smooth(.25, .75, fade) : 0, (old || now).speed, now.speed);
      if (far && cat) first();
    }

    // ---------- Касания ----------
    let finger = null;
    function place(x, y, t) {
      const d = Math.max(.004, t - hand.last);
      if (hand.on && d < .2) { const k = near(d, .05); hand.vx += ((x - hand.x) / d - hand.vx) * k; hand.vy += ((y - hand.y) / d - hand.vy) * k; hand.pace += (Math.hypot(x - hand.x, y - hand.y) / d - hand.pace) * near(d, .16); } else hand.vx = hand.vy = hand.pace = 0;
      if (Math.hypot(x - hand.x, y - hand.y) > .5) hand.moved = clock;
      hand.x = x; hand.y = y; hand.last = t; hand.cat = onCat(x, y); hand.glass = !hand.cat && onGlass(x, y);
    }
    function at(e) { const r = stage.getBoundingClientRect(); return [view.x + (e.clientX - r.left) / view.css, view.y + (e.clientY - r.top) / view.css]; }
    stage.addEventListener('pointerdown', e => { if (finger !== null) return; finger = e.pointerId; try { stage.setPointerCapture(finger); } catch (_) {} wake(); if (ended) return; hand.on = false; place(...at(e), e.timeStamp / 1000); hand.on = true; });
    stage.addEventListener('pointermove', e => { if (e.pointerId !== finger || ended) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (l.length ? l : [e]).forEach(c => place(...at(c), c.timeStamp / 1000)); });
    const off = e => { if (e.pointerId === finger) { finger = null; hand.on = false; } };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => stage.addEventListener(n, off));
    const hidden = () => { if (sound) document.hidden ? sound.ctx.suspend() : sound.ctx.resume(); };
    document.addEventListener('visibilitychange', hidden);
    g.addEventListener('resize', fit);

    function close() {
      if (over) return;
      over = true; timers.forEach(clearTimeout); cancelAnimationFrame(frameId);
      document.removeEventListener('visibilitychange', hidden); g.removeEventListener('resize', fit);
      if (sound) sound.ctx.close();
      cache.forEach(drop); cache.clear();
      const free = gl && gl.getExtension('WEBGL_lose_context'); if (free) free.loseContext();
      g.HvWeb.board(false); stage.remove();
    }
    function fail() { if (over) return; close(); lost(); }

    let prev = 0;
    const frame = t => { frameId = requestAnimationFrame(frame); const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t; if (document.hidden) return; tick(dt); if (!over) draw(); };
    g.HvWeb.board(true);
    g.HvWeb.patient(load()).then(k => { if (over) return; g.HvWeb.board(false); K = k; surface(); start(); tune(); frameId = requestAnimationFrame(frame); }).catch(fail);
    return {close, get info() { return {state, clip: now && now.clip, at: now && now.at, fade, pet, ask, stalls, looks, tex: cache.size, clock, ride, part: land && land.part, land: land && land.at, rate, arriving, ended, shown, flat: !!flat, sound: sound && sound.ctx.state}; }, get gl() { return gl; }};
  }

  g.HvVagon = {load, open: (host, o) => open(host, Object.assign({}, o, {long: FAST_RIDE ? RIDE : o.long || RIDE}))};
})(window);
