// Версия 20: дом и три дела — заботиться, ехать, читать. Любое доступно сразу и в любом порядке.
// Решение владельца 26.12.2026: одна цельная игра на трёх столпах, без «дней». Дизайн — GPT, сцены — режиссёр.
(function (g) {
  'use strict';
  const K = g.DayKit, el = K.el, TOWN = g.HvGoroda, TALE = g.HvSkazki;
  const KEY = 'hvostik.game.20', PROBA = !!g.PryanikProba || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]proba\b/.test(location.search);      // в выпуске адрес игры другой: города откроет только оплата
  const ROAD = ['pack', 'road', 'coach'], HOUR = 3600000;
  // scene — где мы в поездке; log — что сделали вместе с прошлой сказки; evening — когда вернулись из дороги.
  const S = load();
  let room = null, host = null, ride = null;

  function load() {
    const blank = {v: 1, scene: null, log: [], told: false, trips: {}, evening: 0, turned: false};
    try {
      const d = JSON.parse(g.localStorage.getItem(KEY));
      if (d && d.v === 1) {
        Object.assign(blank, d);
        const s = blank.scene;
        if (s && (!TOWN[s.city] || ROAD.concat(TOWN[s.city].steps).indexOf(s.step) < 0 || Date.now() - s.at > 12 * HOUR)) blank.scene = null;
        if (Date.now() - blank.evening > 3 * HOUR) blank.evening = 0;
      } else {
        const old = JSON.parse(g.localStorage.getItem('hvostik.day.1'));      // проба «День с Пряником»
        if (old && old.trips) blank.trips.tula = old.trips;
      }
    } catch (e) {}
    return blank;
  }
  function save() { try { g.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  const status = () => { try { return g.PryanikCare.status(); } catch (e) { return {}; } };

  // ---------- Пряник помнит, что вы делали вместе ----------
  function deed(k) {
    if (!TALE.DEED[k]) return;
    if (S.told) { S.told = false; S.log = []; }
    S.log = S.log.filter(d => d.k !== k).concat({k}).slice(-8);
    save();
    if (caring) rest(7000);
  }

  // ---------- Комната ----------
  const cards = document.getElementById('cards');
  let atHome = false, caring = false, idle = 0, beat = 0, shown = 0, wake = false;
  const where = (name, dx = 0, dy = 0) => { const p = room.spot(name), r = K.root.getBoundingClientRect(); return {x: r.left + p.x + dx, y: r.top + p.y + dy}; };
  const card = n => { const r = cards.querySelector('[data-go="' + n + '"]').getBoundingClientRect(); return [{x: r.left + r.width * .3, y: r.top + r.height * .35}, {x: r.left + r.width * .75, y: r.top + r.height * .35}]; };
  const row = on => cards.classList.toggle('away', !on);
  const SHOW = {
    fish: () => [where('fish', -26, 8), where('fish', 26, 2)], food: () => [where('food', -14, 6), where('food', 14, 2)],
    water: () => [where('water', -14, 6), where('water', 14, 2)], cat: () => [where('cat', -30, 6), where('cat', 24, -4)],
    book: () => [where('book', -16, 8), where('book', 20, 0)], trip: () => card('trip'), read: () => card('read'), care: () => card('care')
  };
  // Тёплый блик по очереди проходит по вещам, которые можно трогать.
  function glow(list, soon) {
    let i = 0;
    K.hint.on(() => { for (let n = 0; n < list.length; n++) { const k = list[i++ % list.length]; if (SHOW[k] && (k === 'trip' || k === 'read' || k === 'care' || room.spot(k).on)) return SHOW[k](); } return null; }, soon);
  }

  function home(from) {
    S.scene = null; ride = null; save();
    K.clear(true); K.hush();
    K.root.hidden = false; K.root.className = 'room'; K.root.dataset.step = 'home';
    host.classList.remove('day-trip'); atHome = true; caring = false; wake = false; host.classList.remove('day-care');
    room.cover(false); room.near(false); room.lift(46, true); room.evening(!!S.evening);
    if (from === 'trip') { room.front(); room.act('read', true); } else if (from === 'back') room.act('visit', true);
    row(false); shown = performance.now() + (from ? 1500 : 2600);
    if (from === 'trip') glow(['book', 'read'], true); else glow(status().canFeed ? ['fish', 'trip', 'food', 'read'] : ['fish', 'trip', 'water', 'read']);
    clearInterval(beat); beat = setInterval(pulse, 140); pulse();
  }
  function pulse() {
    if (!atHome) return;
    const busy = room.busy || caring || kuda.classList.contains('open') || !!document.querySelector('dialog[open]');
    if (busy) shown = Math.max(shown, performance.now() + 450);
    row(performance.now() > shown);
    if (room.turned && !S.turned) { S.turned = true; save(); }
    document.getElementById('orbit').hidden = S.turned;
    // Пряник проснулся после сказки — в комнате снова светло.
    if (wake && room.cat.goal !== 'sleep') { wake = false; if (S.evening) light(); }
  }
  function light() {
    S.evening = 0; save(); g.PryanikCare.journey('morning');
    K.dusk(true); K.later(720, () => { room.evening(false); K.dusk(false); });
  }

  // ---------- Заботиться ----------
  // Переход видно сразу: снимки ушли, Пряник идёт к ребёнку, по вещам пробежал свет, слева «Домой». GPT, 26.12.2026.
  function care() {
    caring = true; row(false); room.front(); room.near(true); host.classList.add('day-care');
    const st = status(), things = ['fish', st.canFeed ? 'food' : 'water', 'cat'];
    if (st.hungry) K.say('media/hungry.mp3');
    if (!room.busy && room.cat.goal !== 'sleep' && room.cat.state !== 'visit') room.act('visit', true);
    K.hint.off();
    K.later(320, () => { if (caring && !room.busy) K.hint.tour(things.map(k => () => room.spot(k).on ? SHOW[k]() : null), 1500, () => { if (caring) glow(st.canFeed ? ['food', 'fish', 'cat', 'water'] : ['fish', 'cat', 'water']); }); });
    rest(11000);
  }
  function calm() { caring = false; clearTimeout(idle); room.near(false); host.classList.remove('day-care'); glow(['trip', 'read', 'fish']); }
  // Ребёнок занят — снимки ждут; ничего не трогает — возвращаются.
  function rest(ms) {
    clearTimeout(idle);
    idle = setTimeout(() => {
      const c = room.cat, a = room.asked;
      if (!caring) return;
      if (room.busy || c.holding || a && performance.now() - a.at < 9000 && (c.state === a.name || c.state === 'walk')) { rest(1500); return; }
      calm();
    }, ms);
  }

  // ---------- Поехать ----------
  const kuda = el('<section id="kuda" role="dialog" aria-modal="true" aria-labelledby="kuda-title"><header><button type="button" class="k-back" aria-label="Домой"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2 id="kuda-title">Куда поедем?</h2></header><div class="k-list"></div></section>');
  const waits = c => !PROBA && !!(g.HvPass && g.HvPass.pending && g.HvPass.pending(c));      // заказ есть, оплата ещё не подтверждена
  const open = c => c === 'tula' || PROBA || !!(g.HvPass && g.HvPass.owned(c));
  function cities() {
    const list = kuda.querySelector('.k-list'); list.textContent = '';
    for (const c in TOWN) {
      const b = el('<button type="button" class="k-city" data-city="' + c + '"><img src="' + TOWN[c].photo + '" alt=""><strong>' + TOWN[c].name + '</strong>' + (open(c) ? '' : '<em>' + (waits(c) ? 'Проверить заказ' : 'Открывают родители') + '</em>') + '</button>');
      b.onclick = () => { if (open(c)) begin(c); else g.HvPass.open(c); };
      list.appendChild(b);
    }
  }
  function choose(on) {
    if (on) cities();
    kuda.classList.toggle('open', on); room.cover(on);
    if (on) { K.hint.off(); K.hush(); } else glow(['trip', 'read', 'fish']);
  }
  function begin(city) {
    S.scene = {city, step: 'pack', sub: 0, at: Date.now(), again: !!S.trips.any}; save();
    kuda.classList.remove('open'); K.dusk(true); row(false);
    g.HvVagon.load().catch(() => {});      // сайт: кадры вагона идут по сети, начинаем со сборов
    K.later(760, run);
  }

  // Показываем, когда виден нужный кадр, иначе мелькнёт первый.
  function reel(from, to, act, opt) {
    const m = K.frame('sbory-vykhod', {video: true}), t0 = performance.now();
    K.still(from);
    (function wait() {
      if (from && !m.box.classList.contains('rolling') && performance.now() - t0 < 1800) { K.later(40, wait); return; }
      K.dusk(false); K.film(from, to, act, opt);
    })();
  }
  // Повторная дорога короче, но в том же порядке: сборы, дверь, машина, поезд.
  function cuts(list, done, opt) {
    let i = 0;
    const box = () => K.media.box;
    (function go() {
      const last = i === list.length - 1;
      const then = () => {
        if (last) { done(); return; }
        i++;
        box().animate([{opacity: 1}, {opacity: 0}], {duration: 160, fill: 'forwards'});
        K.later(170, () => { K.media.video.currentTime = list[i][0]; K.later(260, () => { box().animate([{opacity: 0}, {opacity: 1}], {duration: 220, fill: 'forwards'}); go(); }); });
      };
      (i ? K.film : reel)(list[i][0], list[i][1], then, last ? opt : undefined);
    })();
  }
  const WAY = {
    pack() {
      K.say(TOWN[S.scene.city].say);
      cuts(S.scene.again ? [[6.2, 10.5], [16.5, 19.1]] : [[0, 19.1]], () => {
        const k = K.mark(el('<div class="d-knob" id="day-knob" aria-label="Ручка двери"></div>'), 73, 42);
        K.pull(k, 48, next);
        K.hint.on(() => { const p = K.mid(k); return [p, {x: p.x, y: p.y + 70}]; }, true);
      });
    },
    road() {
      g.HvVagon.load().catch(() => {});      // кадры вагона читаем, пока идёт посадка
      const dark = {at: 54.6, run: v => { K.dusk(true); K.quieter(v, 650); }};
      cuts(S.scene.again ? [[30.75, 33.6], [42.95, 46.2], [49.5, 55.35]] : [[19.1, 55.35]], next, {cue: dark});
    },
    // Дальше едет сам Пряник, а не ролик.
    coach() {
      K.dusk(true); K.later(700, () => { if (K.media && K.media.key === 'sbory-vykhod') K.drop(); });      // ролик посадки больше не нужен
      ride = g.HvVagon.open(K.root, {sound: K.soundOn(), leave: next, town: TOWN[S.scene.city].town, linger: TOWN[S.scene.city].linger, long: S.scene.again ? 40 : 75,
        // Кадры вагона не открылись: прежний ролик поездки, дорога всё равно приводит в город.
        lost() { K.drop(); K.frame('train-cat-trip', {video: true}); K.dusk(false); K.film(0, 40.5, next); }});
    }
  };
  const steps = () => ROAD.concat(TOWN[S.scene.city].steps);
  function next() {
    const l = steps(), i = l.indexOf(S.scene.step) + 1;
    if (i >= l.length) { arrive(); return; }
    S.scene.step = l[i]; S.scene.sub = 0; save(); run();
  }
  const T = {next, dark(ms) { K.dusk(true); K.later(ms || 800, next); }, get sub() { return S.scene.sub; }, set sub(n) { S.scene.sub = n; save(); }};
  function run() {
    const s = S.scene;
    atHome = caring = false; clearInterval(beat); row(false); room.near(false);
    K.clear(false);
    K.root.hidden = false; K.root.classList.remove('room'); K.later(300, () => K.root.classList.remove('quick')); K.root.dataset.step = s.step; K.root.dataset.city = s.city;
    host.classList.add('day-trip'); room.cover(true);
    (WAY[s.step] || TOWN[s.city][s.step])(T);
  }
  // Поездка кончилась: дома вечер, а в книге появилась сказка о ней.
  function arrive() {
    const city = S.scene.city;
    try { g.PryanikCare.journey(city === 'tula' ? 'samovar' : city); } catch (e) {}
    const first = !S.trips[city];
    S.trips[city] = (S.trips[city] || 0) + 1; S.trips.any = 1; S.trips.last = city; S.evening = Date.now(); deed(city);
    try { if (first && room.souvenirs) room.souvenirs({worn: {}, souvenir: city === 'tula', visits: {[city]: {take: true}}}); } catch (e) {}
    home('trip');
  }
  function leave() { if (ride) { try { ride.close(); } catch (e) {} } K.dusk(true); K.hush(); K.later(500, () => home('back')); }

  // ---------- Читать ----------
  function shelf() {
    const oov = TALE.OOV, list = [], seen = status().visits || {};
    if (S.log.length) list.push({id: 'my', title: 'Мы с Пряником', text: TALE.ours(S.log), oov, img: 'day/snimki/kniga-my.webp'});
    Object.keys(TOWN).filter(c => S.trips[c] || seen[c]).sort((a, b) => (b === S.trips.last) - (a === S.trips.last))
      .forEach(c => list.push({id: c, title: TALE.CITY[c].title, text: TALE.CITY[c].text, oov, img: 'day/snimki/kniga-' + c + '.webp'}));
    // Только что вернулись: первой открыта сказка этого города, след поездки остаётся в книге (режиссёр).
    const z = S.log[S.log.length - 1];
    if (z && TOWN[z.k] && list.length > 1) list.unshift(list.splice(list.findIndex(b => b.id === z.k), 1)[0]);
    g.PryanikReading.PAGES.forEach((p, i) => list.push({id: 'dom' + i, title: p.title, text: p.text, img: 'day/snimki/kniga-dom' + i + '.webp'}));
    TALE.HOME.forEach(p => list.push({id: p.id, title: p.title, text: p.text, oov, img: 'day/snimki/kniga-' + p.id + '.webp'}));
    return list;
  }
  let reading = false;
  function read() {
    if (reading || !atHome) return true;
    reading = true; K.hint.off(); K.hush(); row(false);
    g.PryanikReading.offer({shelf: shelf(), closed(done, tale) {
      reading = false;
      if (done) { if (tale.id === 'my') { S.told = true; save(); } wake = true; }
      shown = performance.now() + (done ? 2600 : 700);
      glow(done ? ['cat'] : ['trip', 'fish', 'read']);
    }});
    return true;
  }

  // ---------- Для родителей ----------
  let OLD = ''; try { if (JSON.parse(g.localStorage.getItem('hvostik.v1')).pet) OLD = '<p><b>Прежняя игра.</b> Её дневник и сувениры на месте: <a href="prezhnyaya.html">открыть</a>.</p>'; } catch (e) {}
  const adults = el('<dialog id="adults" aria-labelledby="adults-title"><button type="button" class="a-close" aria-label="Закрыть">×</button><h2 id="adults-title">Для родителей</h2>' +
    '<p>Пряник ждёт дома. Его можно кормить и гладить, ехать с ним в город и читать ему вслух. Порядок любой, торопиться не нужно.</p>' +
    '<p><b>Путешествия.</b> Тула открыта. Сергиев Посад и Ярославль открываете вы, каждый отдельно и один раз.</p><div class="a-pass"></div>' +
    '<p><b>Чтение.</b> Устройство слушает ребёнка само, в первый раз для этого загрузится 46 МБ. Голос не записывается и никуда не отправляется. Читать можно и без микрофона.</p>' +
    '<p><b>Сохранение.</b> Всё, что вы делали с Пряником, хранится только в этом браузере. Если очистить его данные, история начнётся заново.</p>' + OLD + '<p class="a-ver">Хвостик 2.0 · версия 20 для браузера · <a href="politika.html">Конфиденциальность</a> · <a href="oferta.html">Условия</a></p></dialog>');
  adults.querySelector('.a-close').onclick = () => adults.close();
  adults.addEventListener('click', e => { if (e.target === adults) adults.close(); });
  function parents() {
    const box = adults.querySelector('.a-pass'); box.textContent = '';
    if (PROBA) box.appendChild(el('<p>В пробе все города открыты, оплаты в ней нет.</p>'));
    else { const b = el('<button type="button" class="a-main">' + (waits() ? 'Проверить заказ' : 'Города и чеки') + '</button>'); b.onclick = () => { adults.close(); g.HvPass.open(''); }; box.appendChild(b); }
    K.hint.off(); adults.showModal();
  }

  // ---------- Запуск ----------
  function start(r) {
    room = r; host = document.querySelector('main');
    g.PryanikCare.journey('home');
    K.mount(host); host.classList.add('day-on'); host.append(kuda, adults);
    const b = el('<button id="day-menu" type="button" aria-label="Для родителей" title="Для родителей"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h14"/></svg></button>');
    const p = document.getElementById('pause'); p.hidden = true; p.after(b); b.onclick = parents;
    const out = el('<button type="button" id="day-home">Домой</button>'); out.onclick = () => { if (caring) { calm(); shown = 0; pulse(); } else leave(); }; K.root.appendChild(out);
    cards.querySelector('[data-go=care]').onclick = care;
    cards.querySelector('[data-go=trip]').onclick = () => choose(true);
    cards.querySelector('[data-go=read]').onclick = read;
    kuda.querySelector('.k-back').onclick = () => choose(false);
    g.addEventListener('hvcityaccess', () => { if (kuda.classList.contains('open')) cities(); });
    const scene = document.getElementById('scene');
    scene.addEventListener('pointerdown', () => { if (caring) { K.hint.off(); rest(9000); } else K.hint.touch(); }, true);
    scene.addEventListener('pointerup', () => K.hint.rest(), true);
    cards.hidden = false;
    if (S.scene && open(S.scene.city)) run(); else home();      // после возврата денег начатая поездка не продолжается
  }
  (function wait() {
    const r = g.PryanikRoom;
    if (r && r.reading) start(r.reading); else setTimeout(wait, 80);
  })();

  g.HvDay = {
    deed, book: () => !!room && read(),
    // Кормим сразу, без окна с выбором: блюда чередуются, чтобы Прянику не надоело.
    dish(list) { const n = +(g.localStorage.getItem(KEY + '.dish') || 0); try { g.localStorage.setItem(KEY + '.dish', n + 1); } catch (e) {} return list[n % list.length].key; },
    full() { K.say('media/full.mp3'); },
    back() {
      if (kuda.classList.contains('open')) { choose(false); return true; }
      if (S.scene) { leave(); return true; }
      if (caring) { calm(); return true; }
      return false;
    },
    state: () => JSON.parse(JSON.stringify(S)), get ride() { return ride; }
  };
})(window);
