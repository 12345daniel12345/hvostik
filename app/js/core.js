/* Ядро «Хвостика» (v3, 28.11.2026): тамагочи-путешествие. Только чистые функции: питомец на входе — новый питомец на выходе.
   «Полезных дел» нет. Питомец не умирает и не болеет: при низких значениях он просит еды или сна. */
(function (root) {
  'use strict';

  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;
  const SPECIES = ['cat', 'dog'];
  const HOME_CITY_ID = 'moscow';
  const MIN_TRIP_MINUTES = 30;
  const QUICK_TRIP_MINUTES = 1; // первая поездка в купленный город: без ожидания, на длину ролика
  const MAX_TRIP_MINUTES = 480;
  const NAP_MINUTES = 20;
  const NIGHT = { from: 22, to: 7 };
  // Изменение за час: бодрствует / спит.
  const RATE = {
    satiety: { awake: -100 / 12, asleep: -100 / 24 },
    energy: { awake: -5, asleep: 14, nap: 150 },
    mood: { awake: -2, asleep: 0 },
  };
  const FLOOR = { satiety: 0, energy: 10, mood: 20 };
  const LIMIT = { hungry: 35, sleepy: 30, bored: 35, full: 95, fresh: 85, travelSatiety: 25, travelEnergy: 20, strokesPerHour: 5 };

  // Кот едет поездом (владелец 07.12): настоящая железная дорога по порядку. Курское направление Тула — Серпухов — Москва,
  // пересадка с Курского на Ярославский вокзал, Ярославское направление — Сергиев Посад — Александров — Ростов — Ярославль.
  // Переславль-Залесский на железной дороге не стоит. km — участок от предыдущей станции по путям (OpenStreetMap через BRouter, data/build_rail.py, 07.12.2026),
  // min — время «Ласточки» на участке (Яндекс Расписания, 07.12.2026: Москва — Серпухов 1 ч 20 мин, Серпухов — Тула ≈ 1 ч;
  // Москва — Ярославль ≈ 3 ч 05 мин, по участкам — пропорционально пути). Одни часы: прибытие и карта считаются отсюда.
  const ROAD = [
    { id: 'tula', lat: 54.1930321, lon: 37.61754, km: 0, min: 0 },
    { id: 'serpukhov', lat: 54.9155247, lon: 37.4195533, km: 92, min: 61 },
    { id: 'moscow', lat: 55.7535908, lon: 37.6215013, km: 103, min: 80 },
    { id: 'sergiev-posad', lat: 56.3153284, lon: 38.1359898, km: 70, min: 55 },
    { id: 'alexandrov', lat: 56.3960, lon: 38.7180, km: 41, min: 25 },
    { id: 'rostov', lat: 57.1860076, lon: 39.4249825, km: 114, min: 70 },
    { id: 'yaroslavl', lat: 57.6263877, lon: 39.8933705, km: 61, min: 35 },
  ];
  // Пересадка в Москве: с Курского вокзала на Ярославский — только если Москва посередине пути.
  const TRANSFER_MIN = { moscow: 50 };
  const TRAIN_KMH = 80;  // для мест вне железной дороги

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const copy = (pet, patch) => Object.assign({}, pet, patch);
  const localHour = (time) => new Date(time).getHours();
  const isNightHour = (hour) => hour >= NIGHT.from || hour < NIGHT.to;
  const findCity = (cities, id) => cities.find((city) => city.id === id) || null;
  const isOpen = (cities, id) => id === HOME_CITY_ID || Boolean(findCity(cities, id)?.проверено && findCity(cities, id)?.доступно);

  function newPet(opts, now = Date.now()) {
    const name = String((opts && opts.name) || '').trim().slice(0, 20);
    if (!name) throw new Error('Нужно имя питомца');
    return {
      v: 3, name,
      species: SPECIES.includes(opts.species) ? opts.species : 'cat',
      color: opts.color || 'ginger',
      introSeen: false, firstTripDone: false,
      satiety: 60, energy: 90, mood: 70, updatedAt: now, napUntil: null,
      strokes: { since: now, count: 0 },
      location: HOME_CITY_ID, trip: null, arrival: null, scene: null,
      souvenirs: [], visited: [], seen: [],
    };
  }

  // Сохранения прошлых версий (с «делами» и открытками) переводятся без потери имени, поездки и открыток.
  function migrate(old, now) {
    const base = newPet(old, now);
    const cards = Array.isArray(old.postcards) ? old.postcards : [];
    const visited = Array.isArray(old.visited) ? old.visited.slice() : [];
    const lastCity = cards[0]?.cityId || HOME_CITY_ID;
    const location = old.trip?.fromCityId || lastCity;
    const trip = old.trip ? {
      from: location, to: old.trip.cityId,
      startedAt: old.trip.startedAt ?? now, arriveAt: old.trip.returnAt ?? now,
      km: 0, kind: old.trip.kind === 'intro' ? 'first' : 'road', noteSeen: false,
      // Старые сохранения идут уже в дороге: фильм выезда им не показываем.
      departureSeen: true,
    } : null;
    const onRoad = ROAD.some((point) => point.id === location);
    const arrival = !trip && location !== HOME_CITY_ID && onRoad ? {
      cityId: location, at: now,
      stage: old.arrival && old.arrival.answered === false ? 'call' : 'choose',
    } : null;
    const souvenirs = [];
    cards.forEach((card) => {
      const id = `${card.cityId}-postcard`;
      if (!souvenirs.some((item) => item.id === id)) {
        souvenirs.push({ id, cityId: card.cityId, name: 'Открытка', at: card.date ?? now });
      }
    });
    return copy(base, {
      introSeen: Boolean(old.introSeen || old.introDone || cards.length || visited.length),
      firstTripDone: Boolean(cards.length || visited.length || trip),
      satiety: 60, energy: 75, mood: 75, location, trip, arrival, souvenirs, visited,
    });
  }

  function normalizePet(raw, now = Date.now()) {
    if (raw.v !== 3) return migrate(raw, now);
    const base = newPet(raw, raw.updatedAt ?? now);
    const pet = Object.assign(base, raw);
    ['souvenirs', 'visited', 'seen'].forEach((key) => { if (!Array.isArray(pet[key])) pet[key] = []; });
    ['satiety', 'energy', 'mood'].forEach((key) => {
      pet[key] = Number.isFinite(pet[key]) ? clamp(pet[key], FLOOR[key], 100) : 70;
    });
    return pet;
  }

  function isAsleep(pet, now, hourOf = localHour) {
    return Boolean(pet.napUntil && pet.napUntil > now) || (!pet.trip && isNightHour(hourOf(now)));
  }

  // Прошедшее время превращается в голод, усталость и настроение. Дольше четырёх суток не копим.
  function tick(pet, now, hourOf = localHour) {
    if (!(now > pet.updatedAt)) return copy(pet, { updatedAt: now });
    let time = Math.max(pet.updatedAt, now - 96 * HOUR);
    let { satiety, energy, mood } = pet;
    while (time < now) {
      const nap = Boolean(pet.napUntil && pet.napUntil > time);
      const end = Math.min(now, time + 15 * MINUTE, nap ? pet.napUntil : Infinity);
      const hours = (end - time) / HOUR;
      const asleep = nap || isNightHour(hourOf(time));
      const state = asleep ? 'asleep' : 'awake';
      satiety = clamp(satiety + RATE.satiety[state] * hours, FLOOR.satiety, 100);
      energy = clamp(energy + (nap ? RATE.energy.nap : RATE.energy[state]) * hours, FLOOR.energy, 100);
      mood = clamp(mood + RATE.mood[state] * hours, FLOOR.mood, 100);
      time = end;
    }
    return copy(pet, { satiety, energy, mood, updatedAt: now, napUntil: pet.napUntil > now ? pet.napUntil : null });
  }

  function needs(pet) {
    const list = [];
    if (pet.satiety < LIMIT.hungry) list.push('hungry');
    if (pet.energy < LIMIT.sleepy) list.push('sleepy');
    if (pet.mood < LIMIT.bored) list.push('bored');
    return list;
  }

  // Какую реплику о самочувствии сказать сейчас (ключ в story.voice).
  function feeling(pet, now, hourOf = localHour) {
    return isAsleep(pet, now, hourOf) ? 'asleep' : needs(pet)[0] || 'fine';
  }

  function stateOf(pet) {
    if (!pet.introSeen) return 'intro';
    if (pet.trip) return 'trip';
    if (pet.scene) return 'scene';
    if (pet.arrival) return pet.arrival.stage;
    return 'free';
  }

  const seeIntro = (pet) => copy(pet, { introSeen: true });

  function routeStops(fromId, toId) {
    const from = ROAD.findIndex((point) => point.id === fromId);
    const to = ROAD.findIndex((point) => point.id === toId);
    if (from === -1 || to === -1 || from === to) return [fromId, toId];
    const stops = ROAD.slice(Math.min(from, to), Math.max(from, to) + 1).map((point) => point.id);
    return from < to ? stops : stops.reverse();
  }

  function coordinates(id, cities) {
    return ROAD.find((point) => point.id === id) || findCity(cities, id)?.coordinates || null;
  }

  function distanceKm(a, b) {
    const rad = (degrees) => degrees * Math.PI / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
      + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
  }

  // По железной дороге — сумма участков по путям; вне её — прямые отрезки между городами.
  function routeKm(fromId, toId, cities) {
    const from = ROAD.findIndex((point) => point.id === fromId);
    const to = ROAD.findIndex((point) => point.id === toId);
    if (from !== -1 && to !== -1) {
      return ROAD.slice(Math.min(from, to) + 1, Math.max(from, to) + 1).reduce((sum, point) => sum + point.km, 0);
    }
    const points = routeStops(fromId, toId).map((id) => coordinates(id, cities));
    if (points.some((point) => !point)) return 0;
    return Math.round(points.slice(1).reduce((sum, point, i) => sum + distanceKm(points[i], point), 0));
  }

  const tripMinutes = (km) => clamp(Math.round(km / TRAIN_KMH * 60), MIN_TRIP_MINUTES, MAX_TRIP_MINUTES);

  // Расписание в минутах от отправления: для каждой станции — прибытие, отправление и доля пути (для маркера на карте).
  function schedule(fromId, toId, cities) {
    const stops = routeStops(fromId, toId);
    const onRail = stops.every((id) => ROAD.some((point) => point.id === id));
    if (!onRail) {
      const minutes = tripMinutes(routeKm(fromId, toId, cities));
      return stops.map((id, index) => ({ id, arrive: index ? minutes : 0, leave: index ? minutes : 0, share: index ? 1 : 0 }));
    }
    const total = routeKm(fromId, toId, cities);
    let clock = 0, km = 0;
    return stops.map((id, index) => {
      if (index) {
        const at = (stopId) => ROAD.findIndex((point) => point.id === stopId);
        const leg = ROAD[Math.max(at(id), at(stops[index - 1]))];  // участок хранится у дальней от Тулы станции
        clock += leg.min;
        km += leg.km;
      }
      const arrive = clock;
      if (index && index < stops.length - 1) clock += TRANSFER_MIN[id] ?? 0;
      return { id, arrive, leave: clock, share: total ? km / total : index / (stops.length - 1) };
    });
  }

  // Минуты в пути: по таблице участков и пересадок; вне железной дороги — по расстоянию.
  function tripMinutesFor(fromId, toId, cities) {
    return clamp(schedule(fromId, toId, cities).at(-1).arrive, MIN_TRIP_MINUTES, MAX_TRIP_MINUTES);
  }

  // Станции поездки в настоящем времени: одна шкала с прибытием (ускорение проверки сжимает всё одинаково).
  function stopTimes(trip, cities) {
    const plan = schedule(trip.from, trip.to, cities);
    const total = Math.max(1, plan.at(-1).arrive);
    const span = trip.arriveAt - trip.startedAt;
    const at = (minutes) => Math.round(trip.startedAt + minutes / total * span);
    return plan.map((stop) => ({ ...stop, at: at(stop.arrive), leaveAt: at(stop.leave) }));
  }

  // Где поезд сейчас: доля пути (0…1) и стоит ли он на пересадке.
  function trainPosition(pet, cities, now) {
    if (!pet.trip) return { share: 0, transfer: null };
    const stops = stopTimes(pet.trip, cities);
    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];
      if (now < stop.at) {
        const prev = stops[i - 1];
        const part = clamp((now - prev.leaveAt) / Math.max(1, stop.at - prev.leaveAt), 0, 1);
        return { share: prev.share + (stop.share - prev.share) * part, transfer: null };
      }
      if (now < stop.leaveAt) return { share: stop.share, transfer: stop.id };
    }
    return { share: 1, transfer: null };
  }

  // reason: trip | closed | here | nap | hungry | tired
  function canTravel(pet, toId, cities, now = Date.now(), quick = false) {
    let reason = '';
    if (pet.trip) reason = 'trip';
    else if (!isOpen(cities, toId)) reason = 'closed';
    else if (toId === pet.location) reason = 'here';
    else if (pet.firstTripDone && !quick) {
      if (pet.napUntil && pet.napUntil > now) reason = 'nap';
      else if (pet.satiety < LIMIT.travelSatiety) reason = 'hungry';
      else if (pet.energy < LIMIT.travelEnergy) reason = 'tired';
    }
    return { ok: !reason, reason };
  }

  // Поездка идёт реальное время пути (владелец 05.12). Исключение quick — первая поездка в город, за который заплатили.
  // Ускорение для проверок — только кнопкой в check-режиме приложения.
  function startTrip(pet, toId, cities, now, quick = false) {
    const check = canTravel(pet, toId, cities, now, quick);
    if (!check.ok) throw new Error('Нельзя выехать: ' + check.reason);
    const km = routeKm(pet.location, toId, cities);
    const first = !pet.firstTripDone;
    const duration = (quick ? QUICK_TRIP_MINUTES : tripMinutesFor(pet.location, toId, cities)) * MINUTE;
    return copy(pet, {
      introSeen: true, arrival: null, scene: null, napUntil: null,
      mood: clamp(pet.mood + 5, FLOOR.mood, 100),
      trip: { from: pet.location, to: toId, startedAt: now, arriveAt: now + duration, km, kind: first ? 'first' : 'road', noteSeen: quick, departureSeen: false },
    });
  }

  function progress(pet, now) {
    if (!pet.trip) return 0;
    const total = pet.trip.arriveAt - pet.trip.startedAt;
    return total > 0 ? clamp((now - pet.trip.startedAt) / total, 0, 1) : 1;
  }

  // Весточка с дороги: один раз за поездку, ближе к середине — и в первой поездке тоже (реальное время, владелец 05.12).
  function roadNoteDue(pet, now) {
    return Boolean(pet.trip && !pet.trip.noteSeen && progress(pet, now) >= 0.45);
  }
  const markRoadNote = (pet) => (pet.trip ? copy(pet, { trip: copy(pet.trip, { noteSeen: true }) }) : pet);

  function arrive(pet, now) {
    if (!pet.trip || now < pet.trip.arriveAt) return { pet, arrived: false };
    const to = pet.trip.to;
    return {
      arrived: true,
      pet: copy(pet, {
        location: to, trip: null, firstTripDone: true,
        satiety: clamp(pet.satiety - 20, FLOOR.satiety, 100),
        energy: clamp(pet.energy - 10, FLOOR.energy, 100),
        visited: to === HOME_CITY_ID || pet.visited.includes(to) ? pet.visited : pet.visited.concat(to),
        arrival: to === HOME_CITY_ID ? null : { cityId: to, stage: 'call', at: now },
      }),
    };
  }

  function answerCall(pet) {
    return pet.arrival?.stage === 'call' ? copy(pet, { arrival: copy(pet.arrival, { stage: 'choose' }) }) : pet;
  }

  // Три угощения: миска и два местных. В дороге — домашние из рюкзака.
  function treatsFor(story, pet) {
    const place = pet.trip ? HOME_CITY_ID : pet.location;
    return [story.treats.bowl].concat(story.treats[place] || story.treats[HOME_CITY_ID]);
  }

  // result: love | ok | plain | full
  function feed(pet, treat, now) {
    if (pet.satiety >= LIMIT.full) return { pet, result: 'full' };
    const result = !treat.loves ? 'plain' : treat.loves === pet.species ? 'love' : 'ok';
    return {
      result,
      pet: copy(pet, {
        satiety: clamp(pet.satiety + (result === 'plain' ? 45 : 35), FLOOR.satiety, 100),
        mood: clamp(pet.mood + { love: 12, ok: 3, plain: 0 }[result], FLOOR.mood, 100),
        napUntil: pet.napUntil && pet.napUntil > now ? null : pet.napUntil,
      }),
    };
  }

  // zone: head | back | belly. Пять поглаживаний в час радуют, дальше питомец разомлел.
  function stroke(pet, zone, now) {
    const fresh = now - pet.strokes.since >= HOUR;
    const count = fresh ? 1 : pet.strokes.count + 1;
    const strokes = { since: fresh ? now : pet.strokes.since, count };
    if (count > LIMIT.strokesPerHour) return { pet: copy(pet, { strokes }), reaction: 'much' };
    const safe = ['head', 'back', 'belly'].includes(zone) ? zone : 'head';
    return { reaction: safe, pet: copy(pet, { strokes, mood: clamp(pet.mood + 4, FLOOR.mood, 100) }) };
  }

  // reason: trip | fresh
  function rest(pet, now) {
    if (pet.trip) return { pet, ok: false, reason: 'trip' };
    if (pet.energy >= LIMIT.fresh) return { pet, ok: false, reason: 'fresh' };
    return { ok: true, reason: '', pet: copy(pet, { napUntil: now + NAP_MINUTES * MINUTE }) };
  }
  const wake = (pet) => copy(pet, { napUntil: null });

  function activitiesFor(story, pet) {
    const city = pet.arrival?.cityId || pet.location;
    return (story.activities[city] || []).map((item) => Object.assign({}, item, { done: pet.seen.includes(item.id) }));
  }

  function findActivity(story, activityId) {
    return Object.values(story.activities).flat().find((item) => item.id === activityId) || null;
  }

  // Занятие в городе: сцена-рассказ, сувенир в дневник, питомец радостнее, но проголодался.
  function explore(pet, now = Date.now()) {
    if (pet.trip || pet.scene || pet.location === HOME_CITY_ID) return { pet, changed: false };
    return {
      changed: true,
      pet: copy(pet, { arrival: { cityId: pet.location, stage: 'choose', at: now, source: 'explore' } }),
    };
  }

  function doActivity(pet, activityId, story, now) {
    if (pet.arrival?.stage !== 'choose') return { pet, changed: false };
    const cityId = pet.arrival.cityId;
    const activity = (story.activities[cityId] || []).find((item) => item.id === activityId);
    if (!activity) return { pet, changed: false };
    const has = pet.souvenirs.some((item) => item.id === activity.souvenir.id);
    return {
      changed: true,
      pet: copy(pet, {
        arrival: null,
        scene: { activityId, cityId },
        seen: pet.seen.includes(activityId) ? pet.seen : pet.seen.concat(activityId),
        souvenirs: has ? pet.souvenirs
          : [{ id: activity.souvenir.id, cityId, name: activity.souvenir.name, at: now }].concat(pet.souvenirs),
        mood: clamp(pet.mood + 15, FLOOR.mood, 100),
        energy: clamp(pet.energy - 8, FLOOR.energy, 100),
        satiety: clamp(pet.satiety - 10, FLOOR.satiety, 100),
      }),
    };
  }
  const closeScene = (pet) => copy(pet, { scene: null });

  function sceneLines(activity, species) {
    return activity.lines.map((line) => (typeof line === 'string' ? line : line[species]));
  }

  function passport(pet, cities) {
    const routes = {};
    const open = cities.filter((city) => city.id !== HOME_CITY_ID && isOpen(cities, city.id));
    open.forEach((city) => (city.routes || []).forEach((name) => {
      routes[name] = routes[name] || { name, done: 0, total: 0 };
      routes[name].total += 1;
      if (pet.visited.includes(city.id)) routes[name].done += 1;
    }));
    return {
      visitedCount: open.filter((city) => pet.visited.includes(city.id)).length,
      total: open.length,
      souvenirCount: pet.souvenirs.length,
      routes: Object.values(routes),
    };
  }

  function encodeGuest(pet, cityId) {
    const json = JSON.stringify({ n: pet.name, s: pet.species, c: cityId });
    const b64 = btoa(unescape(encodeURIComponent(json)));
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeGuest(token, cities) {
    try {
      const b64 = String(token).replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
      const data = JSON.parse(decodeURIComponent(escape(atob(b64 + pad))));
      if (typeof data.n !== 'string' || !data.n || data.n.length > 20) return null;
      if (!SPECIES.includes(data.s)) return null;
      if (!findCity(cities, data.c)) return null;
      return { name: data.n, species: data.s, cityId: data.c };
    } catch (e) {
      return null;
    }
  }

  const api = {
    SPECIES, HOME_CITY_ID, NAP_MINUTES, LIMIT, ROAD,
    newPet, normalizePet, seeIntro, tick, isAsleep, needs, feeling, stateOf,
    findCity, isOpen, routeStops, routeKm, tripMinutes, tripMinutesFor, schedule, stopTimes, trainPosition, canTravel, startTrip, progress, roadNoteDue, markRoadNote,
    arrive, answerCall, treatsFor, feed, stroke, rest, wake, activitiesFor, findActivity, explore, doActivity, closeScene,
    sceneLines, passport, encodeGuest, decodeGuest,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Hvostik = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
