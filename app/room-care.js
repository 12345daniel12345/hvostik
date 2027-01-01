// Дом и поездки открываются по очереди. Каждое действие сверяем с последним
// сохранением всего кота, в том числе после возврата из истории браузера.
(function (g) {
  'use strict';
  const L = g.Life;
  const foods = {chicken:'Курица', duck:'Утка', rabbit:'Кролик', salmon:'Лосось', trout:'Форель', turkey:'Индейка'};
  let current, source, writable = false, failed = false;

  function matches(raw, data) {
    // Life.load откладывает поездку в закрытый город: сравниваем с диском после того же шага.
    try { const saved = JSON.parse(raw); if (!saved) return false; if (saved.trip) L.protect(saved.trip); return JSON.stringify(saved) === JSON.stringify(data); }
    catch { return false; }
  }

  function unknownVersion(raw) {
    try {
      const data = JSON.parse(raw);
      return data && data.v !== undefined && data.v !== 2;
    } catch { return false; }
  }

  function read(now) {
    try {
      const db = g.localStorage;
      const raw = db.getItem(L.key);
      if (!current || source !== raw) {
        const previous = db.getItem(L.key + '.prev');
        // Life.load проверяет схему и при необходимости берёт резервную копию.
        // Не заменяем чужой формат или две повреждённые записи новым профилем.
        current = L.load({getItem:k => k === L.key ? raw : previous}, now);
        writable = !unknownVersion(raw) &&
          ((raw === null && previous === null) || matches(raw, current) || matches(previous, current));
        source = raw;
        failed = false;
      }
      return writable ? db : null;
    } catch {
      if (!current) current = L.fresh(now);
      return null;
    }
  }

  function snapshot(s, now, persistent) {
    const needs = L.wants(s, now, g.Clinic.info(s.clinic));
    // Время прибытия и выдачу сувенира изменяет только Trips.settle.
    const home = !s.trip.run && !s.trip.pending && !s.trip.last && !needs.guest;
    const dishes = Object.keys(foods).filter(k => k === 'chicken' || k === 'duck' || s.items[k])
      .map(key => ({key, label:foods[key]}));
    return {
      home, dishes, persistent, canFeed: home && needs.age('food') >= .5,
      sleeping: needs.sleeping, hungry: !!needs.hungry, visits:{...s.trip.visits},
      fed: needs.age('food') < .5, petted: needs.age('pet') < 30,
      sound: s.sounds !== false, mouse: !!s.items.mouse,
      souvenir: s.album.some(m => m.id === 'tiny'), hint: needs.hint,
      worn: {...s.worn}, items: {...s.items}, coins:s.coins, bond:s.bond, tale:s.tale || '',
      first: s.roomFirstDay && {...s.roomFirstDay}
    };
  }

  function status() {
    const now = Date.now(), db = read(now);
    return snapshot(current, now, !!db && !failed);
  }

  function save(db) {
    failed = !db || !L.store(db, current);
    if (!failed) source = JSON.stringify(current);
  }

  function enter() {
    const now = Date.now(), db = read(now);
    const before = snapshot(current, now, !!db && !failed);
    if (!before.home || !db || source == null) return before;
    const staleTale = before.first && before.first.fish === 'found' &&
        current.tale === 'Пока тебя не было, рыбка чуть не сбежала. Хвост всё ещё торчит.';
    if (staleTale) current.tale = '';
    const recent = now - current.last <= 1800000 && L.day(current.seenAt || current.last) === L.day(now);
    if (recent && !staleTale) return before;
    if (!recent) L.visit(current, now, g.Clinic.info(current.clinic).caredThrough);
    save(db);
    return status();
  }

  function importFirstDay(first) {
    const now = Date.now(), db = read(now), s = current;
    if (!db || s.roomFirstDay || s.stamps.food || !snapshot(s, now, true).home) return;
    if (!first.dish || first.fish !== 'room' || (first.hideAt !== null && first.hideAt <= now)) return;
    // Автономная v1 не записывала часы еды. Для ещё не наступившего утра
    // даём один обычный перерыв от входа. Ни лапок, ни новой привычки.
    s.stamps.food = now;
    s.roomFirstDay = {petted:first.petted, dish:first.dish, hideAt:first.hideAt, fish:first.fish};
    save(db);
  }

  function complete(kind, value, first) {
    const now = Date.now(), db = read(now), s = current;
    const before = snapshot(s, now, !!db && !failed);
    const reject = reason => ({ok:false, persistent:before.persistent, reason});
    if (!before.home) return reject('away');
    if (!['food','pet','water','play','sleep','fish','sound','wake'].includes(kind)) return reject('unknown');
    if (kind === 'wake') {
      if (s.sleepUntil) { s.sleepUntil = 0; save(db); }
      return {ok:true, persistent:!!db && !failed};
    }
    if (kind === 'food') {
      if (!before.canFeed) return reject('full');
      if (!before.dishes.some(d => d.key === value)) return reject('locked');
    }
    if (kind === 'fish' && (!first || first.fish !== 'found')) return reject('hidden');
    if (now < (s.stamps[kind] || 0)) return reject('clock');
    L.visit(s, now, g.Clinic.info(s.clinic).caredThrough);
    let reaction = '';
    if (kind === 'sound') {
      s.sounds = !!value;
    } else if (kind === 'fish') {
      s.tale = '';
      L.memory(s, 'blanket-fish', 'Тайник под пледом',
        'Сначала показался хвостик. Так вот куда Пряник спрятал рыбку!', 'art/fish.webp', now);
    } else {
      if (kind !== 'sleep') s.sleepUntil = 0;
      if (kind === 'food') {
        reaction = L.feed(s, value, now);
        L.memory(s, 'meal', 'Первые крошки', 'Первое блюдо Пряника — ' + foods[value].toLowerCase() + '.',
          'art/crunch.webp', now);
      } else if (kind === 'pet') {
        s.pets = (s.pets || 0) + 1;
        s.side = value < 0 ? 'left' : 'right';
        L.memory(s, 'touch', 'Первое «мур»', 'Пряник подставил щёчку и сам потянулся к ладони.', 'art/rub.webp', now);
      } else if (kind === 'play') {
        L.memory(s, 'hunter', 'С поличным', 'Рыбка шевельнулась совсем чуть-чуть. Этого хватило.', 'art/fish.webp', now);
      } else if (kind === 'sleep') {
        L.memory(s, 'night', 'Перед сном', 'Пряник устроился поудобнее и закрыл глаза.', 'art/night.webp', now);
      }
      L.mark(s, kind, now);
    }
    // Если приложение закроется между общей записью и отдельной записью
    // первого дня, восстановим историю из того же действия, без новой награды.
    if (first) s.roomFirstDay = {...first};
    save(db);
    if (g.HvDay && g.HvDay.deed) g.HvDay.deed(kind);      // из этих дел складывается книга «Мы с Пряником»
    return {ok:true, reaction, persistent:!failed};
  }

  // «День с Пряником»: что привезли из дороги и новое утро. Монет, лапок и счёта здесь нет.
  function journey(what, value) {
    const now = Date.now(), db = read(now), s = current;
    if (!db) return false;
    if (what === 'samovar') {
      L.memory(s, 'tiny', 'Самовар с напёрсток', 'В Туле мы нашли крошечный самовар. В него помещаются всего три капли воды!',
        'journeys/media/tula-samovar-cat-winter.webp', now, 'Тула');
    } else if (what === 'mouse') {
      // Мышку, которая уже живёт дома, не отнимаем.
      if (value) s.items.mouse = 1;
    } else if (what === 'posad' || what === 'volga') {
      const old = s.trip.visits && s.trip.visits[what];
      s.trip.visits = Object.assign({}, s.trip.visits, {[what]: Object.assign({at: now}, old, {take: true})});
    } else if (what === 'home') {
      // Прежняя игра могла оставить Пряника в поезде по часам или у соседки. Теперь он всегда ждёт дома.
      if (!s.trip.run && !s.trip.pending && !s.trip.last && !(s.clinic.until > now)) return true;
      ['run', 'pending', 'last', 'paused'].forEach(k => { delete s.trip[k]; });
      if (s.clinic.until > now) s.clinic.until = now;
    } else if (what === 'morning') {
      s.sleepUntil = 0;
      if (s.stamps.food > now - 1860000) s.stamps.food = now - 1860000;
    } else return false;
    save(db);
    return !failed;
  }

  g.PryanikCare = {journey, status, complete, enter, importFirstDay};
})(window);
