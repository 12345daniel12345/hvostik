(() => {
  'use strict';

  const H = window.Hvostik;
  const story = window.HV_STORY;
  const media = window.HVPet;
  const voice = window.HVVoice;
  const routes = window.HVRouteMap;
  const quiz = window.HVQuiz;
  const metrics = window.HVMetrics;
  const ambience = window.HVAmbience;
  // Платные города: каждый открывается отдельной оплатой в ЮKassa через сервер Хвостика (22.12.2026).
  // Отметка хранится на устройстве; код из чека — только чтобы открыть город на другом телефоне.
  const PAID = { price: '199 ₽', amount: 199, api: 'https://time-ticket.ru/hvostik/api', cities: {
    'sergiev-posad': { product: 'posad', trip: 'к Троице-Сергиевой лавре и матрёшкам', road: 'до Сергиева Посада' },
    yaroslavl: { product: 'volga', trip: 'на Стрелку Волги и к медведю с герба города', road: 'до Ярославля' },
  } };
  // Проверка на учебной ЮKassa: ?check=1&payapi=local — только на этом компьютере.
  if (new URLSearchParams(location.search).get('payapi') === 'local' && location.hostname === '127.0.0.1') PAID.api = 'http://127.0.0.1:18991/hvostik/api';
  const packKey = 'hvostik.v1.pack';          // прежний набор: открыты оба города
  const ownedKey = 'hvostik.v1.cities';       // города, купленные по отдельности
  const ordersKey = 'hvostik.v1.city-orders'; // начатые оплаты: номер заказа и город, без почты
  const paidCity = (id) => Boolean(PAID.cities[id]);
  const readList = (key) => {
    try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : []; } catch { return []; }
  };
  let payNote = '';
  let payCity = '';
  let ownedCities = readList(ownedKey).filter(paidCity);
  try { if (localStorage.getItem(packKey) === '1') ownedCities = Object.keys(PAID.cities); } catch { /* приватный режим */ }
  window.HV_CITIES.forEach((place) => { if (ownedCities.includes(place.id)) place.доступно = true; });
  // Купленный город, где ещё не были: первая поездка начинается сразу.
  const quickTrip = (id) => paidCity(id) && ownedCities.includes(id) && !pet.visited.includes(id);
  const closedPaid = () => Object.keys(PAID.cities).filter((id) => !ownedCities.includes(id));
  const home = { id: H.HOME_CITY_ID, name: 'Москва', tagline: 'Возвращение домой', coordinates: window.HVMap.home };
  const cities = [home, ...window.HV_CITIES];
  const openCities = cities.filter(({ id }) => H.isOpen(cities, id));
  const storageKey = 'hvostik.v1';
  const childKey = `${storageKey}.child`;
  const subsKey = `${storageKey}.subs`;
  const query = new URLSearchParams(location.search);
  const guestMode = query.has('guest');
  const guest = guestMode ? H.decodeGuest(query.get('guest'), cities) : null;
  const checkMode = query.get('check') === '1';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const species = {
    cat: { label: 'Кот', name: 'Пряник' },
    dog: { label: 'Пёс', name: 'Бублик' },
  };
  const places = {
    'tula-kremlin': 'у кремля', 'tula-samovar': 'в музее самоваров',
    'sergiev-posad-lavra': 'у лавры', 'sergiev-posad-matryoshka': 'у матрёшек',
    'pereslavl-botik': 'у Плещеева озера', 'pereslavl-ryapushka': 'у Плещеева озера',
    'rostov-kremlin': 'у озера Неро', 'rostov-finift': 'в музее финифти',
    'yaroslavl-strelka': 'на Стрелке', 'yaroslavl-bear': 'у городского герба',
  };
  const cityPlaces = { tula: 'у кремля', 'sergiev-posad': 'у лавры', pereslavl: 'у Плещеева озера', rostov: 'у озера Неро', yaroslavl: 'у Волги' };
  const icons = {
    bowl: '<path d="M3 11h18l-2.1 7.2a2 2 0 0 1-1.9 1.4H7a2 2 0 0 1-1.9-1.4L3 11ZM4 11a8 8 0 0 1 16 0M9 6l1 1m4-2 1 1"/>',
    moon: '<path d="M20.4 14.4A8.7 8.7 0 0 1 9.6 3.6 8.8 8.8 0 1 0 20.4 14.4Z"/><path d="M17 4v4m-2-2h4"/>',
    heart: '<path d="M12 20S3.2 15.2 3.2 9.7a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9C20.8 15.2 12 20 12 20Z"/>',
    paw: '<ellipse cx="5" cy="10" rx="1.5" ry="2.2" transform="rotate(-22 5 10)"/><ellipse cx="9.5" cy="6.4" rx="1.5" ry="2.2"/><ellipse cx="14.5" cy="6.4" rx="1.5" ry="2.2"/><ellipse cx="19" cy="10" rx="1.5" ry="2.2" transform="rotate(22 19 10)"/><path d="M7 16c2-1.7 2.5-4 5-4s3 2.3 5 4c1.8 1.9.7 4.2-1.5 4.2-1.4 0-2.3-.8-3.5-.8s-2.1.8-3.5.8c-2.2 0-3.3-2.3-1.5-4.2Z"/>',
    map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Zm6-2v14m6-12v14"/>',
    book: '<path d="M5 4h13a1 1 0 0 1 1 1v15H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-1 14a2 2 0 0 1 2-2h13M8 4v12m3-7h5m-5 3h3"/>',
    pin: '<path d="M19 10c0 4.5-7 10-7 10s-7-5.5-7-10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/>',
    dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    next: '<path d="M5 12h13m-5-5 5 5-5 5"/>',
    left: '<path d="m14 6-6 6 6 6"/>',
    right: '<path d="m10 6 6 6-6 6"/>',
    train: '<rect x="5" y="3.5" width="14" height="15" rx="4"/><path d="M5 12h14M8 19l-2 2m10-2 2 2M12 4v8m-3 3h.1m5.9 0h.1"/>',
    bag: '<rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 15h14m-7-2v4"/>',
    phone: '<path d="M7 3.5 9.5 8 7.6 9.9a13.4 13.4 0 0 0 6.5 6.5l1.9-1.9 4.5 2.5-.6 2.4a2 2 0 0 1-2.1 1.5A16.6 16.6 0 0 1 3.1 6.2a2 2 0 0 1 1.5-2.1Z"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    stamp: '<path d="M4 4h16v16H4zM7.5 16l3.5-4 2 2 2-3 2 5z"/><circle cx="9" cy="8.5" r=".8"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 8 8 5 8-5"/>',
    home: '<path d="m3 11 9-7 9 7m-2-1v10H5V10m5 10v-6h4v6"/>',
  };
  const foodArt = {
    bowl: '<path fill="#a85f3e" d="M5 12h14l-2 7H7Z"/><path fill="#e1ab6d" d="M6 12c1-3 3-4 6-4s5 1 6 4Z"/><path d="M10 10v.5m4-.5v.5"/>',
    'fish-stick': '<path fill="#d38c4d" d="M5 12c3-4 7-4 10 0l4-3v6l-4-3c-3 4-7 4-10 0Z"/><path d="M8.5 12h.1"/>',
    bone: '<path fill="#e6c490" d="M8 7a2.5 2.5 0 1 0-4 2.8 2.5 2.5 0 0 0 3.5 2.5l8 3a2.5 2.5 0 1 0 4-2.8A2.5 2.5 0 0 0 16 10Z"/>',
    'samovar-milk': '<path fill="#bd7951" d="M9 7h6l3 4v4l-3 2H9l-3-2v-4Z"/><path d="M9 20h6m-3-3v3m-4-9H4v3m14-3h2v4M10 4h4m-2 0v3"/>',
    'tail-gingerbread': '<rect x="5" y="6" width="14" height="12" rx="3" fill="#a75b3d"/><path d="M8 14h8m-7-4h6"/>',
    'matryoshka-pie': '<path fill="#cf805b" d="M8 8a4 4 0 1 1 8 0l3 8c1 6-15 6-14 0Z"/><circle cx="12" cy="8" r="1.6" fill="#fce4b0"/><path d="M9 16l3-2 3 2"/>',
    'bench-bagel': '<path fill="#c78850" fill-rule="evenodd" d="M21 12a9 7 0 1 1-18 0 9 7 0 0 1 18 0Zm-6 0a3 2 0 1 0-6 0 3 2 0 0 0 6 0Z"/><path d="m7 9 1-.5m7 7 1-.5"/>',
    'fish-pie': '<path fill="#c58d58" d="m4 14 4-6h8l4 6-3 4H7Z"/><path d="m8 13 2-1 3 1 3-1m-5 3 2 1"/>',
    'ship-biscuit': '<path fill="#b7714e" d="M4 15h16l-3 4H7Z"/><path fill="#e5b679" d="M11 14V5l-5 9Zm2 0V8l4 6Z"/>',
    'tail-soup': '<path fill="#c87958" d="M5 12h14a7 7 0 0 1-14 0Z"/><path d="M8 20h8M9 9c-2-2 2-2 0-4m5 4c-2-2 2-2 0-4"/>',
    'cheese-bell': '<path fill="#e2aa4e" d="M6 16c2-3 2-9 6-9s4 6 6 9Z"/><path d="M10 19c1 2 3 2 4 0m-2-12V4m-2 8h.1m3 1h.1"/>',
    'river-cream': '<path fill="#d4bd91" d="M8 9h8l2 3-2 8H8l-2-8Z"/><path fill="#f6dfb3" d="M7 9c0-2 2-3 4-3l2-3c0 2 4 3 4 6Z"/><path d="M9 14c2-2 4 2 6 0"/>',
    'bear-paw': '<path fill="#9c604a" d="M5 16c0-2 4-6 7-6s7 4 7 6c0 4-14 4-14 0Z"/><circle cx="5" cy="10" r="1.5" fill="#bf875d"/><circle cx="9" cy="6" r="1.5" fill="#bf875d"/><circle cx="15" cy="6" r="1.5" fill="#bf875d"/><circle cx="19" cy="10" r="1.5" fill="#bf875d"/>',
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const screen = $('#screen');
  const art = $('#scene-art');
  const controls = $('#scene-controls');
  const touch = $('#scene-touch');
  const effects = $('#scene-effects');
  const noteCard = $('#road-note');
  const dialog = $('#sheet');
  const content = $('#sheet-content');
  const notice = $('#storage-notice');
  const toHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
  const icon = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`;
  const treatIcon = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="#ffdfa2" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${foodArt[id]}</svg>`;
  const city = (id) => cities.find((place) => place.id === id);
  const cityName = (id) => city(id)?.name ?? routes.stopName(id);
  const cases = (id) => story.cases[id] ?? city(id)?.cases ?? { to: cityName(id), in: cityName(id) };
  const clock = (time) => new Date(time).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const date = (time) => new Date(time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

  let pet = null;
  let child = false;
  let subs = true;
  try { subs = localStorage.getItem(subsKey) !== '0'; } catch { /* приватный режим: субтитры включены */ }
  let selected = 'cat';
  let draft = species.cat.name;
  let editing = false;
  let mode;
  let sheet;
  let focusBack;
  let selectedCity;
  let sheetTravelReason;
  let replay;
  let line = '';
  let lastFeeling;
  let helloTimer;
  let autoTimer;
  let rideTimer;
  let lastStroke = -Infinity;
  let feeding = false;
  let hiddenSince = 0;
  let strokePointer;
  let subtitleVariant = new Map();
  let quizFeedback = '';
  let filmDone = false;
  let homecoming = null;

  function store(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      notice.hidden = false;
    }
  }

  function save(next) {
    pet = next;
    store(storageKey, pet ? JSON.stringify({ pet, 'cities-version': 3 }) : null);
    return pet;
  }

  function load(now) {
    if (guestMode) return 0;
    try {
      child = localStorage.getItem(childKey) === '1';
      const raw = JSON.parse(localStorage.getItem(storageKey))?.pet;
      if (!raw?.name) return 0;
      const absence = now - (raw.updatedAt ?? now);
      save(H.tick(H.normalizePet(raw, now), now));
      return absence;
    } catch {
      notice.hidden = false;
      return 0;
    }
  }

  function phrase(key, values = {}, index) {
    const choices = story.voice[pet.species][key];
    const next = subtitleVariant.get(key) ?? 0;
    if (index === undefined && !child) subtitleVariant.set(key, next + 1);
    const text = child && index === undefined
      ? choices.reduce((short, candidate) => candidate.length < short.length ? candidate : short)
      : choices[index ?? next % choices.length];
    return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
  }

  // then — что сделать, когда реплика договорена (автолистание вступления и рассказа в городе).
  function say(text, then) {
    clearTimeout(helloTimer);
    clearTimeout(autoTimer);
    line = text;
    const subtitle = $('#subtitle');
    if (subtitle) {
      subtitle.textContent = text;
      subtitle.hidden = !text;
    }
    const recorded = Boolean(text) && voice.has(text, pet?.species);
    if (text && (recorded || !then)) media.talk(text);
    else media.stopTalking();
    const next = then ? () => { autoTimer = setTimeout(then, 700); } : null;
    const done = () => { ambience.duck(false); next?.(); };
    const playing = Boolean(text) && !document.hidden && pet && voice.say(text, pet.species, { child, onEnd: done });
    ambience.duck(playing);
    if (playing || !then) return;
    // Без звука — по времени чтения субтитра; фраза без записи (своё имя) при скрытых субтитрах — сразу дальше.
    autoTimer = setTimeout(then, recorded || subs ? Math.max(2200, voice.duration(text)) : 0);
  }

  function feeling(now = Date.now()) {
    lastFeeling = H.feeling(pet, now);
    return phrase(lastFeeling);
  }

  function greet() {
    if (!['free', 'sleep', 'trip'].includes(mode)) return;
    say(phrase('hello'));
    helloTimer = setTimeout(() => say(feeling()), media.duration(line) + 160);
  }

  function currentMode(now) {
    if (guestMode) return 'guest';
    if (!pet || editing) return 'select';
    if (replay) return 'replay';
    if (pet.tulaAdventure >= 1 && pet.tulaAdventure <= 5 && !pet.trip && !pet.scene) return 'tula-adventure';
    const state = H.stateOf(pet);
    return state === 'free' && H.isAsleep(pet, now) ? 'sleep' : state;
  }

  function frameFor(view, animal, id, activityId) {
    if (view === 'select') return `scenes/train-${animal}-winter`;
    if (view === 'sleep') return `live/${animal}-night`;
    if (view === 'trip') return `live/${animal}-train`;
    if (id === 'tula') {
      const variant = animal === 'cat' ? 'cat-winter-portrait' : `${animal}-winter`;
      return activityId === 'tula-samovar'
        ? `scenes/tula-samovar-${variant}`
        : `scenes/tula-arrive-${variant}`;
    }
    if (!id || id === home.id || view === 'select') return `${animal}-home`;
    // Свои зимние кадры есть только в Туле; в остальных городах — дорожный кадр.
    return `live/${animal}-train`;
  }

  // Живой питомец (ролики Kling) — на чистых фонах дома и городов маршрута. Сон — прежний кадр.
  const liveBackgrounds = { moscow: 'home', tula: 'tula', 'sergiev-posad': 'sergiev-posad', pereslavl: 'pereslavl', rostov: 'rostov', yaroslavl: 'yaroslavl' };
  // Свои места у занятий (музей самоваров — внутри, не у кремля).
  const activityBackgrounds = { 'tula-samovar': 'tula-samovar' };
  // Сюда добавляются только готовые файлы из video/scenes/, чтобы игра не запрашивала несуществующие ролики.
  const sceneClips = {
    'arrive:tula': { cat: 'tula-arrive-cat-winter-portrait', dog: 'tula-arrive-dog-winter' },
    'tula-samovar': { cat: 'tula-samovar-cat-winter-portrait', dog: 'tula-samovar-dog-winter' },
    // 08.12: платные города — сняты только с котом (пёс под замком).
    'arrive:sergiev-posad': { cat: 'sergiev-posad-arrive-cat-winter' },
    'sergiev-posad-lavra': { cat: 'sergiev-posad-lavra-cat-winter' },
    'sergiev-posad-matryoshka': { cat: 'sergiev-posad-matryoshka-cat-winter' },
    'arrive:yaroslavl': { cat: 'yaroslavl-arrive-cat-winter' },
    'yaroslavl-strelka': { cat: 'yaroslavl-strelka-cat-winter' },
    'yaroslavl-bear': { cat: 'yaroslavl-bear-cat-winter' },
    'sergiev-posad-lavra:3': { cat: 'sergiev-posad-lavra-talk-nataly' },
    'sergiev-posad-matryoshka:3': { cat: 'sergiev-posad-matryoshka-talk-nataly' },
    'yaroslavl-strelka:0': { cat: 'yaroslavl-strelka-talk-nataly' },
    'yaroslavl-bear:3': { cat: 'yaroslavl-bear-talk-nataly' },
  };
  const introClip = 'cat-intro-nataly';
  const sceneClipDelays = {
    'intro:0': 8300,
    'sergiev-posad-lavra:3': 8300,
    'sergiev-posad-matryoshka:3': 7400,
    'yaroslavl-strelka:0': 8300,
    'yaroslavl-bear:3': 8300,
  };
  // У кота чистовой фильм поездки 40,6 с со звуком: зациклен на всю дорогу (владелец 03.12), звук по opt-in; у пса пока прежний ролик.
  const trainClips = { cat: 'train-cat-trip', dog: 'train-dog-winter' };
  // Каждая поездка кота начинается с фильма выезда из дома (сборы + выход, один раз), затем — зацикленная дорога (владелец 05.12).
  const departureClip = 'sbory-vykhod';
  function liveFor(view, animal, id, activityId) {
    if (view === 'select' || view === 'sleep' || view === 'tula-adventure') return null;
    // После фильма поездки кот остаётся живым в своём вагоне (фон `img/bg/train.webp`).
    if (view === 'trip') return 'train';
    const place = !id ? home.id : id;
    if (animal === 'cat' && place === home.id) return null;
    if (activityId && activityBackgrounds[activityId]) return activityBackgrounds[activityId];
    return liveBackgrounds[place] ?? null;
  }
  function playScene(key) {
    const name = sceneClips[`${key}:0`]?.[pet.species] ?? sceneClips[key]?.[pet.species];
    if (name) media.scene(name);
  }

  function action(label, id, { kind = 'primary', glyph, attrs = '' } = {}) {
    return `<button type="button" class="${kind}" data-action="${id}" ${attrs}>${glyph ? icon(glyph) : ''}<span>${toHtml(label)}</span></button>`;
  }

  function round(label, id, glyph, attrs = '') {
    return `<button type="button" class="round" data-action="${id}" aria-label="${label}" title="${label}" ${attrs}>${icon(glyph)}</button>`;
  }

  const statusKinds = [
    ['satiety', 'Сытость', 'bowl', H.LIMIT.hungry],
    ['energy', 'Бодрость', 'moon', H.LIMIT.sleepy],
    ['mood', 'Настроение', 'heart', H.LIMIT.bored],
  ];

  function rings() {
    return `<div class="needs" aria-label="Состояние питомца">${statusKinds.map(([key, label, glyph]) => `
      <span class="need" data-need="${key}" role="img" aria-label="${label}" title="${label}">
        <svg class="need-ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5"></circle><circle class="need-level" cx="18" cy="18" r="15.5" pathLength="100"></circle>
        </svg>${icon(glyph)}
      </span>`).join('')}</div>`;
  }

  function paintRings() {
    if (!pet) return;
    for (const [key, label, , threshold] of statusKinds) {
      const ring = $(`[data-need="${key}"]`);
      if (!ring) continue;
      const value = pet[key];
      ring.style.setProperty('--level', value);
      ring.toggleAttribute('data-low', value < threshold);
      const level = value < threshold ? 'низкий' : value >= 70 ? 'высокий' : 'средний';
      ring.setAttribute('aria-label', `${label}, ${level} уровень`);
    }
  }

  function header(name, where, { status = false, menu = false, glyph = 'pin' } = {}) {
    return `<header class="scene-head">
      <div class="identity"><h1 id="scene-title">${toHtml(name)}</h1>
        <p>${icon(glyph)}${toHtml(where)}</p></div>
      ${status ? rings() : ''}
      ${menu ? round('Меню', 'menu', 'dots', 'aria-haspopup="dialog"') : ''}
    </header>`;
  }

  const subtitleClass = () => subs ? 'subtitle caption' : 'sr-only';
  const subtitle = () => `<p id="subtitle" class="${subtitleClass()}" role="status" ${line ? '' : 'hidden'}>${toHtml(line)}</p>`;
  const locationLabel = (id) => id === home.id ? 'Дома' : `в ${cases(id).in}`;
  const illustration = () => '<span class="media-caption">Иллюстрация</span>';
  const aiVideo = () => '<span class="media-caption">ИИ-видео</span>';

  function dock(trip = false) {
    return `<nav class="dock" aria-label="Действия с питомцем">
      ${round(trip ? 'Покормить из рюкзака' : 'Покормить', 'feed', trip ? 'bag' : 'bowl', 'aria-haspopup="dialog"')}
      ${round(trip ? 'Карта маршрута' : 'Карта', trip ? 'route' : 'map', 'map', 'aria-haspopup="dialog"')}
      ${round('Как ты?', 'feeling', 'paw')}
      ${round('Дневник', 'diary', 'book', 'aria-haspopup="dialog"')}
    </nav>`;
  }

  function dots(total, i) {
    return `<div class="story-dots" role="img" aria-label="Реплика ${Math.min(i + 1, total)} из ${total}">
      ${Array.from({ length: total }, (_, n) => `<i class="${n === i ? 'current' : n < i ? 'read' : ''}"></i>`).join('')}
    </div>`;
  }

  function selection() {
    return `<header class="scene-head select-head"><p class="wordmark">${icon('paw')} Хвостик</p></header>
      <div class="scene-bottom selection-bottom">
        <h1 id="scene-title">${editing ? `Попутчик: ${toHtml(draft)}` : 'Знакомься, Пряник'}</h1>
        ${editing ? `<div class="species-select"><div><strong>${species[selected].label} · настройки</strong><small>Дом, забота и три города</small></div></div>` : `
          <div class="pet-options" aria-label="Выбор питомца">
            <div class="pet-option is-open"><strong>Кот Пряник</strong><small>Доступен</small></div>
            <div class="pet-option is-locked" aria-label="Пёс Бублик, скоро"><strong>Пёс Бублик</strong><small>Скоро</small></div>
          </div>`}
        <form id="pet-form">
          <label for="pet-name">Имя попутчика</label>
          <input id="pet-name" name="pet-name" value="${toHtml(draft)}" maxlength="20" required autocomplete="off" enterkeyhint="done">
          <button class="primary" type="submit">Это мой попутчик ${icon('next')}</button>
        </form>
        ${editing ? action('Вернуться', 'cancel-select', { kind: 'text-button' }) : ''}
      </div>`;
  }

  function introIndex() {
    return Math.min(pet.introLine ?? 0, story.voice[pet.species].intro.length - 1);
  }

  function introView() {
    const total = story.voice[pet.species].intro.length;
    const i = introIndex();
    const shortAdventure = canStartTulaAdventure();
    return `${header(pet.name, 'Дома', { glyph: 'home' })}
      <div class="scene-bottom">${i === 0 && pet.species === 'cat' ? aiVideo() : ''}${subtitle()}${dots(total, i)}
        ${shortAdventure ? action('Отправиться в Тулу', 'start-tula-adventure', { glyph: 'train' }) : ''}
        ${action(shortAdventure ? 'Открыть карту поездок' : 'Куда поедем?', 'intro-skip',
          { kind: shortAdventure ? 'text-button' : 'primary', glyph: 'map', attrs: 'aria-haspopup="dialog"' })}
      </div>`;
  }

  const tulaMuseum = H.findActivity(story, 'tula-samovar');
  const tulaSearch = {
    2: {
      prompt: 'Найди самовар выше Пряника.',
      feedback: 'Нажми на кружок на фотографии.',
      hint: 'Ищи справа. У большого самовара есть крышка и краник.',
      spots: [['window', 'Окно', 18, 30], ['shelf', 'Самовары на полке', 59, 35], ['large', 'Большой самовар', 87, 37]],
      answer: 'large',
    },
    3: {
      prompt: 'Найди краник, из которого льётся вода.',
      feedback: 'Большой самовар найден!',
      hint: 'Краник выступает вперёд и загибается вниз.',
      spots: [['lid', 'Крышка', 91, 26], ['tap', 'Изогнутый краник', 72, 48], ['base', 'Подставка', 88, 66]],
      answer: 'tap',
    },
    4: {
      prompt: 'Найди самый маленький самовар на верхней полке.',
      feedback: 'Краник найден!',
      hint: 'Посмотри на левый край верхней полки, рядом с окном.',
      spots: [['tiny', 'Маленький самовар слева наверху', 56, 22], ['tall', 'Высокий самовар справа наверху', 80, 19],
        ['lower', 'Самовар на нижней полке', 59, 42]],
      answer: 'tiny',
    },
  };

  function canStartTulaAdventure() {
    return pet?.species === 'cat' && pet.location === home.id && !pet.firstTripDone && !pet.trip && !pet.scene && !pet.tulaAdventure;
  }

  function tulaAdventureView() {
    const step = pet.tulaAdventure;
    const head = header(pet.name, step === 1 ? 'Первая остановка · Тула' : 'В музее самоваров', { glyph: 'pin' });
    if (step === 1) {
      return `${head}<div class="scene-bottom">
        <p class="subtitle">В музее самоваров тебя ждёт первый сувенир. Сможешь его отыскать?</p>
        ${action('Зайти в музей', 'enter-tula-museum', { glyph: 'next' })}
      </div>`;
    }
    if (step === 5) {
      return `${head}<div class="scene-bottom">
        <div class="souvenir-reveal">${treatIcon('samovar-milk')}<div><small>Первый сувенир · уже в дневнике</small>
          <strong>${toHtml(tulaMuseum.souvenir.name)}</strong></div></div>
          ${action('Послушать рассказ Пряника', 'listen-tula-story', { glyph: 'next' })}
          ${action('Открыть дневник', 'finish-tula-adventure', { kind: 'text-button', glyph: 'book' })}
        ${action('Продолжить по Туле', 'continue-tula', { kind: 'text-button', glyph: 'pin' })}
      </div>`;
    }
    const task = tulaSearch[step];
    return `${head}
      <section class="tula-search" aria-labelledby="tula-task">
        <h2 id="tula-task">${toHtml(task.prompt)}</h2>
        <div class="tula-search-photo">
          <img src="img/scenes/tula-samovar-cat-winter-portrait.webp" alt="Пряник у окна, полок и большого самовара" width="540" height="956" draggable="false">
          ${task.spots.map(([id, label, left, top]) => `
            <button class="tula-spot" type="button" data-action="tula-search-spot" data-id="${id}"
              style="--spot-x:${left}%;--spot-y:${top}%" aria-label="${toHtml(label)}"><span aria-hidden="true"></span></button>`).join('')}
        </div>
        <p class="tula-hint" id="tula-hint" role="status">${toHtml(task.feedback)}</p>
        <div class="tula-caption">${subtitle()}</div>
      </section>`;
  }

  function startTulaAdventure() {
    if (!canStartTulaAdventure()) return;
    closeSheet(false);
    save({ ...H.seeIntro(pet), tulaAdventure: 1 });
    globalThis.HVMetrika?.goal('tula_adventure_start');
    transition();
  }

  function findTulaSpot(id, target) {
    if (mode !== 'tula-adventure') return;
    const step = pet.tulaAdventure;
    const task = tulaSearch[step];
    if (!task) return;
    if (id !== task.answer) {
      target.classList.add('is-checked');
      $('#tula-hint').textContent = task.hint;
      return;
    }
    if (step < 4) {
      save({ ...pet, tulaAdventure: step + 1 });
      transition();
      return;
    }
    const now = Date.now();
    const tula = 'tula';
    const next = { ...H.tick(pet, now), location: tula, firstTripDone: true,
      visited: pet.visited.includes(tula) ? pet.visited : pet.visited.concat(tula),
      arrival: { cityId: tula, stage: 'choose', at: now } };
    save({ ...H.closeScene(H.doActivity(next, tulaMuseum.id, story, now).pet), tulaAdventure: 5 });
    metrics.record('first-souvenir', tula, now);
    globalThis.HVMetrika?.goal('first_souvenir');
    transition();
    media.react(art, 'joy');
  }

  function finishTulaAdventure(nextView) {
    if (mode !== 'tula-adventure' || pet.tulaAdventure !== 5) return;
    const arrival = { cityId: 'tula', stage: 'choose', at: Date.now(), source: 'explore' };
    save({ ...pet, arrival: nextView === 'explore' ? arrival : null, tulaAdventure: 'complete' });
    if (nextView === 'story') {
      replayStory(tulaMuseum.id);
      return;
    }
    transition({ speak: false });
    if (nextView === 'diary') openSheet('diary');
  }

  function freeActionId(now) {
    if (mode === 'sleep') return pet.napUntil > now ? 'wake' : 'map';
    const needs = H.needs(pet);
    if (needs[0] === 'hungry') return 'feed';
    if (needs[0] === 'sleepy') return 'rest';
    if (pet.location === home.id) return 'map';
    const seenAll = (story.activities[pet.location] ?? []).every((item) => pet.seen.includes(item.id));
    if (!seenAll) return 'activities';
    const quizDone = (pet.badges ?? []).some((badge) => badge.cityId === pet.location);
    return story.quizzes?.[pet.location]?.length && !quizDone ? 'quiz' : 'map';
  }

  function freeAction(now) {
    const id = freeActionId(now);
    const [label, glyph] = {
      wake: ['Разбудить', 'moon'], feed: ['Покормить', 'bowl'],
      rest: ['Уложить спать', 'moon'], map: ['Куда поедем?', 'map'],
      activities: ['Чем займёмся?', 'pin'], quiz: ['Сыграть в викторину', 'check'],
    }[id];
    return action(label, id, { glyph, attrs: id === 'map' || id === 'feed' ? 'aria-haspopup="dialog"' : '' });
  }

  function freeView(now) {
    const gift = homecoming?.length ? `<div class="souvenir-reveal homecoming">${icon('stamp')}<div><small>Привёз домой</small><strong>${toHtml(homecoming.join(' и '))}</strong></div></div>` : '';
    return `${header(pet.name, locationLabel(pet.location), { status: true, menu: true })}
      <div class="scene-bottom">${pet.location !== home.id || mode === 'sleep' ? (media.isLive() ? aiVideo() : illustration()) : ''}
        ${gift}${subtitle()}<div id="main-action">${freeAction(now)}</div>${dock()}
      </div>`;
  }

  function tripView() {
    const trip = pet.trip;
    const times = H.stopTimes(trip, cities);
    const stops = times.map(({ id }) => id);
    const positions = times.map(({ share }) => share);
    const description = stops.map(cityName).join(' → ');
    // Фильм закончился — кот остаётся живым в вагоне, фильм можно повторить по кнопке.
    const replay = filmDone ? action('Показать фильм ещё раз', 'replay-trip', { kind: 'text-button replay-trip' }) : '';
    return `${header(pet.name, 'В дороге', { status: true, menu: true, glyph: 'train' })}
      <div class="scene-bottom${filmDone ? ' journey-bottom' : ''}">${aiVideo()}${subtitle()}
        <button class="route-thread" data-action="route" type="button" aria-haspopup="dialog"
          aria-label="Карта маршрута. ${toHtml(description)}. Позвоню около ${clock(trip.arriveAt)}">
          <span class="route-thread-head">${icon('train')} <strong>Позвоню около ${clock(trip.arriveAt)}</strong>${icon('right')}</span>
          <span class="thread-track" aria-hidden="true"><span class="thread-progress"></span>
            ${stops.map((id, i) => `<i data-stop="${positions[i]}" style="--stop:${positions[i] * 100}%" title="${toHtml(cityName(id))}"></i>`).join('')}</span>
          <span class="thread-names"><span>${toHtml(cityName(trip.from))}</span><span>${toHtml(cityName(trip.to))}</span></span>
        </button>
        ${checkMode ? action('Ускорить поездку', 'accelerate', { kind: 'text-button' }) : ''}
        ${replay}
        ${dock(true)}
      </div>`;
  }

  function placeBanner(id, detail) {
    return `<div class="place-banner">${icon('pin')}<span>${toHtml(cityName(id))}${detail ? `<small>${toHtml(detail)}</small>` : ''}</span></div>`;
  }

  function callView() {
    const id = pet.arrival.cityId;
    return `<header class="scene-head call-head"><p class="call-live"><i></i>Видеозвонок</p></header>
      <div class="scene-bottom call-bottom">${placeBanner(id, cityPlaces[id])}${aiVideo()}
        <h1 id="scene-title">${toHtml(pet.name)} · ${toHtml(cityName(id))}</h1>
        ${action('Ответить', 'answer', { kind: 'primary answer', glyph: 'phone' })}
      </div>`;
  }

  function choicesView() {
    const id = pet.arrival.cityId;
    const activities = H.activitiesFor(story, pet);
    return `${header(pet.name, locationLabel(id), { status: true, menu: true })}
      <div class="scene-bottom choices-bottom">${media.isLive() ? aiVideo() : illustration()}${subtitle()}
        <div class="activity-list">${activities.map((activity) => `
          <button class="activity" data-action="activity" data-id="${activity.id}" type="button">
            <span class="tile-icon">${icon(activity.done ? 'check' : 'pin')}</span>
            <span><strong>${toHtml(activity.title)}</strong>${activity.done ? '<small>Уже были</small>' : ''}</span>
            ${icon('right')}
          </button>`).join('')}</div>
        ${activities.length ? '' : action('Куда поедем?', 'map', { glyph: 'map', attrs: 'aria-haspopup="dialog"' })}
      </div>`;
  }

  function sceneInfo() {
    const active = replay ?? pet.scene;
    const activity = H.findActivity(story, active.activityId);
    const lines = H.sceneLines(activity, pet.species);
    return { active, activity, lines, index: Math.min(active.line ?? 0, lines.length) };
  }

  function storyView() {
    const { active, activity, lines, index } = sceneInfo();
    const souvenir = index === lines.length;
    return `${header(pet.name, activity.title, { glyph: 'stamp' })}
      <div class="scene-bottom story-bottom">
        ${placeBanner(active.cityId, places[activity.id])}${sceneClips[activity.id]?.[pet.species] || media.isLive() ? aiVideo() : illustration()}
        ${souvenir ? `<div class="souvenir-reveal">${icon('stamp')}<div><small>Сувенир</small>
          <strong>${toHtml(activity.souvenir.name)}</strong></div></div>` : subtitle()}
        ${dots(lines.length, index)}
        ${souvenir ? action(replay ? 'Вернуться в дневник' : 'Положить в дневник', 'finish-story', { glyph: 'book' })
          : action('Пропустить рассказ', 'skip-story', { kind: 'text-button' })}
      </div>`;
  }

  function guestView() {
    return `${header(guest?.name ?? 'Хвостик', 'В гости', { glyph: 'paw' })}
      <div class="scene-bottom">${guest ? `${placeBanner(guest.cityId, cityPlaces[guest.cityId])}${illustration()}
        <p class="subtitle">${toHtml(city(guest.cityId).tagline)}</p>` : '<p class="subtitle">Эта гостевая ссылка недействительна.</p>'}
        <a class="primary" href="index.html">К своему попутчику ${icon('next')}</a>
      </div>`;
  }

  function paintNote() {
    const note = pet?.roadPostcard;
    // Весточка — только пока питомец в дороге; по приезде она уже прочитана голосом и не закрывает экран.
    noteCard.hidden = !note || mode !== 'trip';
    if (noteCard.hidden) return;
    if (noteCard.dataset.stamp === String(note.at)) return;
    noteCard.dataset.stamp = note.at;
    noteCard.innerHTML = `<div class="note-top">${icon('mail')}<h2>Весточка от попутчика</h2>
      <button class="round note-close" type="button" aria-label="Закрыть весточку" data-action="close-note">×</button></div>
      <p>${toHtml(story.roadNotes[note.to]?.[note.species])}</p><small>${toHtml(pet.name)} · ${toHtml(cityName(note.to))} · ${clock(note.at)}</small>`;
    $('#announcer').textContent = noteCard.textContent;
  }

  function paint({ focus = false } = {}) {
    const now = Date.now();
    mode = currentMode(now);
    if (mode !== 'trip') filmDone = false;
    const animal = mode === 'select' ? selected : guestMode ? guest?.species ?? 'cat' : pet.species;
    const id = mode === 'tula-adventure' ? 'tula' : guestMode ? guest?.cityId : replay?.cityId ?? pet?.location;
    const activityId = mode === 'tula-adventure' && pet.tulaAdventure > 1 ? tulaMuseum.id
      : mode === 'scene' || mode === 'replay' ? (replay ?? pet.scene)?.activityId : null;
    const clip = mode === 'intro' && introIndex() === 0 && animal === 'cat'
      ? introClip
      : mode === 'trip' && !filmDone
        ? (animal === 'cat' && pet.trip.from === home.id && !pet.trip.departureSeen && !reducedMotion.matches ? departureClip : trainClips[animal])
        : null;
    media.mount(art, frameFor(mode, animal, id, activityId), {
      video: mode !== 'guest' && id === home.id && mode !== 'select',
      live: liveFor(mode, animal, id, activityId),
      clip,
      animal,
    });
    art.dataset.fur = mode === 'select' || guestMode ? '' : pet.color;
    screen.dataset.mode = mode;
    screen.dataset.child = String(child);
    const strokeable = ['free', 'trip', 'sleep', 'choose'].includes(mode);
    const playable = mode === 'scene' || mode === 'replay';
    const more = playable && sceneInfo().index < sceneInfo().lines.length;
    touch.hidden = !strokeable && !more;
    touch.dataset.gesture = strokeable ? 'stroke' : more ? 'next' : '';
    touch.setAttribute('aria-label', strokeable ? 'Погладить питомца' : more ? 'Следующая реплика' : '');
    controls.innerHTML = ({
      select: selection, intro: introView, free: freeView, sleep: freeView, trip: tripView,
      call: callView, choose: choicesView, scene: storyView, replay: storyView, guest: guestView,
      'tula-adventure': tulaAdventureView,
    })[mode](now);
    paintRings();
    paintNote();
    paintTravel(now);
    // В живом вагоне поезд продолжает звучать; в остальных состояниях тишина фона.
    if (mode === 'trip' && filmDone && pet?.species === 'cat') ambience.start();
    else ambience.stop();
    if (focus && !dialog.open) {
      const title = $('#tula-task') ?? $('#scene-title');
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }

  function startSceneSpeech(now = Date.now()) {
    if (mode === 'intro') {
      const index = introIndex();
      const last = index === story.voice[pet.species].intro.length - 1;
      say(phrase('intro', { name: pet.name }, index), last || index === 0 ? null : introNext);
      if (index === 0) autoTimer = setTimeout(introNext, sceneClipDelays['intro:0']);
    } else if (mode === 'tula-adventure') {
      const step = pet.tulaAdventure;
      if (step >= 2 && step <= 4) say(H.sceneLines(tulaMuseum, pet.species)[step - 2]);
      if (step === 5) say(phrase('after'));
    } else if (mode === 'choose' && pet.arrival.source === 'explore') say(phrase('explore'));
    else if (mode === 'choose') {
      const cityId = pet.arrival.cityId;
      say(story.voice[pet.species].callByCity?.[cityId] ?? phrase('call', { in: cases(cityId).in }));
    }
    else if (mode === 'scene' || mode === 'replay') {
      const { activity, lines, index } = sceneInfo();
      const key = `${activity.id}:${index}`;
      const delay = sceneClipDelays[key];
      if (sceneClips[key]?.[pet.species]) playScene(key);
      say(lines[index] ?? '', index < lines.length && !delay ? nextStory : null);
      if (index < lines.length && delay) autoTimer = setTimeout(nextStory, delay);
    }
    else if (mode === 'trip') say(phrase('road', { to: cases(pet.trip.to).to, time: clock(pet.trip.arriveAt) }));
    else if (mode === 'free' || mode === 'sleep') say(feeling(now));
  }

  function transition({ focus = true, speak = true } = {}) {
    clearTimeout(helloTimer);
    clearTimeout(autoTimer);
    line = '';
    voice.stop();
    ambience.duck(false);
    media.stopTalking();
    paint({ focus });
    if (speak) startSceneSpeech();
  }

  function paintTravel(now) {
    if (!pet?.trip) return;
    // Одни часы: где поезд — по таблице участков и пересадок, тем же расписанием, что и прибытие.
    const position = H.trainPosition(pet, cities, now);
    const progress = position.share;
    const thread = $('.route-thread');
    if (thread) {
      thread.style.setProperty('--progress', `${progress * 100}%`);
      for (const stop of thread.querySelectorAll('[data-stop]')) {
        stop.toggleAttribute('data-passed', progress >= Number(stop.dataset.stop));
      }
    }
    if (sheet === 'route') {
      const transferUntil = position.transfer ? H.stopTimes(pet.trip, cities).find(({ id }) => id === position.transfer)?.leaveAt : null;
      routes.update(content, progress, { left: pet.trip.arriveAt - now, transfer: position.transfer, transferUntil });
    }
  }

  function captureRoadNote(now) {
    if (!H.roadNoteDue(pet, now)) return;
    if (now >= pet.trip.arriveAt) return; // весточка — только в пути, не в момент прибытия
    const trip = pet.trip;
    const noteText = story.roadNotes[trip.to]?.[pet.species];
    const postcard = noteText
      ? { to: trip.to, species: pet.species, at: now }
      : pet.roadPostcard;
    save({ ...H.markRoadNote(pet), roadPostcard: postcard });
    paintNote();
    if (noteText) say(noteText);
  }

  function travelPulse(now = Date.now(), initial = false) {
    clearTimeout(rideTimer);
    if (!pet?.trip || guestMode) return false;
    captureRoadNote(now);
    if (now >= pet.trip.arriveAt) {
      const from = pet.trip.from;
      save(H.arrive(H.tick(pet, now), now).pet);
      globalThis.HVMetrika?.goal('arrive');
      if (pet.location === home.id) {
        homecoming = pet.souvenirs.filter((item) => item.cityId === from).map((item) => item.name);
      }
      if (sheet && !initial) closeSheet(false);
      if (!initial) transition({ focus: !editing });
      if (H.stateOf(pet) === 'call') ringPhone();
      if (!initial && homecoming?.length) say(phrase('after', {}, 1));
      if (!initial) maybeFinale();
      return true;
    }
    paintTravel(now);
    rideTimer = setTimeout(travelPulse, Math.max(16, Math.min(1000, pet.trip.arriveAt - now)));
    return false;
  }

  function changeState(now) {
    if (mode !== currentMode(now)) {
      transition({ focus: false });
      return true;
    }
    return false;
  }

  function refresh(now, absence = 0) {
    if (!pet || guestMode) return;
    save(H.tick(pet, now));
    const arrived = travelPulse(now);
    if (arrived) return;
    const changed = changeState(now);
    paintRings();
    const main = $('#main-action');
    if (main && main.firstElementChild.dataset.action !== freeActionId(now)) main.innerHTML = freeAction(now);
    if (sheet === 'map' && H.canTravel(pet, selectedCity, cities, now, quickTrip(selectedCity)).reason !== sheetTravelReason) drawSheet();
    if (absence > 30 * 60000) greet();
    else if (!changed && (mode === 'free' || mode === 'sleep') && lastFeeling !== H.feeling(pet, now)) say(feeling(now));
  }

  function vibrate(pattern) {
    if (!navigator.userActivation?.hasBeenActive || document.hidden) return;
    navigator.vibrate?.(pattern);
  }

  function ringPhone() {
    if (!editing && !replay) vibrate([95, 90, 95]);
  }

  function mapDuration(toId) {
    const minutes = H.tripMinutesFor(pet.location, toId, cities);
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return `около ${hours ? `${hours} ч` : ''}${hours && remaining ? ' ' : ''}${remaining ? `${remaining} мин` : ''}`;
  }

  function cityChip(place) {
    const current = pet.location === place.id;
    const visited = pet.visited.includes(place.id);
    const open = H.isOpen(cities, place.id);
    return `<button type="button" class="city-chip" data-action="city" data-id="${place.id}"
      aria-pressed="${selectedCity === place.id}" ${open ? '' : 'data-closed'}>
      ${toHtml(place.name)}${current ? '<small>Я здесь</small>' : visited ? icon('check') : open ? '' : paidCity(place.id) ? `<small>${PAID.price}</small>` : '<small>Скоро</small>'}
    </button>`;
  }

  function mapSheet() {
    const place = city(selectedCity);
    const future = cities.filter(({ id }) => !H.isOpen(cities, id));
    const check = H.canTravel(pet, place.id, cities, Date.now(), quickTrip(place.id));
    sheetTravelReason = check.reason;
    const km = H.routeKm(pet.location, place.id, cities);
    const reason = { hungry: 'need-food', tired: 'tired', nap: 'nap' }[check.reason];
    let extra = '';
    if (check.ok) {
      const label = place.id === home.id ? 'Вернуться домой' : `Отправить в ${cases(place.id).to}`;
      extra = action(label, 'depart', { glyph: 'next' });
    } else if (reason) {
      extra = `<p class="map-response">${toHtml(phrase(reason, {}, 0))}</p>`;
      if (check.reason === 'hungry') extra += action('Покормить', 'feed', { glyph: 'bowl' });
      if (check.reason === 'tired') extra += action('Уложить спать', 'rest', { glyph: 'moon' });
      if (check.reason === 'nap') extra += action('Разбудить', 'wake', { glyph: 'moon' });
    } else if (check.reason === 'here') extra = '<p class="map-response">Я здесь</p>';
    else if (check.reason === 'closed') extra = paidCity(place.id)
      ? `<p class="map-response">${PAID.price} один раз — навсегда, без подписки.</p>${action(`Открыть за ${PAID.price}`, 'pack', { glyph: 'next', attrs: `data-id="${place.id}"` })}`
      : '<p class="map-response">Под замком · скоро поедем</p>';
    return `<h2 id="sheet-title" tabindex="-1">Куда поедем?</h2>
      <div class="map-layout">
        ${routes.destinations(openCities, pet, place.id)}
        <div class="city-list" aria-label="Города маршрута">${openCities.map(cityChip).join('')}</div>
      </div>
      <article class="city-card">
        <div><h3>${toHtml(place.name)}</h3><p>${toHtml(place.tagline)}</p></div>
        ${H.isOpen(cities, place.id) && pet.location !== place.id ? `<p class="city-time">≈ ${km} км поездом <span></span> ${quickTrip(place.id) ? 'первая поездка без ожидания' : mapDuration(place.id)}</p>` : ''}
        ${extra}
      </article>
      <details class="future-cities" ${check.reason === 'closed' || pet.firstTripDone && closedPaid().length ? 'open' : ''}><summary>${closedPaid().length ? `${toHtml(closedPaid().map(cityName).join(' и '))}, ещё города` : 'Ещё города'}</summary>
        ${routes.overview(future, selectedCity)}
        <div class="city-list">${future.map(cityChip).join('')}</div>
      </details>`;
  }

  function feedSheet() {
    const id = pet.trip ? home.id : pet.location;
    const local = story.treats[id] ? id : home.id;
    return `<h2 id="sheet-title" tabindex="-1">${pet.trip ? 'Угощения из рюкзака' : 'Чем угостим?'}</h2>
      <div class="treat-list">${H.treatsFor(story, pet).map((item) => `
        <button type="button" class="treat" data-action="eat" data-id="${item.id}">
          <span class="food-art">${treatIcon(item.id)}</span><strong>${toHtml(item.name)}</strong>
          ${item.id !== 'bowl' ? `<small>${toHtml(cityName(local))}</small>` : ''}
        </button>`).join('')}</div>`;
  }

  function diarySheet() {
    const passport = H.passport(pet, cities);
    const pending = pet.scene && H.findActivity(story, pet.scene.activityId)?.souvenir.id;
    const souvenirs = pet.souvenirs.filter(({ id }) => id !== pending);
    const badges = pet.badges ?? [];
    // Одна запись на город: сувенир и результат викторины рядом, а не разрозненные отметки.
    const towns = [...new Set(souvenirs.map((item) => item.cityId))];
    const badgeFor = (id) => badges.find((badge) => badge.cityId === id);
    return `<h2 id="sheet-title" tabindex="-1">Дневник</h2>
      ${souvenirs.length ? `<div class="souvenir-list">${towns.map((town) => `
        <section class="passport diary-city"><h3>${toHtml(cityName(town))}</h3>
          ${souvenirs.filter((item) => item.cityId === town).map((item) => {
            const body = `<span class="stamp-icon">${icon('stamp')}</span><span><strong>${toHtml(item.name)}</strong>
              <small>${toHtml(cityName(item.cityId))} · ${date(item.at)}</small></span>`;
            return H.findActivity(story, item.id)
              ? `<button type="button" class="postcard" data-action="replay" data-id="${toHtml(item.id)}">${body}${icon('right')}</button>`
              : `<div class="postcard">${body}</div>`;
          }).join('')}
          ${badgeFor(town) ? `<div class="passport-route"><span>Знаток города — ${toHtml(cityName(town))}</span><small>${date(badgeFor(town).at)}</small></div>` : ''}
        </section>`).join('')}</div>` : '<p class="empty-diary">Первый сувенир появится после рассказа в городе.</p>'}
      <section class="passport"><h3>Паспорт маршрутов</h3>
        <p>${passport.visitedCount} из ${passport.total} ${passport.total === 1 ? 'города' : 'городов'} · Сувениры — ${passport.souvenirCount}</p>
        ${passport.routes.map((route) => `<div class="passport-route"><span>${toHtml(route.name)}</span>
          <small>${route.done} / ${route.total}</small><progress aria-label="${toHtml(route.name)}" value="${route.done}" max="${route.total}"></progress>
        </div>`).join('')}
      </section>`;
  }

  const APP_VERSION = '1.5';

  function menuSheet() {
    return `<h2 id="sheet-title" tabindex="-1">Меню</h2>
      <div class="settings">
        ${action('Выбор питомца', 'select', { kind: 'setting', glyph: 'paw' })}
        ${canStartTulaAdventure() ? action('Первое приключение в Туле', 'start-tula-adventure', { kind: 'setting', glyph: 'stamp' }) : ''}
        <label class="setting">${icon('heart')}<span>Детский режим</span><input type="checkbox" id="child-mode" ${child ? 'checked' : ''}></label>
        <label class="setting">${icon('book')}<span>Субтитры</span><input type="checkbox" id="subs-mode" ${subs ? 'checked' : ''}></label>
        <label class="setting">${icon('phone')}<span>Голос питомца</span><input type="checkbox" id="voice-mode" ${voice.enabled ? 'checked' : ''} ${voice.supported ? '' : 'disabled'}></label>
        ${closedPaid().length ? action(`Города по ${PAID.price}`, 'pack', { kind: 'setting', glyph: 'stamp' }) : ''}
        ${checkMode ? action('Счёт для теста', 'metrics', { kind: 'setting', glyph: 'check' }) : ''}
        ${action('В гости', 'share', { kind: 'setting', glyph: 'mail' })}
        ${action('Сбросить путешествие', 'reset', { kind: 'setting danger' })}
      </div>
      <p class="app-version">Хвостик · версия ${APP_VERSION}</p>`;
  }

  function quizSheet() {
    const id = pet.location;
    const questions = story.quizzes?.[id] ?? [];
    const current = quiz.state(pet, id);
    if (!questions.length) return '<h2 id="sheet-title" tabindex="-1">Викторина</h2><p>Вопросы для этого города готовятся.</p>';
    if (current.done) {
      return `<h2 id="sheet-title" tabindex="-1">Викторина пройдена!</h2>
        <div class="souvenir-reveal quiz-complete">${icon('stamp')}<div><small>Награда</small>
          <strong>Знаток города — ${toHtml(cityName(id))}</strong><small>${current.correct} из ${questions.length} правильных ответов</small></div></div>
        <p>Значок уже лежит в дневнике.</p>${action('Открыть дневник', 'diary', { glyph: 'book' })}`;
    }
    const question = questions[current.index];
    return `<h2 id="sheet-title" tabindex="-1">Викторина · ${toHtml(cityName(id))}</h2>
      <p class="quiz-progress">Вопрос ${current.index + 1} из ${questions.length}. Ошибаться можно — ${toHtml(pet.name)} подскажет.</p>
      <p class="quiz-question">${toHtml(question.question)}</p>
      <div class="activity-list">${question.options.map((option, index) => `
        <button class="activity" data-action="quiz-answer" data-id="${index}" type="button">
          <span class="tile-icon">${icon('paw')}</span><span><strong>${toHtml(option)}</strong></span>${icon('right')}
        </button>`).join('')}</div>
      ${quizFeedback ? `<p class="quiz-feedback" role="status">${toHtml(quizFeedback)}</p>` : ''}`;
  }

  function metricsSheet() {
    const counts = metrics.summary();
    const rows = [['Дошёл до конца города', 'city-complete'], ['Прошёл викторину', 'quiz-complete'], ['Вернулся на следующий день', 'return-next-day']];
    return `<h2 id="sheet-title" tabindex="-1">Счёт для теста</h2>
      <p class="map-response">Только на этом устройстве. Без имени ребёнка и без отправки данных.</p>
      <section class="passport">${rows.map(([label, key]) => `<div class="passport-route"><span>${label}</span><small>${counts[key]}</small></div>`).join('')}</section>`;
  }

  function packRoad(toId) {
    return `около ${Math.round(H.tripMinutesFor('tula', toId, cities) / 60)} ч`;
  }

  function packSheet() {
    const left = closedPaid();
    if (payNote) return `<h2 id="sheet-title" tabindex="-1">${payNote.startsWith('Готово') ? 'Спасибо!' : 'Оплата'}</h2><p>${toHtml(payNote)}</p>
      ${payNote.startsWith('Готово') ? '' : action('Проверить ещё раз', 'pack-check', { glyph: 'check' })}`;
    if (!left.length) return '<h2 id="sheet-title" tabindex="-1">Города открыты</h2><p>Сергиев Посад и Ярославль уже ждут на карте.</p>';
    if (!left.includes(payCity)) [payCity] = left;
    const { trip, road } = PAID.cities[payCity];
    return `<h2 id="sheet-title" tabindex="-1">${toHtml(cityName(payCity))}</h2>
      ${left.length > 1 ? `<div class="city-list pack-cities" role="group" aria-label="Какой город открыть">${left.map((id) => `<button type="button" class="city-chip" data-action="pack-city" data-id="${id}" aria-pressed="${id === payCity}">${toHtml(cityName(id))}</button>`).join('')}</div>` : ''}
      <p>${toHtml(pet?.name ?? 'Питомец')} поедет ${trip}. Рассказы, сувениры и викторина.</p>
      <p class="map-response">${PAID.price} один раз за этот город — навсегда, без подписки. Он откроется на карте сразу после оплаты.</p>
      <p class="map-response">${pet?.trip ? 'Первая поездка — без ожидания, как только закончится нынешняя.' : 'Первая поездка начнётся сразу, без ожидания.'} Потом поезд идёт по реальному времени: из Тулы ${road} ${packRoad(payCity)}.</p>
      <label class="pack-label" for="pack-email">Почта для чека</label>
      <input id="pack-email" class="pack-input" type="email" autocomplete="email" inputmode="email" placeholder="mama@mail.ru" maxlength="120">
      ${action(`Оплатить ${PAID.price}`, 'pack-pay', { glyph: 'next' })}
      <p id="pack-result" role="status"></p>
      <p class="pack-small">Банковской картой, через SberPay или ЮMoney на странице ЮKassa. <a href="oferta.html" target="_blank" rel="noopener">Условия покупки</a></p>
      <details class="pack-restore"><summary>Уже оплатили на другом телефоне?</summary>
        <label class="pack-label" for="pack-code">Код из чека</label>
        <input id="pack-code" class="pack-input" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXX-XXXX-XXXX" maxlength="20">
        ${action('Открыть по коду', 'pack-code', { kind: 'text-button', glyph: 'check' })}
      </details>`;
  }

  function unlockCities(ids) {
    const next = [...new Set([...ownedCities, ...ids])];
    try { localStorage.setItem(ownedKey, JSON.stringify(next)); } catch { return false; }
    ownedCities = next;
    writeOrders(readOrders().filter(({ city: id }) => !next.includes(id)));
    globalThis.HVMetrika?.goal('pack_unlock');
    return true;
  }

  const readOrders = () => readList(ordersKey).filter((item) => item && paidCity(item.city) && typeof item.order === 'string');

  function writeOrders(list) {
    try { localStorage.setItem(ordersKey, JSON.stringify(list.slice(-6))); return true; } catch { return false; }
  }

  function orderId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return [...bytes].map((b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0')).join('');
  }

  async function payApi(path, body) {
    const response = await fetch(PAID.api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || 'Не получилось связаться с оплатой. Попробуйте ещё раз.'), { status: response.status });
    return data;
  }

  // Что стало с начатой оплатой. Отменённые и неизвестные серверу заказы забываем.
  async function askOrder(item) {
    let status;
    try { ({ status } = await payApi('/city/check', { order: item.order })); } catch (error) {
      if (error.status !== 404) throw error;
      status = 'canceled';
    }
    if (status === 'canceled' || status === 'refunded') writeOrders(readOrders().filter(({ order }) => order !== item.order));
    return status;
  }

  function cityPaid(id) {
    if (!unlockCities([id])) return false;
    globalThis.HVMetrika?.goal('pack_payment_confirmed');
    payNote = `Готово! Открыт город ${cityName(id)}. Он уже на карте.`;
    openSheet('pack');
    setTimeout(() => location.reload(), 1500);
    return true;
  }

  // Вернулись из ЮKassa (или открыли приложение позже): спросить сервер, прошла ли оплата.
  async function checkPayment(tries = 1) {
    const back = location.hash === '#paid';
    if (back) history.replaceState(null, '', location.pathname + location.search);
    const [last] = readOrders().slice(-1);
    if (!last) return;
    for (let i = 0; i < tries; i += 1) {
      for (const item of readOrders().reverse()) {
        try {
          const status = await askOrder(item);
          if (status === 'succeeded') { cityPaid(item.city); return; }
          if (status === 'canceled' && item.order === last.order && (back || tries > 1)) {
            payNote = '';
            payCity = item.city;
            openSheet('pack');
            $('#pack-result').textContent = 'Оплата не прошла, деньги не списаны. Можно попробовать ещё раз.';
            return;
          }
        } catch { /* сеть: попробуем ещё */ }
      }
      if (!readOrders().length) return;
      if (i < tries - 1) await new Promise((done) => setTimeout(done, 3000));
    }
    if (back || tries > 1) {
      payNote = 'Ждём подтверждения оплаты от банка. Обычно это минута — нажмите «Проверить ещё раз».';
      openSheet('pack');
    }
  }

  async function packCodeOk(raw) {
    const code = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 8 || !crypto?.subtle) return false;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`hvostik:${code}`));
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    return (window.HV_PACK_HASHES ?? []).includes(hex);
  }

  // Маршрут запуска пройден: города посещены, занятия и викторины сделаны, питомец дома.
  function routeComplete() {
    if (!pet || pet.trip || pet.location !== home.id) return false;
    const towns = openCities.filter(({ id }) => id !== home.id);
    return towns.length > 0 && towns.every(({ id }) => pet.visited.includes(id)
      && (story.activities[id] ?? []).every((item) => pet.seen.includes(item.id))
      && quiz.completed(pet, id, story));
  }

  function finaleSheet() {
    const towns = openCities.filter(({ id }) => id !== home.id);
    const soon = cities.filter(({ id }) => !H.isOpen(cities, id) && !paidCity(id)).map(({ name }) => name);
    const paid = cities.filter(({ id }) => !H.isOpen(cities, id) && paidCity(id)).map(({ name }) => name);
    const done = pet.souvenirs.filter(({ cityId }) => towns.some(({ id }) => id === cityId)).map(({ name }) => (name.includes('«') ? name : `«${name}»`));   // без «кавычек в кавычках»
    return `<h2 id="sheet-title" tabindex="-1">Маршрут пройден!</h2>
      <p class="finale-route">${towns.map(({ name }) => `Москва — ${toHtml(name)}`).join(', ')}</p>
      <p>Сувениры ${toHtml(done.join(' и '))} лежат в дневнике — рассказы можно пересмотреть.</p>
      ${soon.length ? `<p>Скоро поедем: ${toHtml(soon.join(', '))}.</p>` : ''}
      ${paid.length ? `<p>Дальше — ${toHtml(paid.join(' и '))}, ${paid.length > 1 ? `по ${PAID.price} за город` : PAID.price}.</p>${action(paid.length > 1 ? 'Выбрать город' : `Открыть за ${PAID.price}`, 'pack', { glyph: 'next' })}` : ''}
      <p>А пока ${toHtml(pet.name)} дома: корми, гладь и заглядывай вечером.</p>
      ${action('Открыть дневник', 'diary', { glyph: 'book' })}
      ${action('Остаться с питомцем', 'close-sheet', { kind: 'text-button' })}`;
  }

  const tulaLeft = () => (story.activities.tula ?? []).some((item) => !pet.seen.includes(item.id));
  function offerNext() {
    if (pet.nextSeen || pet.trip || pet.location !== 'tula' || !closedPaid().length) return false;
    save({ ...pet, nextSeen: true });
    openSheet('next');
    return true;
  }

  // Сразу после первого рассказа: ребёнку — куда дальше, взрослому — вход к платным городам. Один раз.
  function nextSheet() {
    return `<h2 id="sheet-title" tabindex="-1">Куда дальше?</h2>
      ${tulaLeft() ? `<p>Сувенир уже в дневнике. ${toHtml(pet.name)} ещё не всё посмотрел в Туле.</p>` : '<p>Сувениры из Тулы уже в дневнике.</p>'}
      ${action(tulaLeft() ? 'Гулять по Туле' : 'Остаться в Туле', 'close-sheet', { glyph: 'pin' })}
      <p>А потом можно к матрёшкам в Сергиев Посад и к медведю с герба Ярославля.</p>
      ${action('Другие города · для взрослых', 'pack', { kind: 'setting', glyph: 'map' })}
      ${action('Открыть дневник', 'diary', { kind: 'setting', glyph: 'book' })}`;
  }

  function maybeFinale() {
    if (!routeComplete() || pet.finaleSeen || dialog.open || mode !== 'free' && mode !== 'sleep') return;
    save({ ...pet, finaleSeen: true });
    openSheet('finale');
  }

  function guestLink() {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('guest', H.encodeGuest(pet, city(pet.location) ? pet.location : home.id));
    return url.href;
  }

  function drawSheet() {
    dialog.dataset.view = sheet;
    content.innerHTML = ({
      map: mapSheet, feed: feedSheet, diary: diarySheet, menu: menuSheet, finale: finaleSheet, next: nextSheet,
      quiz: quizSheet, metrics: metricsSheet, pack: packSheet,
      route: () => routes.render(pet.trip.from, pet.trip.to, cities, pet.trip, H.stopTimes(pet.trip, cities)),
      share: () => `<h2 id="sheet-title" tabindex="-1">В гости</h2><p class="share-caption">${toHtml(pet.name)} · ${toHtml(cityName(pet.location))}</p>
        <label class="sr-only" for="guest-link">Гостевая ссылка</label><input id="guest-link" readonly value="${toHtml(guestLink())}">
        ${action('Скопировать ссылку', 'copy', { glyph: 'mail' })}<p id="copy-result" role="status"></p>`,
      reset: () => `<h2 id="sheet-title" tabindex="-1">Начать заново?</h2>
        <p>Питомец, поездки и сувениры будут удалены с этого устройства.</p>
        ${action('Сбросить путешествие', 'confirm-reset', { kind: 'primary danger' })}`,
    })[sheet]();
    if (sheet === 'route') paintTravel(Date.now());
  }

  function openSheet(view, opener = document.activeElement) {
    if (view === 'map') { // сначала — только что купленный город
      const others = openCities.filter(({ id }) => id !== pet.location);
      selectedCity = (others.find(({ id }) => quickTrip(id)) ?? others[0]).id;
    }
    if (view === 'quiz') quizFeedback = '';
    if (!dialog.open) focusBack = opener;
    sheet = view;
    drawSheet();
    if (!dialog.open) dialog.showModal();
    content.scrollTop = 0;
    $('#sheet-title').focus({ preventScroll: true });
  }

  function closeSheet(restore = true) {
    if (!dialog.open) return;
    sheet = null;
    dialog.close();
    if (restore && focusBack?.isConnected) focusBack.focus({ preventScroll: true });
    focusBack = null;
  }

  function chooseCity(id, fromMap) {
    if (id === selectedCity) return;
    selectedCity = id;
    drawSheet();
    const selector = fromMap ? '.destination-map button' : '.city-chip';
    $(`${selector}[data-id="${id}"]`)?.focus({ preventScroll: true });
    if (!H.isOpen(cities, id)) $('.city-card').scrollIntoView({ block: 'nearest' });
  }

  function introNext() {
    if (mode !== 'intro' || dialog.open) return;
    if (introIndex() >= story.voice[pet.species].intro.length - 1) return;
    save({ ...pet, introLine: introIndex() + 1 });
    transition({ focus: false });
  }

  function skipStory() {
    const { active, lines } = sceneInfo();
    if (replay) replay = { ...active, line: lines.length };
    else save({ ...pet, scene: { ...active, line: lines.length } });
    transition();
  }

  function completeIntro() {
    save(H.seeIntro(pet));
    transition();
    openSheet('map');
  }

  function depart() {
    const now = Date.now();
    save(H.tick(pet, now));
    const quick = quickTrip(selectedCity);
    if (!H.canTravel(pet, selectedCity, cities, now, quick).ok) {
      drawSheet();
      return;
    }
    filmDone = false;
    homecoming = null;
    save(H.startTrip(pet, selectedCity, cities, now, quick));
    globalThis.HVMetrika?.goal('depart');
    closeSheet(false);
    transition({ speak: false });
    say(phrase('depart', { to: cases(pet.trip.to).to }));
    travelPulse(now);
  }

  function accelerate() {
    if (!checkMode || !pet?.trip) return;
    const now = Date.now();
    const trip = pet.trip;
    if (trip.kind === 'first' || H.roadNoteDue(pet, now) || trip.noteSeen) {
      save({ ...pet, trip: { ...trip, arriveAt: now } });
    } else {
      const remaining = 6500;
      const duration = trip.arriveAt - trip.startedAt;
      const elapsed = Math.max(duration / 2, remaining);
      save({ ...pet, trip: { ...trip, startedAt: now - elapsed, arriveAt: now + remaining } });
      const time = $('.route-thread-head strong');
      if (time) {
        time.textContent = `Позвоню около ${clock(pet.trip.arriveAt)}`;
        const thread = time.closest('button');
        thread.setAttribute('aria-label', thread.getAttribute('aria-label').replace(/\d\d:\d\d$/, clock(pet.trip.arriveAt)));
      }
    }
    travelPulse(now);
  }

  function rest() {
    const now = Date.now();
    const result = H.rest(H.tick(pet, now), now);
    closeSheet(false);
    if (result.ok) {
      save(result.pet);
      transition();
    } else {
      say(feeling(now));
    }
  }

  function wake() {
    const now = Date.now();
    save(H.wake(H.tick(pet, now)));
    if (sheet === 'map') {
      changeState(now);
      drawSheet();
    } else transition();
  }

  async function eat(id, target) {
    if (feeding) return;
    const now = Date.now();
    const treat = H.treatsFor(story, pet).find((item) => item.id === id);
    if (!treat) return;
    const result = H.feed(H.tick(pet, now), treat, now);
    const origin = target.getBoundingClientRect();
    const before = mode;
    feeding = true;
    save(result.pet);
    closeSheet();
    if (result.result !== 'full') {
      const bite = await media.fly(effects, treatIcon(id), origin);
      if (mode === before || (mode === 'sleep' && currentMode(Date.now()) === 'free')) {
        changeState(Date.now());
        media.react(art, result.result === 'love' ? 'love' : 'eat');
        if (result.result === 'love') media.hearts(effects, bite.x, bite.y, icon('heart'), 10);
      }
    }
    feeding = false;
    if (mode !== before && !(before === 'sleep' && mode === 'free')) return;
    paintRings();
    const main = $('#main-action');
    if (main) main.innerHTML = freeAction(Date.now());
    lastFeeling = H.feeling(pet, Date.now());
    say(phrase(result.result === 'plain' ? 'ok' : result.result));
  }

  function stroke(x, y) {
    const now = Date.now();
    if (now - lastStroke < 1500 || dialog.open || feeding) return;
    const frame = screen.getBoundingClientRect();
    const photo = media.body() ?? $('.pet-layer:last-child .pet-frame', art).getBoundingClientRect();
    const fraction = (y - photo.top) / photo.height;
    const zone = fraction < 1 / 3 ? 'head' : fraction < 2 / 3 ? 'back' : 'belly';
    lastStroke = now;
    const result = H.stroke(H.tick(pet, now), zone, now);
    save(result.pet);
    media.react(art, result.reaction);
    media.hearts(effects, x - frame.left, y - frame.top, icon('heart'), result.reaction === 'much' ? 2 : 5);
    vibrate(16);
    paintRings();
    lastFeeling = H.feeling(pet, now);
    say(phrase(`stroke-${result.reaction}`));
  }

  function nextStory() {
    if (!['scene', 'replay'].includes(mode) || dialog.open) return;
    const { active, lines, index } = sceneInfo();
    if (index >= lines.length) return;
    const next = { ...active, line: index + 1 };
    if (replay) replay = next;
    else save({ ...pet, scene: next });
    transition();
  }

  function finishStory() {
    if (replay) {
      replay = null;
      transition();
      if (mode === 'call') ringPhone();
      else if (!offerNext()) openSheet('diary');
      return;
    }
    save(H.closeScene(pet));
    if (pet.location !== home.id && (story.activities[pet.location] ?? []).every((item) => pet.seen.includes(item.id))) {
      metrics.record('city-complete', pet.location);
    }
    transition({ speak: false });
    lastFeeling = H.feeling(pet, Date.now());
    media.react(art, 'joy');
    say(phrase('after'));
    offerNext();
  }

  function replayStory(id) {
    const item = pet.souvenirs.find((souvenir) => souvenir.id === id);
    const activity = H.findActivity(story, id);
    if (!item || !activity) return;
    replay = { activityId: id, cityId: item.cityId, line: 0 };
    closeSheet(false);
    transition();
    playScene(id);
  }

  async function copyLink() {
    const input = $('#guest-link');
    const status = $('#copy-result');
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Ссылка скопирована';
    } catch {
      input.focus();
      input.select();
      status.textContent = document.execCommand('copy') ? 'Ссылка скопирована' : 'Ссылка выделена для копирования';
    }
  }

  const actions = {
    'cancel-select': () => { editing = false; transition(); },
    'intro-skip': completeIntro,
    'start-tula-adventure': startTulaAdventure,
    'enter-tula-museum': () => {
      if (mode !== 'tula-adventure' || pet.tulaAdventure !== 1) return;
      save({ ...pet, tulaAdventure: 2 });
      transition();
    },
    'tula-search-spot': findTulaSpot,
    'listen-tula-story': () => finishTulaAdventure('story'),
    'finish-tula-adventure': () => finishTulaAdventure('diary'),
    'continue-tula': () => finishTulaAdventure('explore'),
    'close-sheet': () => closeSheet(),
    'close-note': () => {
      save({ ...pet, roadPostcard: null });
      paintNote();
      (mode === 'call' ? $('[data-action="answer"]') : screen.querySelector('.route-thread'))?.focus();
    },
    feed: (_, target) => openSheet('feed', target),
    eat,
    map: (_, target) => openSheet('map', target),
    route: (_, target) => openSheet('route', target),
    quiz: (_, target) => openSheet('quiz', target),
    'quiz-answer': (id) => {
      const result = quiz.answer(pet, pet.location, Number(id), story, Date.now());
      if (!result.changed) return;
      save(result.pet);
      quizFeedback = result.ok ? '' : result.question.hint;
      if (result.done) {
        metrics.record('quiz-complete', pet.location);
        globalThis.HVMetrika?.goal('quiz_done');
        media.react(art, 'joy');
      }
      drawSheet();
    },
    metrics: (_, target) => openSheet('metrics', target),
    pack: (id, target) => {
      globalThis.HVMetrika?.goal('pack_open');
      payNote = '';
      payCity = id ?? '';
      openSheet('pack', target);
    },
    'pack-city': (id) => {
      const email = $('#pack-email').value;
      payCity = id;
      drawSheet();
      $('#pack-email').value = email;
      $(`.pack-cities [data-id="${id}"]`).focus({ preventScroll: true });
    },
    'pack-pay': async (_, target) => {
      const result = $('#pack-result');
      const id = payCity;
      const email = ($('#pack-email')?.value ?? '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { result.textContent = 'Напишите почту — на неё придёт чек.'; return; }
      target.disabled = true;
      result.textContent = 'Открываю оплату…';
      try {
        // Прошлая оплата этого города могла пройти: тогда открываем его, а не берём деньги второй раз.
        for (const item of readOrders().filter(({ city: place }) => place === id)) {
          if (await askOrder(item) === 'succeeded' && cityPaid(id)) return;
        }
        const order = orderId();
        if (!writeOrders([...readOrders(), { order, city: id }])) throw new Error('Не получилось сохранить заказ: выключите приватный режим.');
        const pay = await payApi('/city/pay', { order, email, city: PAID.cities[id].product, price: PAID.amount, back: location.origin + location.pathname });
        globalThis.HVMetrika?.goal('pack_pay');
        location.href = pay.url;
      } catch (error) {
        result.textContent = error.message;
        target.disabled = false;
      }
    },
    'pack-check': async (_, target) => {
      target.disabled = true;
      await checkPayment(3);
      if (target.isConnected) target.disabled = false;
    },
    'pack-code': async (_, target) => {
      const result = $('#pack-result');
      const code = $('#pack-code')?.value ?? '';
      let ids = [];
      target.disabled = true;
      try {
        if (await packCodeOk(code)) ids = Object.keys(PAID.cities);
        else {
          const found = await payApi('/city/restore', { code });
          if (found.status === 'succeeded') ids = Object.keys(PAID.cities).filter((id) => PAID.cities[id].product === found.city);
          else throw new Error(found.status === 'pending' ? 'Оплата ещё не подтверждена. Попробуйте через минуту.' : 'Этот платёж отменён или деньги уже вернули.');
        }
      } catch (error) {
        result.textContent = error.message;
        target.disabled = false;
        return;
      }
      if (!unlockCities(ids)) { result.textContent = 'Не получилось сохранить: выключите приватный режим.'; target.disabled = false; return; }
      result.textContent = `Готово! Открываю: ${ids.map(cityName).join(' и ')}…`;
      setTimeout(() => location.reload(), 700);
    },
    diary: (_, target) => openSheet('diary', target),
    menu: (_, target) => openSheet('menu', target),
    feeling: () => say(feeling()),
    city: (id, target) => chooseCity(id, Boolean(target.closest('.destination-map'))),
    depart,
    accelerate,
    rest,
    wake,
    answer: () => {
      const cityId = pet.arrival?.cityId;
      save({ ...H.answerCall(pet), roadPostcard: null });
      transition();
      playScene(`arrive:${cityId}`);
    },
    activities: () => {
      const result = H.explore(pet, Date.now());
      if (result.changed) { save(result.pet); transition(); }
    },
    activity: (id) => {
      const now = Date.now();
      const result = H.doActivity(H.tick(pet, now), id, story, now);
      if (result.changed) {
        save(result.pet);
        if (paidCity(pet.location) && metrics.record('paid-activity', pet.location, now)) {
          globalThis.HVMetrika?.goal('paid_city_activity');
        }
        transition();
        playScene(id);
      }
    },
    'skip-story': skipStory,
    'finish-story': finishStory,
    replay: replayStory,
    'replay-trip': () => {
      if (mode !== 'trip') return;
      filmDone = false;
      transition({ focus: false, speak: false });
      media.replayClip();
    },
    select: () => {
      closeSheet(false);
      selected = pet.species;
      draft = pet.name;
      editing = true;
      transition();
    },
    share: () => openSheet('share'),
    copy: copyLink,
    reset: () => openSheet('reset'),
    'confirm-reset': () => {
      closeSheet(false);
      clearTimeout(rideTimer);
      save(null);
      lastStroke = -Infinity;
      lastFeeling = undefined;
      subtitleVariant = new Map();
      homecoming = null;
      editing = false;
      selected = 'cat';
      draft = species.cat.name;
      transition();
    },
  };

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (target) actions[target.dataset.action]?.(target.dataset.id, target);
  });
  window.addEventListener('hvostik:trip-film-ended', () => {
    if (mode !== 'trip' || filmDone) return;
    filmDone = true;
    transition({ focus: false, speak: false });
  });
  window.addEventListener('hvostik:departure-ended', () => {
    // Выезд показан (или не загрузился) — запоминаем в поездке, чтобы не повторять после перезагрузки.
    if (mode !== 'trip' || !pet?.trip || pet.trip.departureSeen) return;
    save({ ...pet, trip: { ...pet.trip, departureSeen: true } });
    transition({ focus: false, speak: false });
  });
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeSheet(); });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) closeSheet(); });
  document.addEventListener('change', (event) => {
    if (event.target.id === 'voice-mode') voice.setEnabled(event.target.checked);
    if (event.target.id === 'subs-mode') {
      subs = event.target.checked;
      store(subsKey, subs ? '1' : '0');
      const caption = $('#subtitle');
      if (caption) caption.className = subtitleClass();
    }
    if (event.target.id !== 'child-mode') return;
    child = event.target.checked;
    store(childKey, child ? '1' : '0');
    screen.dataset.child = String(child);
  });
  document.addEventListener('input', (event) => {
    if (event.target.id === 'pet-name') draft = event.target.value;
  });
  document.addEventListener('submit', (event) => {
    if (event.target.id !== 'pet-form') return;
    event.preventDefault();
    const input = $('#pet-name');
    if (!input.value.trim()) {
      input.value = '';
      input.reportValidity();
      return;
    }
    const profile = H.newPet({ name: input.value, species: selected, color: pet?.color });
    save(editing ? { ...pet, name: profile.name, species: profile.species } : profile);
    if (!editing) globalThis.HVMetrika?.goal('launch'); // первый запуск — создание попутчика, не переименование
    editing = false;
    media.stopTalking();
    transition();
    if (mode === 'call') ringPhone();
  });

  touch.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    strokePointer = { id: event.pointerId, x: event.clientX, y: event.clientY, gesture: touch.dataset.gesture };
    touch.setPointerCapture(event.pointerId);
    if (strokePointer.gesture === 'stroke') stroke(event.clientX, event.clientY);
  });
  touch.addEventListener('pointermove', (event) => {
    if (event.pointerId === strokePointer?.id && strokePointer.gesture === 'stroke') stroke(event.clientX, event.clientY);
  });
  touch.addEventListener('pointerup', (event) => {
    if (event.pointerId !== strokePointer?.id) return;
    const { gesture } = strokePointer;
    strokePointer = null;
  });
  touch.addEventListener('pointercancel', () => { strokePointer = null; });
  touch.addEventListener('click', (event) => {
    if (touch.dataset.gesture === 'next') nextStory();
    if (event.detail !== 0) return;
    if (touch.dataset.gesture === 'stroke') {
      const frame = touch.getBoundingClientRect();
      stroke(frame.left + frame.width / 2, frame.top + frame.height / 5);
    }
  });

  document.addEventListener('visibilitychange', () => {
    const now = Date.now();
    if (document.hidden) {
      hiddenSince = now;
      clearTimeout(helloTimer);
      voice.stop();
    } else {
      const absence = hiddenSince ? now - hiddenSince : 0;
      hiddenSince = 0;
      refresh(now, absence);
    }
  });

  const now = Date.now();
  metrics.visit(now);
  globalThis.HVMetrika?.init();
  const absence = load(now);
  travelPulse(now, true);
  transition({ focus: false, speak: absence <= 30 * 60000 || !['free', 'sleep', 'trip'].includes(currentMode(now)) });
  if (absence > 30 * 60000) greet();
  maybeFinale();
  checkPayment(location.hash === '#paid' ? 6 : 1);
  setInterval(() => {
    if (!document.hidden) refresh(Date.now());
  }, 60000);
  window.HVReady = true; // сторож запуска (load-guard.js): игра запустилась
})();
