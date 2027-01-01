// Покупка города в браузере. Игра говорит с этим мостом так же, как с приложением Android (city-pass.js),
// а он — со службой оплаты сайта. Город открывает только ответ службы, а не возврат со страницы ЮKassa.
(function (g) {
  'use strict';
  // Проверка на учебной кассе: ?payapi=local, только на этом компьютере.
  const LOCAL = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('payapi') === 'local';
  const API = (LOCAL ? 'http://127.0.0.1:18991' : 'https://time-ticket.ru') + '/hvostik/api/city';
  const PRICE = 199, DAY = 864e5, NAME = {posad: 'sergiev-posad', volga: 'yaroslavl'};
  // Первые три записи общие с прежней игрой на сайте: купленное там открыто здесь, и наоборот.
  const PACK = 'hvostik.v1.pack', OWNED = 'hvostik.v1.cities', STARTED = 'hvostik.v1.city-orders', MINE = 'hvostik.v2.orders';
  const goal = name => { try { g.HVMetrika.goal(name); } catch (e) {} };
  const read = (key, blank) => { try { const v = JSON.parse(g.localStorage.getItem(key)); return v && Array.isArray(v) === Array.isArray(blank) ? v : blank; } catch (e) { return blank; } };
  const write = (key, v) => { try { g.localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const pack = () => { try { return g.localStorage.getItem(PACK) === '1'; } catch (e) { return false; } };
  const rec = city => read(MINE, {})[city] || null;
  function keep(city, patch) {
    const all = read(MINE, {});
    if (patch) all[city] = Object.assign({}, all[city], patch); else delete all[city];
    return write(MINE, all);
  }
  const links = {};      // адрес оплаты живёт только до закрытия страницы
  let turn = 0;

  // Все незакрытые заказы города: наш и начатые в прежней игре, там их могло быть несколько. Оплачен может быть любой.
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const started = city => read(STARTED, []).filter(o => o && o.city === NAME[city] && UUID.test(o.order)).map(o => o.order);
  const forget = (city, dead) => write(STARTED, read(STARTED, []).filter(o => o && !(o.city === NAME[city] && dead.includes(o.order))));
  function orders(city) {
    const r = rec(city);
    if (r && r.state === 'owned') return r.order ? [r.order] : [];      // купленное спрашиваем только из-за возврата денег
    return [...new Set((r && r.order && r.state !== 'refunded' ? [r.order] : []).concat(started(city).reverse()))];
  }
  for (const city in NAME) {
    const r = rec(city), last = started(city).pop();
    if (last && (!r || r.state === 'canceled') && !read(OWNED, []).includes(NAME[city])) keep(city, {order: last, state: 'pending', at: Date.now()});
  }

  function status(city) {
    const r = rec(city);
    if (pack()) return {state: 'owned', legacy: true};
    if (r && r.state === 'refunded') return {state: 'refunded'};
    if (r && r.state === 'owned' || read(OWNED, []).includes(NAME[city])) return {state: 'owned'};
    if (r && r.state === 'pending') return {state: 'pending', canContinue: true};
    return {state: r && r.state === 'canceled' ? 'canceled' : 'free'};
  }
  const changed = () => g.dispatchEvent(new Event('hvcitieschange'));
  function own(city, closed = started(city)) {
    const list = read(OWNED, []);
    if (!list.includes(NAME[city]) && !write(OWNED, list.concat(NAME[city]))) return false;
    forget(city, closed);
    return true;
  }
  function lose(city) { write(OWNED, read(OWNED, []).filter(n => n !== NAME[city])); }

  async function post(path, body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
    try {
      const r = await fetch(API + path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal: stop.signal});
      const data = await r.json().catch(() => ({}));
      // known: ответила сама служба. Чужая страница ошибки ничего не говорит о заказе.
      if (!r.ok) throw Object.assign(Error(data.error || 'касса ' + r.status), {status: r.status, known: typeof data.error === 'string'});
      return data;
    } finally { clearTimeout(timer); }
  }

  // Спросить службу обо всех заказах города и записать ответ.
  async function ask(city) {
    const dead = []; let wait = null, gone = null, lost = null;
    for (const order of orders(city)) {
      let a;
      try { a = await post('/check', {order}); if (!a.status) throw Error('пустой ответ'); } catch (e) {
        if (!(e.known && e.status === 404)) { lost = e; continue; }
        a = {status: 'canceled'};      // заказ до кассы не дошёл, платить по нему было негде
      }
      if (a.status === 'succeeded') {
        const was = status(city).state === 'owned';
        if (!own(city, dead.concat(order))) return {state: 'error'};      // остальные заказы помним: вдруг оплачен и второй
        keep(city, {order, state: 'owned', seen: Date.now()}); delete links[city];
        if (!was) { goal('pack_payment_confirmed'); goal('pack_unlock'); }
        return status(city);
      }
      if (a.status === 'pending') { wait = wait || {order, url: a.url}; continue; }
      dead.push(order); if (a.status === 'refunded') gone = order;
    }
    forget(city, dead);
    // Пока ждали ответа, заказ мог смениться: старый ответ нового заказа не касается.
    const r = rec(city);
    if (r && r.state === 'owned') {
      if (gone && gone === r.order) { keep(city, {state: 'refunded', seen: Date.now()}); lose(city); if (started(city).length) return ask(city); }      // вернули за дубль, второй заказ мог остаться оплаченным
    }
    else if (wait) { if (!r || r.state !== 'pending' || dead.includes(r.order)) keep(city, {order: wait.order, state: 'pending', at: r && r.at || Date.now()}); }
    else if (r && dead.includes(r.order) && !lost) keep(city, {state: gone === r.order ? 'refunded' : 'canceled'});
    const now = rec(city);
    if (wait && now && now.order === wait.order && wait.url) links[city] = wait.url; else delete links[city];
    if (lost && status(city).state !== 'owned') throw lost;      // о каком-то заказе не узнали: решать рано
    return status(city);
  }

  function number() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  }
  // Уходим только на страницу ЮKassa.
  function leave(url, mine) {
    let to; try { to = new URL(url); } catch (e) { return false; }
    if (to.protocol !== 'https:' || !/(^|\.)(yoomoney|yookassa)\.ru$/.test(to.hostname)) return false;
    if (mine === turn) setTimeout(() => { if (mine === turn) location.assign(to.href); }, 30);
    return true;
  }

  async function buy(city, email, mine) {
    if (orders(city).length) { const s = await ask(city); if (s.state === 'owned' || s.state === 'pending') return s; }
    if (mine !== turn) return status(city);      // пока спрашивали, окно закрыли: нового заказа не надо
    const order = number();
    if (!keep(city, {order, state: 'pending', at: Date.now()})) return {state: 'unavailable'};      // приватный режим: покупку негде запомнить
    write(STARTED, read(STARTED, []).concat({order, city: NAME[city]}).slice(-6));      // прежняя игра тоже должна знать о заказе
    let a;
    try { a = await post('/pay', {order, email, city, price: PRICE, back: location.origin + location.pathname}); } catch (e) {
      if (!e.known || e.status >= 500 && e.status !== 503) return {state: 'error'};      // ответ потерялся: заказ остаётся, его проверит «Проверить оплату»
      forget(city, [order]); keep(city, null);
      return {state: e.status === 400 ? 'invalid' : e.status === 409 ? 'updateRequired' : 'unavailable'};
    }
    links[city] = a.url;
    if (!leave(a.url, mine)) return {state: 'error'};
    goal('pack_pay');
    return status(city);
  }

  async function packCode(code) {      // коды прежнего набора «оба города»
    if (!g.crypto || !crypto.subtle) return false;
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hvostik:' + code.replace(/[^A-Z0-9]/g, '')));
    return (g.HV_PACK_HASHES || []).includes([...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24));
  }
  async function restore(city, code) {
    if (await packCode(code)) { try { g.localStorage.setItem(PACK, '1'); } catch (e) { return {state: 'error'}; } goal('pack_unlock'); return status(city); }
    const a = await post('/restore', {code});
    if (a.status === 'pending') return {state: 'verifying'};
    if (a.status !== 'succeeded') return {state: a.status};
    if (a.city !== city) return {state: 'cityMismatch'};
    if (!own(city)) return {state: 'error'};
    keep(city, null); goal('pack_unlock');
    return status(city);
  }

  const act = {
    status: city => status(city),
    check: city => ask(city),
    async continue(city, _, mine) {
      const s = await ask(city); if (s.state !== 'pending') return s;
      if (!links[city] || !leave(links[city], mine)) return {state: 'unavailable'};
      keep(city, {at: Date.now()});      // вернётся взрослый именно с этой оплаты
      return s;
    },
    buy, restore
  };
  g.HvCities = {request(line, payload, id) {
    const [op, city] = line.split(':'), done = r => g.HvCitiesResult(id, r);
    if (op === 'dismiss') { turn++; done({state: 'free'}); return; }
    if (!act[op] || !NAME[city]) { done({state: 'error'}); return; }
    const mine = op === 'status' ? turn : ++turn;
    Promise.resolve(act[op](city, payload, mine)).then(r => { done(r); if (op !== 'status') changed(); }, e => {
      done({state: op === 'restore' && e.known && (e.status === 404 || e.status === 400) ? 'invalid' : e.status === 429 || e.status === 503 || !e.status ? 'unavailable' : 'error'});
    });
  }};

  // Начатые оплаты спрашиваем сами при входе и возвращении, купленные — раз в день: вдруг деньги вернули.
  // Отменённые переспрашиваем ещё сутки, по разу за вход.
  let asking = false; const again = new Set();
  async function refresh() {
    if (asking || document.hidden || pack()) return;
    asking = true;
    for (const city in NAME) {
      const r = rec(city);
      const late = r && r.state === 'canceled' && Date.now() - (r.at || 0) < DAY && !again.has(city);
      if (!orders(city).length || !(r && (r.state === 'pending' || r.state === 'refunded') || late || r && r.state === 'owned' && Date.now() - (r.seen || 0) > DAY)) continue;
      if (late) again.add(city);
      const was = JSON.stringify(status(city));
      try { await ask(city); } catch (e) {}
      if (JSON.stringify(status(city)) !== was) changed();
    }
    asking = false;
  }
  document.addEventListener('visibilitychange', refresh);

  // Вернулись со страницы ЮKassa: показываем взрослому, что стало с его заказом.
  const back = location.hash === '#paid';
  if (back) history.replaceState(null, '', location.pathname + location.search);
  const homeReady = () => new Promise(done => (function wait(n) {      // ждём дом, иначе окно откроется над заставкой
    if (g.PryanikRoom && g.PryanikRoom.reading || n > 300) done(); else setTimeout(wait, 100, n + 1);
  })(0));
  const pause = ms => new Promise(done => setTimeout(done, ms));
  async function returned() {
    const mine = Object.keys(NAME).filter(c => (rec(c) || {}).order && rec(c).state !== 'refunded').sort((a, b) => (rec(b).at || 0) - (rec(a).at || 0));
    const had = mine.filter(c => status(c).state === 'owned');
    const asked = Promise.all(mine.filter(c => !had.includes(c)).map(c => ask(c).catch(() => {})));
    await homeReady(); await Promise.race([asked, pause(6000)]); changed();
    // Показываем то, за что платили сейчас. Старый отменённый заказ или давняя покупка тут ни при чём:
    // значит, платили в одном браузере, а банк вернул в другой.
    const city = mine.find(c => !had.includes(c) && status(c).state === 'owned') || mine.find(c => status(c).state === 'pending' || Date.now() - (rec(c).at || 0) < 3 * 36e5);
    if (!city) { if (!pack()) g.HvPass.lost(); return; }
    g.HvPass.paid(city);
    for (let i = 0; i < 6; i++) {      // банк иногда подтверждает через несколько секунд
      await pause(3000);
      if (status(city).state !== 'pending') return;
      if (document.hidden) continue;
      try { await ask(city); } catch (e) {}
      if (status(city).state !== 'pending') changed();
    }
  }
  g.addEventListener('load', () => {
    if (back) returned(); else refresh();
    // Ссылка из прежней игры: покупка теперь только здесь.
    if (location.hash === '#goroda') { history.replaceState(null, '', location.pathname + location.search); homeReady().then(() => g.HvPass.open('')); }
  });
})(window);
