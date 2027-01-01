// «Почитай Прянику»: ребёнок читает вслух, Пряник слушает у книги.
// Речь распознаёт Vosk прямо на устройстве. Голос не сохраняется и никуда
// не отправляется: храним только итоги — время, число слов, трудные слова.
(function (g) {
  'use strict';

  // ЧЕРНОВИКИ. Перед выпуском тексты принимает режиссёр.
  // oov — слова страницы, которых нет в словаре модели: их засчитываем сами.
  // Список сверяет с моделью проверка «Проверки/words.test.js».
  const PAGES = [
    {title: 'Малиновка', oov: [], text: 'Утром Пряник проснулся и посмотрел в окно. На ветке сидела малиновка. ' +
      'Грудка у неё была рыжая, совсем как у Пряника. Малиновка пела, а Пряник слушал. ' +
      '— Мы с тобой похожи, — подумал Пряник. — Оба рыжие и оба любим солнце.'},
    {title: 'Песенка на двоих', oov: [], text: 'Вечером малиновка снова прилетела к окну. Пряник сел рядом ' +
      'и тихо замурлыкал. Малиновка наклонила голову и запела. Так у них получилась песня на двоих: ' +
      'она поёт, а он мурлычет.'},
    {title: 'Спокойной ночи', oov: [], text: 'Стало темно. Малиновка спрятала клюв под крыло и уснула. ' +
      'Пряник лёг под тёплый плед. Он закрыл глаза и подумал: «Завтра я снова её услышу». ' +
      'Спокойной ночи, Пряник!'}
  ];
  // Частые слова, которых может не быть на странице («зелёная», «нет», «кошка»).
  // С ними распознавание слышит чужое слово как чужое, а не подгоняет его
  // под текст страницы. Все есть в словаре модели.
  const DECOYS = ('и в не на я он с что а по это она этот к но они мы как из у то за свой весь год от так о для ' +
    'ты же все тот мочь вы человек такой его сказать только или ещё бы себя один уже до время если сам когда ' +
    'другой вот говорить наш мой знать стать при чтобы дело жизнь кто первый очень два день её новый рука даже во ' +
    'со раз где там под можно ну какой после их работа без самый потом надо хотеть ли слово идти большой должен ' +
    'место иметь ничто мама папа бабушка дедушка брат сестра друг дом комната кровать стол стул окно дверь улица ' +
    'двор сад лес поле река море небо солнце луна звезда дождь снег ветер облако трава цветок дерево ветка лист ' +
    'кот кошка котёнок собака щенок мышка мышь птица ворона воробей сова заяц ёжик лиса волк медведь белка рыба ' +
    'утка курица корова лошадь красный зелёный зелёная синий синяя жёлтый жёлтая белый белая чёрный чёрная серый ' +
    'серая голубой розовый оранжевый маленький маленькая большая хороший хорошая плохой добрый весёлый грустный ' +
    'тёплый холодный быстро медленно громко тихо утро вечер ночь зима лето весна осень сегодня завтра вчера есть ' +
    'пить спать играть бегать прыгать сидеть стоять лежать смотреть видеть слышать петь читать писать рисовать ' +
    'мяч кукла машина книга сказка игрушка молоко хлеб каша суп яблоко конфета чай вода нет да спасибо привет ' +
    'пока здравствуйте пожалуйста три четыре пять шесть семь восемь девять десять').split(' ');
  const KEY = 'pryanik.reading.v1';
  const LIB = 'reading/vosk.js';
  const MODEL = 'reading/vosk-small-ru-0.22.model';
  const WORD = /[А-Яа-яЁёA-Za-z]+(?:-[А-Яа-яЁёA-Za-z]+)*/g;

  // ---------- Сверка услышанного с текстом (без браузера, проверяется тестами) ----------

  const fold = w => w.toLowerCase().replace(/ё/g, 'е');

  function tokens(text, oov = []) {
    const out = [], missing = new Set(oov.map(fold));
    for (const m of text.matchAll(WORD)) {
      const n = fold(m[0]);
      out.push({text: m[0], at: m.index, n, g: m[0].toLowerCase(), oov: missing.has(n)});
    }
    return out;
  }

  // Одинаковые слова или формы одного слова («малиновка» — «малиновки»).
  function same(heard, t) {
    const a = fold(heard), b = t.n;
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 4) return false;
    let k = 0;
    while (k < a.length && k < b.length && a[k] === b[k]) k++;
    return k >= Math.max(a.length, b.length) - 2;
  }

  const fresh = T => ({pos: 0, st: T.map(() => ''), tries: T.map(() => 0)});

  // Новое состояние из старого и услышанных слов. Старое не меняем: промежуточные
  // догадки распознавания показываем, но в итог берём только законченные фразы.
  function feed(T, state, heard, final) {
    const s = {pos: state.pos, st: state.st.slice(), tries: state.tries.slice()};
    for (let i = 0; i < heard.length && s.pos < T.length; i++) {
      const w = heard[i], cur = T[s.pos];
      // Короткие слова («в», «мы», «как») распознавание сливает с соседними
      // («во», «мышь», «какой»): на них не ругаемся, их засчитает следующее слово.
      const strict = final && cur.n.length > 3;
      if (w === '[unk]') {
        if (cur.oov) s.st[s.pos++] = 'ok';
        else if (strict) stumble(s);
        continue;
      }
      if (same(w, cur)) { s.st[s.pos++] = 'ok'; continue; }
      const j = ahead(T, s.pos, w, heard[i + 1]);
      if (j > s.pos) {
        // Короткие слова («и», «оба») распознавание часто теряет — их не считаем пропуском.
        // Пропущенное слово не записываем в трудные: жёлтым его могли сделать
        // короткие слова из перескочившей фразы («мы с …»).
        for (let k = s.pos; k < j; k++) {
          s.st[k] = T[k].oov || T[k].n.length <= 3 ? 'ok' : 'skip';
          if (s.st[k] === 'skip') s.tries[k] = 0;
        }
        s.st[j] = 'ok';
        s.pos = j + 1;
        continue;
      }
      if (behind(T, s.pos, w)) continue;           // перечитал предыдущие слова
      if (cur.oov) { s.st[s.pos++] = 'ok'; continue; }
      if (strict) stumble(s);
    }
    return s;
  }

  function stumble(s) { s.st[s.pos] = 'try'; s.tries[s.pos]++; }

  function ahead(T, pos, w, next) {
    for (let k = pos + 1; k < T.length && k <= pos + 4; k++)
      if (T[k].n.length >= 3 && same(w, T[k])) return k;
    // Дальний переход — только если совпали два слова подряд.
    if (next) for (let k = pos + 5; k + 1 < T.length && k <= pos + 14; k++)
      if (T[k].n.length >= 3 && same(w, T[k]) && same(next, T[k + 1])) return k;
    return -1;
  }

  function behind(T, pos, w) {
    for (let k = Math.max(0, pos - 4); k < pos; k++) if (same(w, T[k])) return true;
    return false;
  }

  // Чтение без микрофона: номер фразы для каждого слова страницы.
  function phrases(text, T) {
    const cuts = Array.from(text.matchAll(/[.!?…]+[»"]?\s+|[»"][.!?…]+\s+/g), m => m.index + m[0].length);
    return T.map(t => cuts.filter(c => c <= t.at).length);
  }

  // Остались только слова, которых модель не знает: их всё равно не услышать.
  const rest = (T, pos) => T.slice(pos).every(t => t.oov);

  // Кот — не экзаменатор: если телефон пропустил последние слова, сказка всё равно
  // дочитана. quiet — секунд тишины; без него ребёнок сам нажал «Закончить».
  // Пороги предварительные, проверить на детях.
  function given(T, s, quiet) {
    const ok = s.st.filter(x => x === 'ok').length;
    if (ok < T.length * 0.7) return false;
    return quiet === undefined ? s.pos >= T.length * 0.8 : T.length - s.pos <= 3 && quiet >= 7;
  }

  // Один шаг слушания. state — итог законченных фраз, display — что показываем
  // сейчас, guess — догадка, которая уже дошла до конца страницы.
  function hear(T, cur, said, final) {
    if (!final) return {state: cur.state, display: feed(T, cur.state, said, false), guess: cur.guess};
    const fin = feed(T, cur.state, said, true);
    const state = cur.guess && fin.pos < T.length ? cur.guess : fin;
    return {state, display: state, guess: cur.guess};
  }

  // Какие слова может услышать распознавание на этой странице.
  function grammarFor(i, decoys = true, text = '', oov = []) {
    const list = [], add = w => { if (!list.includes(w)) list.push(w); };
    for (const t of text ? tokens(text, oov) : tokens(PAGES[i].text, PAGES[i].oov)) if (!t.oov) add(t.g);
    if (decoys) {
      for (const p of PAGES) for (const t of tokens(p.text, p.oov)) if (!t.oov) add(t.g);
      DECOYS.forEach(add);
    }
    add('[unk]');
    return JSON.stringify(list);
  }

  function stats(T, s, seconds) {
    const ok = s.st.filter(x => x === 'ok').length, hard = [];
    T.forEach((t, k) => { if (s.tries[k] > 0 && !hard.includes(t.g)) hard.push(t.g); });
    return {ok, total: T.length, skipped: s.st.filter(x => x === 'skip').length,
      sec: Math.round(seconds), wpm: seconds >= 5 ? Math.round(ok / seconds * 60) : 0, hard};
  }

  const engine = {PAGES, DECOYS, tokens, same, fresh, feed, rest, given, stats, hear, grammarFor, phrases};
  if (typeof module === 'object' && module.exports) module.exports = engine;
  if (typeof document === 'undefined') return;

  // ---------- Окно чтения в комнате ----------

  const params = new URLSearchParams(location.search);
  const test = params.get('readtest');      // локальная проверка: запись вместо микрофона
  let ui = null, T = [], state = null, display = null, page = 0, data = null;
  let session = null, model = null, hinted = false, shownPos = -1;
  let silent = false;                        // прошлый раз читали без микрофона
  let whole = false;                         // страницу дочитали до конца
  let tale = null;                           // выбранная сказка с полки: {id, title, text, img}
  let shelf = null, closed = null;           // полка сказок и что делать, когда книгу закрыли
  const leaf = () => tale || PAGES[page];
  let own = null;                            // чтение без микрофона: {of, at, last, from}

  // 3D-комната или комната с креслом.
  const room = () => g.PryanikRoom && g.PryanikRoom.reading || g.PryanikReader;
  // Книга закрывает комнату: 3D не рисуем, силы телефона нужны распознаванию.
  function cover(on) { const r = room(); if (r && r.cover) r.cover(on); }
  function hold(on) { const r = room(); if (r) r.cat.listening = on; }
  function soundOn() { if (g.PryanikReader) return g.PryanikReader.sound(); try { return !g.PryanikCare || g.PryanikCare.status().sound; } catch (e) { return true; } }

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function load() {
    try {
      const d = JSON.parse(g.localStorage.getItem(KEY));
      if (d && d.v === 1 && Array.isArray(d.log)) return d;
    } catch (e) {}
    return {v: 1, page: 0, done: false, day: '', log: []};
  }
  function store(d) {
    try { g.localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; }
  }

  function plural(n, one, few, many) {
    const a = n % 10, b = n % 100;
    return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
  }
  const words = n => n + ' ' + plural(n, 'слово', 'слова', 'слов');
  const time = s => Math.floor(s / 60) + ' мин ' + (s % 60) + ' с';

  // Пряник под пледом над страницей: немые ролики поверх кадров. Не запустилось видео — остаётся кадр.
  const SCENES = ['listen', 'drowsy', 'sleep'];
  // С какого ролика начинается сцена и что за чем идёт. listen, doze и asleep — кольца.
  const START = {listen: 'listen', drowsy: 'nod', sleep: 'fall'};
  const AFTER = {listen: 'nod', nod: 'doze', doze: 'fall', tail: 'fall', fall: 'asleep', asleep: 'asleep'};
  const FADE = 500, still = g.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  let film = '', shot = 0, waiting = 0;
  const reel = n => ui.scene.querySelector('video[data-film="' + n + '"]');
  // Память телефона: ролик грузим перед показом и отпускаем сразу после.
  function arm(v) { if (!v.getAttribute('src')) { v.src = 'reading/cat-' + v.dataset.film + '.mp4'; v.load(); } }
  function drop(v) {
    v.pause();
    v.classList.remove('on', 'top');
    if (v.getAttribute('src')) { v.removeAttribute('src'); v.load(); }
  }
  function picture(n) { ui.scene.querySelectorAll('img').forEach(i => i.classList.toggle('on', i.dataset.cat === n)); }
  // Ждём, пока ролик now выйдет из места [from, to], и показываем n.
  function after(now, from, to, n) {
    if (now.currentTime < from || now.currentTime >= to) { show(n); return; }
    arm(reel(n));
    waiting = setTimeout(() => show(n), (to - now.currentTime) * 1000);
  }
  // Растворяем только из спокойного места, иначе у кота на миг две морды. Секунды — режиссёр, 24.12.2026.
  function scene(name) {
    if (ui.scene.dataset.now === name) return;
    ui.scene.dataset.now = name;
    clearTimeout(waiting);
    const now = film && reel(film);
    if (!now || now.paused) { show(START[name]); return; }
    // Кот моргает и ведёт ухом.
    if (name === 'drowsy' && film === 'listen') after(now, 2.1, 5.7, 'nod');
    // Дочитали раньше, чем он задремал: сначала короткий мостик, где он засыпает из бодрой позы.
    // Шутка уже идёт — доигрывает: в её конце он лежит так же, как в начале «Засыпаю».
    else if (name === 'sleep' && film === 'listen') after(now, 2.1, 5.7, 'tail');
    else if (name === 'sleep' && film === 'nod') arm(reel('fall'));
    else if (name === 'sleep' && film === 'doze') after(now, 4.85, 6.15, 'fall');
    else show(START[name]);
  }
  // Новый ролик проявляется поверх прежнего; кадр под ними меняется, когда его уже не видно.
  function show(n) {
    const mine = ++shot, name = ui.scene.dataset.now, old = film;
    if (document.hidden && ui.dialog.open) { film = ''; return; }
    film = n;
    const plain = () => {
      if (mine !== shot) return;
      shot++;
      film = '';
      picture(name);
      if (name === 'sleep') ui.praise.textContent = 'Пряник уснул.';
      ui.scene.querySelectorAll('video').forEach(v => {
        v.classList.remove('on');
        setTimeout(() => { if (film !== v.dataset.film) drop(v); }, FADE + 50);
      });
    };
    if (still || !ui.dialog.open) { plain(); return; }
    const v = reel(n), next = reel(AFTER[n]);
    arm(v);
    if (v.currentTime) v.currentTime = 0;
    // «Уснул» пишем, когда глаза закрылись: в «Засыпаю» это третья секунда.
    v.ontimeupdate = () => { if (film === n && (n === 'asleep' || (n === 'fall' && v.currentTime >= 3))) ui.praise.textContent = 'Пряник уснул.'; };
    v.onended = () => { if (film === n) show(n === 'nod' && ui.scene.dataset.now === 'sleep' ? 'fall' : AFTER[n]); };
    const slow = setTimeout(plain, 2500), go = v.play();
    Promise.resolve(go).then(() => {
      clearTimeout(slow);
      if (mine !== shot) return;
      ui.scene.querySelectorAll('video').forEach(o => o.classList.toggle('top', o === v));
      v.classList.add('on');
      setTimeout(() => {
        if (mine !== shot) return;
        picture(name);
        ui.scene.querySelectorAll('video').forEach(o => { if (o !== v && o !== next) drop(o); });
        if (next !== v) { next.classList.remove('on'); arm(next); }
      }, old ? FADE + 50 : 0);
    }).catch(() => { clearTimeout(slow); if (!document.hidden) plain(); else if (mine === shot) film = ''; });
  }
  // Свернули игру или закрыли страницу — ролик ждёт, вернулись — продолжает.
  function roll() {
    if (!ui.dialog.open) { shot++; film = ''; clearTimeout(waiting); ui.scene.dataset.now = ''; setTimeout(() => { if (!film) ui.scene.querySelectorAll('video').forEach(drop); }, 500); return; }
    const v = film && reel(film);
    if (!v) { if (!document.hidden && ui.scene.dataset.now) show(START[ui.scene.dataset.now]); return; }
    if (document.hidden) v.pause(); else if (!v.ended) { const go = v.play(); if (go) go.catch(() => {}); }
  }
  // Вторая половина сказки — веки тяжелеют. Кот не оценивает чтение: смотрим только на место в тексте.
  // Начинаем на границе предложения, чтобы движение не сбило ребёнка посреди строки.
  function drowse() {
    if (own) { if (own.at / Math.max(1, own.last) >= 0.5) scene('drowsy'); return; }
    const at = display.pos / T.length, w = T[display.pos];
    if (at < 0.5 || !w) return;
    if (at >= 0.8 || /[.!?…][\s—–-]*$/.test(leaf().text.slice(0, w.at))) scene('drowsy');
  }

  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="3" width="7" height="12" rx="3.5"/>' +
    '<path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  function build() {
    if (ui) return ui;
    const d = document.createElement('dialog');
    d.id = 'read-sheet';
    d.setAttribute('aria-labelledby', 'read-title');
    d.innerHTML =
      '<button type="button" class="read-close" aria-label="Закрыть">×</button>' +
      '<div class="read-shelf" role="group" aria-label="Выбрать сказку" hidden></div>' +
      '<p class="read-kicker"></p><h2 id="read-title"></h2>' +
      '<div class="read-text" lang="ru"></div>' +
      '<div class="read-result" hidden><p class="read-praise"></p><p class="read-next"></p>' +
      '<dl class="read-parent"></dl></div>' +
      '<div class="read-status"><span class="read-level" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span class="read-line" role="status"></span></div>' +
      '<button type="button" class="read-go" autofocus>' + MIC + '<span>Читать вслух</span></button>' +
      '<button type="button" class="read-self">Читать без микрофона</button>' +
      '<p class="read-privacy">Голос не записывается и никуда не отправляется: Пряник слушает прямо на устройстве. В первый раз загрузится 46 МБ.</p>';
    const cat = document.createElement('div');
    cat.id = 'read-scene';
    cat.setAttribute('aria-hidden', 'true');
    cat.innerHTML = SCENES.map(n => '<img data-cat="' + n + '" src="reading/cat-' + n + '.webp" alt="">').join('') +
      (still ? '' : ['listen', 'nod', 'tail', 'doze', 'fall', 'asleep'].map(n => '<video data-film="' + n + '" muted playsinline preload="auto"></video>').join(''));
    cat.querySelectorAll('video').forEach(v => { v.muted = true; v.loop = !['nod', 'tail', 'fall'].includes(v.dataset.film); });
    const home = document.querySelector('main') || document.body;
    home.appendChild(cat);
    home.appendChild(d);
    const $ = s => d.querySelector(s);
    ui = {dialog: d, scene: cat, shelf: $('.read-shelf'), kicker: $('.read-kicker'), title: $('#read-title'), text: $('.read-text'),
      result: $('.read-result'), praise: $('.read-praise'), next: $('.read-next'), parent: $('.read-parent'),
      line: $('.read-line'), bars: Array.from(d.querySelectorAll('.read-level i')), go: $('.read-go'),
      label: $('.read-go span'), self: $('.read-self'), words: []};
    $('.read-close').onclick = () => d.close();
    ui.go.onclick = () => {
      // Двойное нажатие «Закончить» не должно сразу начинать чтение заново.
      if (performance.now() < ui.calm) return;
      ui.calm = performance.now() + 800;
      if (session) { if (session.live) finish(false); return; }
      if (own) { turn(); return; }
      if (d.dataset.mode === 'done' && tale && whole) { d.close(); return; }      // сказка кончилась — домой
      if (d.dataset.mode === 'done') again(); else listen();
    };
    ui.self.onclick = () => {
      if (session || performance.now() < ui.calm) return;
      ui.calm = performance.now() + 800;
      alone();
    };
    d.addEventListener('close', () => {
      if (session) { teardown(session); session = null; }
      own = null;
      const host = document.querySelector('main');
      if (host) host.classList.remove('reading');
      cover(false);
      hold(false);
      roll();
      stroke(false);
      const t = tale, done = closed;
      tale = shelf = closed = null;
      if (done) done(whole, t);
    });
    // Пряника под пледом можно гладить: он сразу мурлычет. Окно чтения закрывает сцену, поэтому касания ловит его подложка.
    d.addEventListener('pointerdown', e => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
      if (!(session && session.live)) stroke(true);
    });
    ['pointerup', 'pointercancel'].forEach(n => d.addEventListener(n, () => stroke(false)));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      roll();
    });
    return ui;
  }

  function mode(m) {
    ui.dialog.dataset.mode = m;
    ui.dialog.classList.toggle('silent', silent);
    if (m !== 'done') ui.dialog.classList.remove('slept');
    ui.self.hidden = m !== 'idle' && !(m === 'done' && !silent);
    ui.label.textContent = m === 'self' ? 'Дальше' : m === 'listen' ? 'Закончить' : m === 'wait' ? 'Готовлюсь…' :
      m === 'done' ? (tale && whole ? 'Домой' : g.PryanikProba && whole ? 'Следующая страница' : 'Почитать ещё раз') : 'Читать вслух';
    ui.go.disabled = m === 'wait';
    ui.text.hidden = m === 'done';
    ui.shelf.hidden = !shelf || shelf.length < 2 || m !== 'idle';
    ui.result.hidden = m !== 'done';
    peek();
  }
  function line(text) { ui.line.textContent = text; ui.dialog.classList.toggle('hushed', !text); peek(); }

  function setPage(i) {
    page = i;
    const p = leaf();
    T = tokens(p.text, p.oov);
    state = display = fresh(T);
    shownPos = -1;
    scene('listen');
    ui.kicker.textContent = shelf ? '' : tale ? 'Сказка на ночь' : 'Сказка на ночь · страница ' + (i + 1) + ' из ' + PAGES.length;
    ui.title.textContent = p.title;
    ui.text.textContent = '';
    ui.words = []; ui.phrase = []; ui.of = phrases(p.text, T);
    // Фраза — один кусок: её фон идёт сплошной полосой вместе с пробелами между словами.
    let at = 0, ph = null;
    const text = (to, s) => { if (s) to.appendChild(document.createTextNode(s)); };
    T.forEach((t, k) => {
      let gap = p.text.slice(at, t.at);
      if (!ph || ui.of[k] !== ui.of[k - 1]) {
        // Точка остаётся у прежней фразы, тире и кавычка уходят к новой.
        const cut = ph ? gap.search(/\s/) + 1 : 0;
        if (ph) { text(ph, gap.slice(0, cut - 1)); text(ui.text, ' '); }
        ph = document.createElement('span'); ph.className = 'ph';
        ui.text.appendChild(ph); ui.phrase[ui.of[k]] = ph;
        gap = gap.slice(cut);
      }
      text(ph, gap);
      const span = document.createElement('span');
      span.className = 'w';
      span.textContent = t.text;
      ph.appendChild(span);
      ui.words.push(span);
      at = t.at + t.text.length;
    });
    if (ph) text(ph, p.text.slice(at));
    ui.text.scrollTop = 0;
    paint();
  }

  function phrase(n) { ui.phrase.forEach((el, i) => el.classList.toggle('now', i === n)); }

  // До чтения видно две-три строки, и кончаются они целым предложением (GPT, 26.12.2026).
  function peek() {
    ui.phrase.forEach(el => { el.hidden = false; });
    if (ui.dialog.dataset.mode !== 'idle' || !ui.dialog.open || !ui.phrase.length) return;
    const top = ui.text.getBoundingClientRect().top, line = parseFloat(getComputedStyle(ui.text).lineHeight) || 33;
    let last = 0;
    ui.phrase.forEach((el, i) => { if (el.getBoundingClientRect().bottom - top <= line * 3 + 4) last = i; });
    ui.phrase.forEach((el, i) => { el.hidden = i > last; });
  }

  function paint() {
    const s = display;
    ui.words.forEach((el, k) => {
      const cls = 'w' + (s.st[k] ? ' ' + s.st[k] : '') + (session && session.live && k === s.pos ? ' now' : '');
      if (el.className !== cls) el.className = cls;
    });
    phrase(session && session.live ? ui.of[Math.min(s.pos, T.length - 1)] : -1);
    if (s.pos !== shownPos && ui.words[s.pos]) {
      shownPos = s.pos;
      drowse();
      ui.words[s.pos].scrollIntoView({block: 'nearest', behavior: 'smooth'});
    }
  }

  // Ребёнок читает сам: игра показывает фразу за фразой и слов не оценивает.
  function alone() {
    silent = true;
    setPage(page);
    wake();
    const of = phrases(leaf().text, T);
    own = {of, at: 0, last: of[of.length - 1], from: Date.now()};
    mode('self');
    showOwn();
  }

  function showOwn() {
    ui.words.forEach((el, k) => { el.className = 'w' + (own.of[k] < own.at ? ' seen' : ''); });
    phrase(own.at);
    const el = ui.words[own.of.indexOf(own.at)];
    if (el) el.scrollIntoView({block: 'center', behavior: 'smooth'});
    if (own.at === own.last) ui.label.textContent = 'Дочитали';
    drowse();
    line(own.at === own.last ? 'Последняя фраза. Пряник почти уснул' : 'Прочитай Прянику эту фразу и нажми «Дальше»');
  }

  function turn() {
    if (own.at < own.last) { own.at++; showOwn(); return; }
    if (tale) { own = null; result({ok: 0, self: true}, true); asleep(); return; }
    data.log.push({at: Date.now(), page, sec: Math.round((Date.now() - own.from) / 1000), self: true, done: true});
    data.log = data.log.slice(-60);
    data.done = true; data.day = today(); data.page = page;
    store(data);
    own = null;
    result({ok: 0, self: true}, true);
    asleep();
  }

  function wake() {
    const r = room();
    if (r && r.cat.goal !== 'read') r.act('read', true);
  }

  function asleep() {
    const rm = room();
    if (rm) rm.act('sleep');
    if (soundOn()) purr();
  }

  // Полка: маленькие настоящие снимки, по ним выбирает и тот, кто ещё не читает.
  function books() {
    ui.shelf.textContent = '';
    shelf.forEach((b, i) => {
      const n = document.createElement('button'), pic = document.createElement('img');
      n.type = 'button'; n.setAttribute('aria-label', b.title); n.setAttribute('aria-pressed', String(b === tale));
      pic.src = b.img; pic.alt = ''; n.appendChild(pic);
      n.onclick = () => {
        if (session || tale === b) return;
        tale = b; whole = false; own = null;
        setPage(0); mode('idle'); line(CALL);
        ui.shelf.querySelectorAll('button').forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
        n.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'});
      };
      ui.shelf.appendChild(n);
    });
    ui.shelf.style.setProperty('--n', shelf.length > 4 ? 4.55 : 4);      // пятая обложка выглядывает: полку можно листать
    ui.shelf.scrollLeft = 0;
  }

  let hand = null;
  function stroke(on) {
    if (hand) { hand.pause(); hand = null; }
    if (!on || !soundOn()) return;
    hand = new Audio('media/purr.mp3'); hand.loop = true; hand.volume = .6;
    hand.play().catch(() => {});
  }

  const CALL = '';                              // кнопка говорит сама за себя
  function offer(opt) {
    // Касание книги в комнате открывает ту же полку, что и снимок «Читать».
    if (!(opt && opt.shelf) && g.HvDay && g.HvDay.book()) return;
    build();
    if (ui.dialog.open) return;
    shelf = opt && opt.shelf || null; closed = opt && opt.closed || null;
    tale = shelf ? shelf[0] : null;
    if (shelf) books();
    whole = false;
    data = load();
    if (data.done && data.day !== today()) {
      data.page = (data.page + 1) % PAGES.length;
      data.done = false;
      store(data);
    }
    const forced = parseInt(params.get('readpage'), 10);
    setPage(forced >= 1 && forced <= PAGES.length ? forced - 1 : data.page % PAGES.length);
    mode('idle');
    line(CALL);
    own = null;
    meter(0);
    ui.dialog.showModal();
    ui.text.scrollTop = 0;      // в закрытом окне сброс не действует: возвращалась прокрутка прошлого чтения
    peek();
    const host = document.querySelector('main');
    if (host) host.classList.add('reading');
    cover(true);
    hold(true);
    roll();
  }

  function again() {
    // ТОЛЬКО ДЛЯ ПРОБЫ: страницы подряд, а не по одной в день.
    setPage(g.PryanikProba && whole && !tale ? (page + 1) % PAGES.length : page);
    wake();
    if (silent) alone(); else listen();
  }

  // ---------- Слух: микрофон или тестовая запись → Vosk ----------

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(Object.assign(new Error('Нет файла ' + src), {name: 'LibMissing'}));
      document.head.appendChild(s);
    });
  }

  // Если правила страницы запретят обработчик, библиотека молчит: ловим запрет сами,
  // чтобы окно не висело на «настраивает ушки».
  function createModel() {
    return new Promise((resolve, reject) => {
      const done = (fn, v) => {
        document.removeEventListener('securitypolicyviolation', blocked);
        fn(v);
      };
      const blocked = e => {
        if (/^(worker|script)-src/.test(e.effectiveDirective || e.violatedDirective || ''))
          done(reject, Object.assign(new Error('Правила страницы запретили распознавание'), {name: 'Blocked'}));
      };
      document.addEventListener('securitypolicyviolation', blocked);
      g.Vosk.createModel(new URL(MODEL, location.href).href, -1)
        .then(m => done(resolve, m), e => done(reject, e || new Error('Модель не загрузилась')));
    });
  }

  // Модель грузим один раз. Сбой сбрасывает загрузку, а медленную — не бросаем.
  function loadModel() {
    if (!model) {
      model = (g.Vosk ? Promise.resolve() : loadScript(LIB)).then(createModel)
        .catch(e => { model = null; throw e; });
    }
    return model;
  }

  // Сколько одно нажатие ждёт модель. Первая распаковка на слабом телефоне
  // может идти дольше: тогда загрузка продолжается, а следующее нажатие её дождётся.
  function waitModel(ms) {
    let timer;
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error('Модель ещё грузится'), {name: 'Timeout'})), ms);
    });
    return Promise.race([loadModel(), late]).finally(() => clearTimeout(timer));
  }

  async function micInput(ctx) {
    const stream = await navigator.mediaDevices.getUserMedia({video: false,
      audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1}});
    return {node: ctx.createMediaStreamSource(stream), stop() { stream.getTracks().forEach(t => t.stop()); }};
  }

  async function testInput(ctx, name) {
    const res = await fetch('reading/test/' + encodeURIComponent(name) + '.wav');
    if (!res.ok) throw Object.assign(new Error('Нет записи ' + name), {name: 'TestMissing'});
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    return {node: src, begin(end) { src.onended = end; src.start(); }, stop() { try { src.stop(); } catch (e) {} }};
  }

  async function listen() {
    if (session) return;
    silent = false;
    const AC = g.AudioContext || g.webkitAudioContext;
    const media = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    if (!AC || (!test && !media)) { line('На этом устройстве микрофон недоступен.'); return; }
    setPage(page);
    // Звук создаём сразу по нажатию: иначе телефон его не включит.
    let ctx;
    try { ctx = new AC(); } catch (e) { line('На этом устройстве микрофон недоступен.'); return; }
    const me = session = {ctx, live: false, first: 0, last: 0, voice: 0, log: []};
    mode('wait');
    line('Пряник настраивает ушки…');
    // В первый раз модель распаковывается — на медленном телефоне это дольше.
    me.slow = setTimeout(() => { if (session === me && !me.live) { if (!/МБ|минутка/.test(ui.dialog.querySelector('.read-line').textContent)) line('В первый раз ушки настраиваются дольше. Подожди немного…'); }; }, 6000);
    // Микрофон освобождаем, даже если окно закрыли или модель не загрузилась.
    const opening = test ? testInput(me.ctx, test) : waitModel(600000).then(() => { if (session !== me) throw Error('книгу закрыли'); return micInput(me.ctx); });
    opening.then(input => { me.input = input; if (session !== me) teardown(me); else if (document.hidden) stop(); }, () => {});
    try {
      const [input, m] = await Promise.all([opening, waitModel(600000)]);
      me.input = input;
      if (session !== me) { teardown(me); return; }
      const rec = me.rec = new m.KaldiRecognizer(me.ctx.sampleRate, grammarFor(page, true, tale ? tale.text : '', tale ? tale.oov : []));
      rec.on('partialresult', msg => heard(me, msg.result.partial, false));
      rec.on('result', msg => heard(me, msg.result.text, true));
      const node = me.node = me.ctx.createScriptProcessor(4096, 1, 1);
      const mute = me.ctx.createGain();
      mute.gain.value = 0;
      node.onaudioprocess = e => {
        if (!me.live) return;
        level(me, e.inputBuffer.getChannelData(0));
        rec.acceptWaveform(e.inputBuffer);
      };
      input.node.connect(node);
      node.connect(mute);
      mute.connect(me.ctx.destination);
      if (me.ctx.state === 'suspended') await me.ctx.resume();
      // Разрешение дают в системном окне, игра в этот миг ещё на паузе. Если её и правда свернули, не слушаем.
      if (document.hidden) await new Promise(done => setTimeout(done, 1500));
      if (session !== me) { teardown(me); return; }
      if (document.hidden) throw Object.assign(new Error('Игра свёрнута'), {name: 'Hidden'});
      me.live = true;
      me.opened = performance.now();
      if (input.begin) input.begin(() => setTimeout(() => {
        if (me.live) { me.ending = true; rec.retrieveFinalResult(); }
      }, 900));
      mode('listen');
      line('Пряник слушает. Читай вслух!');
      paint();
      me.timer = setInterval(() => tick(me), 500);
    } catch (e) {
      teardown(me);
      if (session !== me) return;      // книгу уже закрыли или читают без микрофона
      session = null;
      mode('idle');
      const n = e && e.name;
      line(n === 'Hidden' ? CALL : n === 'NotAllowedError' || n === 'SecurityError' ? 'Микрофон выключен. Можно читать и без него, кнопка ниже.' :
        n === 'NotFoundError' ? 'Микрофон не найден. Можно читать и без него, кнопка ниже.' :
        n === 'Timeout' ? 'Ушки ещё настраиваются. Попробуй через минуту.' :
        n === 'TestMissing' ? 'Нет тестовой записи.' : 'Пряник сейчас не слышит. Можно читать и без микрофона, кнопка ниже.');
      if (g.console) console.warn('Почитай Прянику:', e);
    }
  }

  function level(me, data) {
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / Math.ceil(data.length / 4));
    if (rms > 0.015) me.voice = performance.now();
    meter(Math.min(5, Math.round(rms * 90)));
  }

  function meter(n) {
    ui.bars.forEach((b, i) => {
      b.style.height = (i < n ? 8 + i * 3 : 5) + 'px';
      b.classList.toggle('on', i < n);
    });
  }

  function tick(me) {
    if (!me.live) return;
    const now = performance.now();
    if (me.last && given(T, display, (now - Math.max(me.last, me.voice)) / 1000)) { state = display; finish(true); return; }
    if (display.st[display.pos] === 'try') line('Попробуй это слово ещё раз');
    else if (me.last && now - me.last > 12000) line('Пряник ждёт продолжения');
    else if (!me.first && now - me.opened > 15000) line('Пряник ждёт. Читай погромче');
    else if (now - me.voice < 1500) line('Пряник слушает, ушки торчком');
  }

  function heard(me, text, final) {
    if (session !== me || !me.live) return;
    const said = (text || '').trim().split(/\s+/).filter(Boolean);
    if (said.length) {
      me.last = performance.now();
      if (!me.first) me.first = me.last;
    }
    if (final && test && text) me.log.push(text);
    // Если догадка уже дошла до конца, а итог фразы — нет, верим догадке.
    ({state, display} = hear(T, {state, display, guess: me.guess}, said, final));
    paint();
    if (state.pos >= T.length || (final && rest(T, state.pos))) { finish(true); return; }
    if (!final && display.pos >= T.length && !me.guess) {
      // Дочитал по промежуточной догадке: просим окончательный итог фразы,
      // он точнее. Если итог задержится, хватит и догадки.
      me.guess = display;
      if (me.rec) me.rec.retrieveFinalResult();
      me.wrap = setTimeout(() => {
        if (session === me && me.live) { state = display = me.guess; finish(true); }
      }, 1500);
      return;
    }
    if (final && me.ending) finish(false);
  }

  function teardown(me) {
    me.live = false;
    clearInterval(me.timer);
    clearTimeout(me.wrap);
    clearTimeout(me.slow);
    const {input, node, rec, ctx} = me;
    me.input = me.node = me.rec = null;
    try { if (input) input.stop(); } catch (e) {}
    try { if (node) { node.onaudioprocess = null; node.disconnect(); } } catch (e) {}
    try { if (rec) rec.remove(); } catch (e) {}
    if (ctx.state !== 'closed') ctx.close().catch(() => {});
  }

  function finish(complete) {
    const me = session;
    if (!me) return;
    // «Закончить» почти в конце страницы — тоже дочитанная сказка.
    if (!complete && !me.hidden && given(T, display)) { state = display; complete = true; }
    const sec = me.first ? Math.max(0, (me.last - me.first) / 1000) : 0;
    teardown(me);
    session = null;
    if (test) g.PryanikReadingLog = me.log;
    display = state;
    paint();
    meter(0);
    const r = stats(T, state, sec);
    complete = complete && r.ok > 0;
    // Скорость и пропуски пока не показываем и не сравниваем: точность не проверена на детях.
    if (r.ok > 0 && !tale) {
      data.log.push({at: Date.now(), page, sec: r.sec, ok: r.ok, total: r.total, wpm: r.wpm, hard: r.hard, done: complete});
      data.log = data.log.slice(-60);
      if (complete) { data.done = true; data.day = today(); data.page = page; }
      store(data);
    }
    result(r, complete);
    if (complete) asleep();
  }

  function result(r, complete) {
    whole = !!complete;
    // Кнопка нового чтения встаёт на место «Дальше»: лишнее нажатие не должно прервать засыпание.
    if (whole) ui.calm = performance.now() + 2000;
    if (complete) scene('sleep');
    mode('done');
    // Дочитали: короткая карточка, чтобы были видны лапки. Итоги для взрослых — не на детском экране.
    ui.dialog.classList.toggle('slept', whole);
    ui.praise.textContent = complete ? (film ? 'Пряник засыпает…' : 'Пряник уснул.') :
      r.ok ? 'Пряник слушал и ждёт продолжения.' : 'Пряник ничего не услышал. Попробуй читать погромче.';
    ui.next.textContent = tale ? '' : complete && !g.PryanikProba ? (page + 1 < PAGES.length ? 'Новая страница — завтра.' : 'Завтра начнём книгу сначала.') : '';
    line('');
    ui.parent.textContent = '';
    ui.parent.hidden = !r.ok || (whole && !g.PryanikProba);
    if (ui.parent.hidden) return;
    const rows = [['Читал вслух', time(r.sec)], ['Телефон расслышал', words(r.ok) + ' из ' + r.total]];
    // ТОЛЬКО ДЛЯ ПРОБЫ: какие слова не засчитаны. В выпуске убрать.
    const missed = T.filter((t, k) => state.st[k] !== 'ok').map(t => t.g);
    if (g.PryanikProba) rows.push(['Не расслышал', missed.length ? missed.join(', ') : 'всё услышал']);
    const h = document.createElement('h3');
    h.textContent = 'Для родителей';
    ui.parent.appendChild(h);
    for (const [k, v] of rows) {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      row.append(dt, dd);
      ui.parent.appendChild(row);
    }
  }

  function purr() {
    try {
      const a = new Audio('media/purr.mp3');
      a.volume = 0.35;
      a.play().catch(() => {});
      setTimeout(() => a.pause(), 4200);
    } catch (e) {}
  }

  // Один раз за день: когда кот накормлен и поглажен, подсказываем про книгу.
  function hint() {
    const r = room(), care = g.PryanikCare;
    if (g.HvDay || hinted || !r || !care || document.querySelector('dialog[open]')) return;
    let st;
    try { st = care.status(); } catch (e) { return; }
    if (!st.home || !st.fed || !st.petted || st.sleeping) return;
    hinted = true;
    const d = load();
    if (d.done && d.day === today()) return;
    const h = new Date().getHours();
    r.say(h >= 18 || h < 5 ? 'Пора сказку на ночь: коснись книги' : 'Коснись книги и почитай Прянику', 5);
  }
  setInterval(hint, 4000);

  // Приложение сворачивают: микрофон выключаем сразу.
  // Пока ушки настраиваются, решаем через полторы секунды: сигнал паузы от системного окна разрешения
  // может прийти с опозданием, когда ребёнок уже вернулся. Свернули по-настоящему — микрофон отпускаем.
  function stop() {
    const me = session;
    if (!me) return;
    if (me.live) { me.hidden = true; finish(false); return; }
    setTimeout(() => {
      if (session !== me || me.live || !me.input || !document.hidden) return;
      teardown(me); session = null; mode('idle'); line(CALL);
    }, 1500);
  }

  g.PryanikReading = Object.assign({close() { if (ui) ui.dialog.close(); }, offer, stop, debug: () => ({page, state, display, live: !!(session && session.live)})}, engine);
})(typeof window !== 'undefined' ? window : globalThis);
