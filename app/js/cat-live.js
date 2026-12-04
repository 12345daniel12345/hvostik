/* Живой кот «Хвостика» (стиль A, 28.11.2026): векторный персонаж из частей, оживлённый кодом в реальном времени.
   Без библиотек и сети. API: HVLiveCat.create(контейнер) → { setNeeds, talk, react, eat, sleep, destroy }. */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  // Зеркалит путь относительно x = 200: абсолютные x → 400 − x, относительные dx → −dx.
  const mirror = (d) => d.replace(/([MLCQSTmlcqst])([^MLCQSTZmlcqstz]*)/g, (_, cmd, args) => {
    const rel = cmd === cmd.toLowerCase();
    const nums = (args.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    const out = [];
    for (let i = 0; i < nums.length; i += 2) out.push(`${rel ? -nums[i] : 400 - nums[i]},${nums[i + 1]}`);
    return `${cmd}${out.join(' ')} `;
  });
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  const EAR = 'M104,128 C100,90 104,52 116,32 C122,24 130,24 136,30 C150,46 166,64 178,84 Z';
  const EAR_IN = 'M118,110 C116,84 119,60 126,46 C138,60 150,74 160,90 Z';
  const LEG = 'M164,354 C158,386 158,418 160,438 C162,447 188,447 190,438 C192,418 192,386 186,354 C182,345 168,345 164,354 Z';
  const WHISKERS = 'M150,198 L94,188 M150,205 L90,205 M150,212 L96,225';
  const STRIPES_SIDE = 'M112,312 q16,3 24,14 M108,340 q16,2 26,12 M110,370 q14,2 22,10';
  const STRIPES_CHEEK = 'M90,166 q16,1 24,10 M92,184 q13,2 20,9';
  const HEART = 'M0,4 C0,-3 -9,-5 -9,2 C-9,7 0,11 0,14 C0,11 9,7 9,2 C9,-5 0,-3 0,4 Z';

  const markup = `
  <svg class="live-cat" viewBox="0 0 400 480" xmlns="${NS}" role="img" aria-label="Кот">
    <defs>
      <radialGradient id="lc-fur" cx=".42" cy=".3" r=".8"><stop offset="0" stop-color="#FBC273"/><stop offset=".55" stop-color="#F1A04B"/><stop offset="1" stop-color="#DC8235"/></radialGradient>
      <radialGradient id="lc-body" cx=".45" cy=".25" r=".85"><stop offset="0" stop-color="#F8B663"/><stop offset=".6" stop-color="#EE9A45"/><stop offset="1" stop-color="#D47A30"/></radialGradient>
      <radialGradient id="lc-cream" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#FFF6E8"/><stop offset="1" stop-color="#F4D9B6"/></radialGradient>
      <linearGradient id="lc-scarf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93A651"/><stop offset="1" stop-color="#697C33"/></linearGradient>
      <linearGradient id="lc-bowl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9714B"/><stop offset="1" stop-color="#A9492E"/></linearGradient>
      <clipPath id="lc-clip-l"><circle cx="160" cy="158" r="26"/></clipPath>
      <clipPath id="lc-clip-r"><circle cx="240" cy="158" r="26"/></clipPath>
    </defs>
    <ellipse data-p="shadow" cx="200" cy="452" rx="118" ry="13" fill="#5A3214" opacity=".16"/>
    <g data-p="cat">
      <g data-p="tail">
        <path d="M282,430 C334,428 356,390 348,350 C342,318 322,302 332,278" fill="none" stroke="#E7913C" stroke-width="30" stroke-linecap="round"/>
        <path d="M282,430 C334,428 356,390 348,350 C342,318 322,302 332,278" fill="none" stroke="#CC7026" stroke-width="30" stroke-dasharray="7 23" stroke-dashoffset="-14" opacity=".75"/>
        <circle cx="332" cy="279" r="14" fill="#F7C98E"/>
      </g>
      <g data-p="body">
        <ellipse cx="128" cy="420" rx="42" ry="33" fill="url(#lc-body)"/>
        <ellipse cx="272" cy="420" rx="42" ry="33" fill="url(#lc-body)"/>
        <path d="M128,250 C104,292 96,372 108,420 C116,447 158,454 200,454 C242,454 284,447 292,420 C304,372 296,292 272,250 Z" fill="url(#lc-body)" stroke="#B9631F" stroke-opacity=".22" stroke-width="2"/>
        <ellipse cx="200" cy="328" rx="54" ry="60" fill="url(#lc-cream)"/>
        <path d="${STRIPES_SIDE}" fill="none" stroke="#CB6F24" stroke-width="6" stroke-linecap="round" opacity=".7"/>
        <path d="${mirror(STRIPES_SIDE)}" fill="none" stroke="#CB6F24" stroke-width="6" stroke-linecap="round" opacity=".7"/>
        <g data-p="legL"><path d="${LEG}" fill="url(#lc-body)"/><ellipse cx="174" cy="440" rx="20" ry="11" fill="url(#lc-cream)"/>
          <path d="M167,436 v6 M174,435 v7 M181,436 v6" stroke="#E2BE93" stroke-width="2" stroke-linecap="round"/></g>
        <g data-p="legR"><path d="${mirror(LEG)}" fill="url(#lc-body)"/><ellipse cx="226" cy="440" rx="20" ry="11" fill="url(#lc-cream)"/>
          <path d="M219,436 v6 M226,435 v7 M233,436 v6" stroke="#E2BE93" stroke-width="2" stroke-linecap="round"/></g>
      </g>
      <g data-p="scarf">
        <path d="M126,236 C158,262 242,262 274,236 C282,246 282,258 276,266 C244,292 156,292 124,266 C118,258 118,246 126,236 Z" fill="url(#lc-scarf)"/>
        <path data-p="ribs" fill="none" stroke="#56682A" stroke-width="2.4" stroke-linecap="round" opacity=".45"/>
        <g data-p="scarfEnd">
          <path d="M224,262 L262,266 L270,352 L234,356 Z" fill="url(#lc-scarf)"/>
          <path d="M231,282 L264,280 M232,302 L266,300 M233,322 L267,320 M234,342 L268,340" stroke="#56682A" stroke-width="2.4" opacity=".45"/>
          <path d="M238,356 v14 M246,355 v15 M254,355 v14 M262,354 v14" stroke="#7D9142" stroke-width="4" stroke-linecap="round"/>
        </g>
      </g>
      <g data-p="bowl" opacity="0">
        <ellipse cx="200" cy="452" rx="62" ry="10" fill="#5A3214" opacity=".18"/>
        <path d="M144,420 Q200,412 256,420 L246,448 Q200,456 154,448 Z" fill="url(#lc-bowl)"/>
        <ellipse data-p="food" cx="200" cy="420" rx="54" ry="9" fill="#C78C55"/>
        <path d="M164,419 q6,-6 12,0 M186,417 q6,-6 12,0 M208,417 q6,-6 12,0 M228,419 q6,-6 12,0" stroke="#A86E3E" stroke-width="3" fill="none" stroke-linecap="round"/>
      </g>
      <g data-p="head">
        <g data-p="earL"><path d="${EAR}" fill="url(#lc-fur)"/><path d="${EAR_IN}" fill="#F3A79A" opacity=".9"/></g>
        <g data-p="earR"><path d="${mirror(EAR)}" fill="url(#lc-fur)"/><path d="${mirror(EAR_IN)}" fill="#F3A79A" opacity=".9"/></g>
        <path d="M200,66 C268,66 312,108 312,166 C312,222 264,252 200,252 C136,252 88,222 88,166 C88,108 132,66 200,66 Z" fill="url(#lc-fur)" stroke="#B9631F" stroke-opacity=".2" stroke-width="2"/>
        <path d="M200,72 L200,98 M184,77 Q186,91 190,100 M216,77 Q214,91 210,100" stroke="#CF7326" stroke-width="6" stroke-linecap="round" fill="none"/>
        <path d="${STRIPES_CHEEK}" stroke="#CF7326" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="${mirror(STRIPES_CHEEK)}" stroke="#CF7326" stroke-width="5" stroke-linecap="round" fill="none"/>
        <ellipse cx="183" cy="201" rx="27" ry="19" fill="url(#lc-cream)"/>
        <ellipse cx="217" cy="201" rx="27" ry="19" fill="url(#lc-cream)"/>
        <ellipse cx="200" cy="215" rx="20" ry="12" fill="url(#lc-cream)"/>
        <ellipse data-p="blushL" cx="136" cy="207" rx="15" ry="9" fill="#F29C8F" opacity=".35"/>
        <ellipse data-p="blushR" cx="264" cy="207" rx="15" ry="9" fill="#F29C8F" opacity=".35"/>
        <g data-p="eyeL"><g clip-path="url(#lc-clip-l)">
          <g data-p="ballL"><circle cx="160" cy="158" r="25" fill="#5C351D"/><circle cx="160" cy="158" r="18" fill="#2C190F"/>
            <circle cx="168" cy="149" r="7.5" fill="#fff"/><circle cx="152" cy="166" r="3.6" fill="#fff" opacity=".85"/></g>
          <rect data-p="lidL" x="130" y="130" width="60" height="58" fill="#F1A14C"/>
        </g><path data-p="lineL" fill="none" stroke="#8A4A22" stroke-width="3.6" stroke-linecap="round"/></g>
        <g data-p="eyeR"><g clip-path="url(#lc-clip-r)">
          <g data-p="ballR"><circle cx="240" cy="158" r="25" fill="#5C351D"/><circle cx="240" cy="158" r="18" fill="#2C190F"/>
            <circle cx="248" cy="149" r="7.5" fill="#fff"/><circle cx="232" cy="166" r="3.6" fill="#fff" opacity=".85"/></g>
          <rect data-p="lidR" x="210" y="130" width="60" height="58" fill="#F1A14C"/>
        </g><path data-p="lineR" fill="none" stroke="#8A4A22" stroke-width="3.6" stroke-linecap="round"/></g>
        <path data-p="browL" d="M143,122 Q158,114 175,119" stroke="#C5702A" stroke-width="4.6" stroke-linecap="round" fill="none"/>
        <path data-p="browR" d="${mirror('M143,122 Q158,114 175,119')}" stroke="#C5702A" stroke-width="4.6" stroke-linecap="round" fill="none"/>
        <path d="M191,186 Q200,181 209,186 Q206,195 200,197 Q194,195 191,186 Z" fill="#E58A84"/>
        <g data-p="mouthOpen"><path d="M186,204 Q200,207 214,204 Q212,227 200,229 Q188,227 186,204 Z" fill="#6E2C27"/><ellipse cx="200" cy="222" rx="8" ry="5" fill="#EE8E92"/></g>
        <path data-p="mouthClosed" d="M200,197 L200,202 M187,203 Q193,211 200,202 Q207,211 213,203" stroke="#8A4A22" stroke-width="3" stroke-linecap="round" fill="none"/>
        <g data-p="whiskL"><path d="${WHISKERS}" stroke="#FFF6EA" stroke-width="2.2" stroke-linecap="round" opacity=".9"/></g>
        <g data-p="whiskR"><path d="${mirror(WHISKERS)}" stroke="#FFF6EA" stroke-width="2.2" stroke-linecap="round" opacity=".9"/></g>
      </g>
    </g>
    <g data-p="fx"></g>
  </svg>`;

  // Узор вязки на шарфе: короткие вертикальные «петли» вдоль дуги.
  function ribs() {
    let d = '';
    for (let x = 134; x <= 266; x += 9) {
      const k = (x - 200) / 76;
      const top = 250 + 10 * (1 - k * k);
      d += `M${x},${top.toFixed(1)} l0,${(14 - 4 * k * k).toFixed(1)} `;
    }
    return d;
  }

  const T = (parts) => parts.filter(Boolean).join(' ');
  const rot = (a, cx, cy) => `rotate(${a.toFixed(2)} ${cx} ${cy})`;
  const scl = (sx, sy, cx, cy) => `translate(${cx} ${cy}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-cx} ${-cy})`;

  function create(container, opts = {}) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.insertAdjacentHTML('beforeend', markup);
    const svg = container.lastElementChild;
    const p = {};
    svg.querySelectorAll('[data-p]').forEach((el) => { p[el.dataset.p] = el; });
    p.ribs.setAttribute('d', ribs());

    const needs = { mood: 70, hunger: 30, energy: 80, asleep: false };
    const cur = { lid: 0, happy: 0, brow: 0, browUp: 0, mouth: 0, tilt: 0, hx: 0, hy: 0, ear: 0, earDown: 0, lookX: 0, lookY: 0,
      squash: 0, bounce: 0, tail: 1, tailUp: 0, eyeScale: 1, purr: 0, bowl: 0, chomp: 0, blush: .35 };
    const tgt = Object.assign({}, cur);
    let reaction = null;          // { name, until, start }
    let talkUntil = 0;
    let blinkAt = performance.now() + rand(1500, 4000);
    let blinkStart = -1;
    let gazeAt = 0;
    let idleGaze = { x: 0, y: 0 };
    let pointer = null;           // { x, y, at } в координатах кота -1..1
    let earTwitch = { at: performance.now() + rand(2000, 5000), side: 1, start: -1 };
    let stretchAt = performance.now() + rand(9000, 16000);
    let raf = 0;
    let last = performance.now();
    const particles = [];
    const listeners = new Set();

    function emit(name) { listeners.forEach((fn) => fn(name)); }

    function heart(x, y, big) {
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('d', HEART);
      el.setAttribute('fill', big ? '#F06A73' : '#F48C8F');
      p.fx.append(el);
      particles.push({ el, x, y, vx: rand(-18, 18), vy: rand(-70, -40), life: 0, max: rand(1.1, 1.6), s: big ? rand(1.2, 1.6) : rand(.7, 1.1), kind: 'heart' });
    }
    function zed(x, y) {
      const el = document.createElementNS(NS, 'text');
      el.textContent = 'z';
      el.setAttribute('font-size', '22');
      el.setAttribute('font-weight', '700');
      el.setAttribute('fill', '#8F6A9E');
      el.setAttribute('font-family', 'Georgia, serif');
      p.fx.append(el);
      particles.push({ el, x, y, vx: rand(6, 14), vy: -22, life: 0, max: 2.4, s: rand(.8, 1.2), kind: 'z' });
    }
    function crumb(x, y) {
      const el = document.createElementNS(NS, 'circle');
      el.setAttribute('r', rand(1.6, 3));
      el.setAttribute('fill', '#B57A45');
      p.fx.append(el);
      particles.push({ el, x, y, vx: rand(-40, 40), vy: rand(-60, -20), life: 0, max: .7, s: 1, kind: 'crumb', g: 300 });
    }

    function react(name, ms) {
      const dur = ms ?? { pet_head: 1400, pet_back: 1400, pet_belly: 1500, pet_much: 2600, happy: 1300, surprise: 1100,
        eat_love: 2600, eat_ok: 2200, eat_refuse: 1500, boop: 700, wave: 1400 }[name] ?? 1200;
      reaction = { name, start: performance.now(), until: performance.now() + dur };
      if (name === 'eat_love' || name === 'eat_ok') { cur.bowl = Math.max(cur.bowl, .01); }
    }

    // Базовое выражение из потребностей.
    function base(now, t) {
      const sad = needs.hunger > 65 ? (needs.hunger - 65) / 35 : 0;
      const tired = needs.energy < 30 ? (30 - needs.energy) / 30 : 0;
      const glad = (needs.mood - 50) / 50;
      Object.assign(tgt, { lid: .08 + tired * .45, happy: 0, brow: -sad * .9 + glad * .15, browUp: glad * .3, mouth: 0, tilt: 0,
        hx: 0, hy: tired * 6, ear: glad * 4, earDown: sad * 10 + tired * 6, squash: 0, bounce: 0, tail: .7 + Math.max(0, glad) * .8,
        tailUp: glad * 6, eyeScale: 1, purr: 0, bowl: 0, chomp: 0, blush: .3 + Math.max(0, glad) * .15, lookX: 0, lookY: 0 });
      if (sad > .3 && Math.sin(t * .6) > .92) { tgt.lookX = -.7; tgt.lookY = .5; }  // поглядывает на миску
      if (tired > .5 && Math.sin(t * .23) > .97) { tgt.mouth = 1.1; tgt.lid = .95; }   // зевает
      if (needs.asleep) {
        Object.assign(tgt, { lid: 1, happy: 0, brow: .1, browUp: -.2, mouth: 0, tilt: -8, hy: 14, ear: -4, earDown: 6, tail: .15, tailUp: -6, blush: .45 });
      }
    }

    function applyReaction(now, t) {
      if (!reaction) return;
      const k = (now - reaction.start) / (reaction.until - reaction.start);
      if (k >= 1) { const name = reaction.name; reaction = null; emit(name + '_done'); return; }
      const ease = Math.sin(Math.min(1, k * 1.25) * Math.PI);
      switch (reaction.name) {
        case 'pet_head':
          Object.assign(tgt, { lid: .82, happy: 0, tilt: (pointer?.x ?? .3) > 0 ? 9 : -9, ear: -6, earDown: 4, purr: 1, blush: .6, brow: .2 });
          break;
        case 'pet_back':
          Object.assign(tgt, { lid: .7, squash: -.035 * ease, tail: 1.6, tailUp: 14, purr: 1, blush: .55 });
          break;
        case 'pet_belly':
          Object.assign(tgt, { happy: k > .25 ? 1 : 0, eyeScale: k < .25 ? 1.12 : 1, mouth: k > .25 ? .55 : .2, bounce: 8 * ease, blush: .7, tail: 2 });
          break;
        case 'pet_much':
          Object.assign(tgt, { happy: 1, squash: .05 * ease, hy: 10, tilt: 6, ear: -10, purr: 1, blush: .75, tail: .4 });
          break;
        case 'happy':
          Object.assign(tgt, { happy: 1, mouth: .6, bounce: 18 * Math.abs(Math.sin(k * Math.PI * 2)), tail: 2.4, tailUp: 16, ear: 6, blush: .7 });
          break;
        case 'surprise':
          Object.assign(tgt, { eyeScale: 1.16, browUp: 1, ear: 10, earDown: -4, mouth: .35, hy: -6 });
          break;
        case 'boop':
          Object.assign(tgt, { lid: .9, brow: .3, mouth: .25, hy: 3, ear: -6 });
          break;
        case 'wave':
          Object.assign(tgt, { happy: .6, mouth: .4, tilt: 6, tail: 1.8, ear: 5 });
          break;
        case 'eat_love': case 'eat_ok': {
          const eating = k > .12 && k < .78;
          const love = reaction.name === 'eat_love';
          Object.assign(tgt, { bowl: k < .85 ? 1 : 0, hy: eating ? 26 : 0, tilt: 0, lookY: eating ? .9 : 0, lookX: 0,
            chomp: eating ? 1 : 0, lid: eating ? .5 : 0, happy: k >= .78 && love ? 1 : 0, mouth: k >= .78 && love ? .5 : 0,
            bounce: k >= .78 && love ? 10 * Math.abs(Math.sin(k * 20)) : 0, tail: love ? 2.2 : 1, blush: love ? .7 : .4 });
          if (eating && Math.random() < .08) crumb(rand(185, 215), 425);
          break;
        }
        case 'eat_refuse':
          Object.assign(tgt, { bowl: k < .8 ? 1 : 0, tilt: -12, hx: -16, lookX: -1, brow: -.5, lid: .35, mouth: 0, ear: -8, earDown: 6, tail: .5 });
          break;
        default:
      }
    }

    function talkMouth(t) {
      const syll = Math.abs(Math.sin(t * 10.5 + Math.sin(t * 3.3) * 2.2));
      const phrase = Math.sin(t * 1.7) > -.75 ? 1 : .15;
      return (.25 + .75 * syll) * phrase;
    }

    function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      base(now, t);

      // Взгляд: за пальцем, иначе сам переводит взгляд.
      if (pointer && now - pointer.at < 2500) { tgt.lookX = clamp(pointer.x, -1, 1); tgt.lookY = clamp(pointer.y, -1, 1); }
      else if (!needs.asleep) {
        if (now > gazeAt) { idleGaze = Math.random() < .45 ? { x: 0, y: 0 } : { x: rand(-.9, .9), y: rand(-.5, .6) }; gazeAt = now + rand(1200, 3800); }
        if (tgt.lookX === 0 && tgt.lookY === 0) { tgt.lookX = idleGaze.x; tgt.lookY = idleGaze.y; }
      } else { tgt.lookX = 0; tgt.lookY = 0; }

      applyReaction(now, t);

      if (now < talkUntil && !needs.asleep) { tgt.mouth = Math.max(tgt.mouth, talkMouth(t)); tgt.browUp += .15 * Math.sin(t * 2.1); tgt.tilt += 3 * Math.sin(t * 1.3); }

      // Моргание (не во сне и не когда глаза и так прикрыты).
      let blink = 0;
      if (!needs.asleep && tgt.lid < .7 && !tgt.happy) {
        if (blinkStart < 0 && now > blinkAt) blinkStart = now;
        if (blinkStart >= 0) {
          const b = (now - blinkStart) / 150;
          blink = b < 1 ? Math.sin(b * Math.PI) : 0;
          if (b >= 1) { blinkStart = -1; blinkAt = now + (Math.random() < .2 ? 180 : rand(2200, 6000)); }
        }
      }

      // Подёргивание уха и потягивание сами по себе.
      let earKick = 0;
      if (now > earTwitch.at && earTwitch.start < 0) { earTwitch.start = now; earTwitch.side = Math.random() < .5 ? -1 : 1; }
      if (earTwitch.start >= 0) {
        const e = (now - earTwitch.start) / 260;
        earKick = e < 1 ? Math.sin(e * Math.PI) * 14 : 0;
        if (e >= 1) { earTwitch.start = -1; earTwitch.at = now + rand(2500, 7000); }
      }
      let stretch = 0;
      if (!needs.asleep && !reaction && now > stretchAt) {
        const s = (now - stretchAt) / 1800;
        stretch = s < 1 ? Math.sin(s * Math.PI) : 0;
        if (s >= 1) stretchAt = now + rand(14000, 24000);
      }

      const k = reduce ? 1 : 1 - Math.pow(.0015, dt);
      const kf = reduce ? 1 : 1 - Math.pow(.00005, dt);
      for (const key of Object.keys(cur)) cur[key] = lerp(cur[key], tgt[key], key === 'mouth' || key === 'chomp' ? kf : k);

      // Дыхание: во сне глубже и медленнее.
      const breath = reduce ? 0 : Math.sin(t * (needs.asleep ? 1.6 : 2.6)) * (needs.asleep ? 1 : .55);
      const purr = cur.purr > .05 && !reduce ? Math.sin(t * 90) * .35 * cur.purr : 0;
      const bounce = cur.bounce;
      const sq = cur.squash - stretch * .025;

      p.body.setAttribute('transform', scl(1 + sq * .6 + breath * .004, 1 - sq + breath * .012, 200, 454));
      p.cat.setAttribute('transform', `translate(${purr.toFixed(2)} ${(-bounce + stretch * -4).toFixed(2)})`);
      p.shadow.setAttribute('transform', scl(1 - bounce / 160, 1 - bounce / 160, 200, 452));

      const tailA = reduce ? 0 : Math.sin(t * (1.4 + cur.tail * 1.6)) * (5 + cur.tail * 7) - cur.tailUp;
      p.tail.setAttribute('transform', rot(tailA, 282, 430));

      const chomp = cur.chomp > .05 ? Math.abs(Math.sin(t * 9)) * cur.chomp : 0;
      const headX = cur.hx + cur.lookX * 7;
      const headY = cur.hy + cur.lookY * 5 + breath * 1.6 + chomp * 4 + stretch * -6;
      p.head.setAttribute('transform', T([`translate(${headX.toFixed(2)} ${headY.toFixed(2)})`, rot(cur.tilt + cur.lookX * 3, 200, 240)]));
      p.scarf.setAttribute('transform', `translate(${(headX * .25).toFixed(2)} ${(breath * 1.2).toFixed(2)})`);
      p.scarfEnd.setAttribute('transform', rot((reduce ? 0 : Math.sin(t * 1.9) * 2) - headX * .25 + bounce * .3, 243, 264));

      const earBase = cur.ear - cur.earDown;
      p.earL.setAttribute('transform', rot(-earBase + (earTwitch.side < 0 ? -earKick : 0), 150, 100));
      p.earR.setAttribute('transform', rot(earBase + (earTwitch.side > 0 ? earKick : 0), 250, 100));

      // Глаза: зрачки за взглядом, веки сверху, «счастливые» дуги вместо глаз.
      const ex = cur.lookX * 5, ey = cur.lookY * 4;
      const es = cur.eyeScale;
      p.ballL.setAttribute('transform', T([`translate(${ex.toFixed(2)} ${ey.toFixed(2)})`, scl(es, es, 160, 158)]));
      p.ballR.setAttribute('transform', T([`translate(${ex.toFixed(2)} ${ey.toFixed(2)})`, scl(es, es, 240, 158)]));
      const lid = clamp(Math.max(cur.lid, blink), 0, 1) * (1 - cur.happy);
      [['lidL', 'lineL', 160], ['lidR', 'lineR', 240]].forEach(([lidKey, lineKey, cx]) => {
        p[lidKey].setAttribute('transform', scl(1, Math.max(.001, lid), cx, 130));
        const edge = 130 + 58 * lid;
        let d = '';
        if (cur.happy > .5) d = `M${cx - 20},${164} Q${cx},${142} ${cx + 20},${164}`;
        else if (lid > .92) d = `M${cx - 21},${157} Q${cx},${168} ${cx + 21},${157}`;
        else if (lid > .12) d = `M${cx - 24},${(edge).toFixed(1)} Q${cx},${(edge + 4).toFixed(1)} ${cx + 24},${(edge).toFixed(1)}`;
        p[lineKey].setAttribute('d', d);
        p[lineKey].style.opacity = d ? 1 : 0;
      });
      p.ballL.style.opacity = p.ballR.style.opacity = cur.happy > .5 ? 0 : 1;

      const browY = -cur.browUp * 7;
      p.browL.setAttribute('transform', T([`translate(0 ${browY.toFixed(2)})`, rot(-cur.brow * 12, 159, 118)]));
      p.browR.setAttribute('transform', T([`translate(0 ${browY.toFixed(2)})`, rot(cur.brow * 12, 241, 118)]));

      const open = clamp(Math.max(cur.mouth, chomp * .7), 0, 1.2);
      p.mouthOpen.setAttribute('transform', scl(.8 + open * .2, Math.max(.001, open), 200, 204));
      p.mouthOpen.style.opacity = open > .08 ? 1 : 0;
      p.mouthClosed.style.opacity = open > .3 ? .0 : 1;

      const whisk = (reduce ? 0 : Math.sin(t * 3.1) * 1.5) + open * 4;
      p.whiskL.setAttribute('transform', rot(-whisk, 150, 205));
      p.whiskR.setAttribute('transform', rot(whisk, 250, 205));
      p.blushL.setAttribute('opacity', cur.blush.toFixed(2));
      p.blushR.setAttribute('opacity', cur.blush.toFixed(2));
      p.bowl.setAttribute('opacity', clamp(cur.bowl * 1.4, 0, 1).toFixed(2));
      p.bowl.setAttribute('transform', `translate(0 ${((1 - cur.bowl) * 30).toFixed(1)})`);

      if (needs.asleep && !reduce && Math.random() < dt * .6) zed(240 + headX, 90 + headY);
      for (let i = particles.length - 1; i >= 0; i--) {
        const q = particles[i];
        q.life += dt;
        q.vy += (q.g || 0) * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        const a = clamp(1 - q.life / q.max, 0, 1);
        q.el.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) scale(${(q.s * (q.kind === 'heart' ? .6 + .4 * (1 - a) : 1)).toFixed(2)})`);
        q.el.setAttribute('opacity', a.toFixed(2));
        if (q.life >= q.max) { q.el.remove(); particles.splice(i, 1); }
      }
      raf = requestAnimationFrame(frame);
    }

    // Касания: куда гладят — голова, спина или живот.
    const toCat = (ev) => {
      const r = svg.getBoundingClientRect();
      return { x: (ev.clientX - r.left) / r.width * 400, y: (ev.clientY - r.top) / r.height * 480 };
    };
    const zone = ({ x, y }) => (y < 250 ? 'head' : x > 150 && x < 250 && y > 300 ? 'belly' : 'back');
    let drag = null;
    let lastStroke = 0;
    const strokes = [];
    function onMove(ev) {
      const pt = toCat(ev);
      pointer = { x: (pt.x - 200) / 160, y: (pt.y - 170) / 160, at: performance.now() };
      if (!drag) return;
      const dist = Math.hypot(pt.x - drag.x, pt.y - drag.y);
      drag.path += dist; drag.x = pt.x; drag.y = pt.y;
      if (drag.path > 45 && performance.now() - lastStroke > 650) {
        lastStroke = performance.now();
        drag.path = 0;
        strokes.push(lastStroke);
        while (strokes.length && lastStroke - strokes[0] > 12000) strokes.shift();
        const z = zone(pt);
        const name = strokes.length >= 6 ? 'pet_much' : 'pet_' + z;
        if (!needs.asleep) react(name);
        for (let i = 0; i < (name === 'pet_much' ? 4 : 2); i++) heart(pt.x + rand(-10, 10), pt.y - 10, name === 'pet_much');
        emit('stroke:' + (name === 'pet_much' ? 'much' : z));
      }
    }
    function onDown(ev) { const pt = toCat(ev); drag = { x: pt.x, y: pt.y, path: 0, at: performance.now() }; onMove(ev); }
    function onUp(ev) {
      if (drag && drag.path < 12 && performance.now() - drag.at < 350) {
        const pt = toCat(ev);
        if (needs.asleep) { emit('tap:asleep'); }
        else if (Math.hypot(pt.x - 200, pt.y - 190) < 22) { react('boop'); emit('boop'); }
        else if (zone(pt) === 'head') { react('surprise'); emit('tap:head'); }
        else { react('happy'); emit('tap:body'); }
      }
      drag = null;
    }
    svg.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    svg.style.touchAction = 'none';

    raf = requestAnimationFrame(frame);

    return {
      el: svg,
      setNeeds(next) { Object.assign(needs, next); },
      talk(ms) { talkUntil = performance.now() + ms; },
      stopTalk() { talkUntil = 0; },
      react,
      eat(result) { react(result === 'love' ? 'eat_love' : result === 'full' ? 'eat_refuse' : 'eat_ok'); },
      hearts(n = 3) { for (let i = 0; i < n; i++) heart(rand(150, 250), rand(150, 230), true); },
      on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      destroy() {
        cancelAnimationFrame(raf);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        svg.remove();
      },
    };
  }

  root.HVLiveCat = { create };
})(window);
