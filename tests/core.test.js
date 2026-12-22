'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const H = require('../app/js/core.js');
const quiz = require('../app/js/quiz.js');
const metrics = require('../app/js/metrics.js');
const { isSwipe } = require('../app/js/pet-anim.js');
const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', name), 'utf8'));
const cities = read('cities.json').cities;
const story = read('story.json');
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
const day = () => 12;     // час для проверок «днём»
const night = () => 23;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ок   ' + name); }
  catch (e) { console.log('  ОШИБКА ' + name + '\n        ' + e.message); process.exitCode = 1; }
}
const cat = (patch) => Object.assign(H.newPet({ name: 'Пряник', species: 'cat' }, NOW), { introSeen: true }, patch);
const seasoned = (patch) => cat(Object.assign({ firstTripDone: true }, patch));
function arriveIn(cityId, species = 'cat') {
  let p = Object.assign(H.newPet({ name: 'Х', species }, NOW), { introSeen: true });
  p = H.startTrip(p, cityId, cities, NOW);
  p = H.arrive(p, p.trip.arriveAt).pet;
  return H.answerCall(p);
}

console.log('Питомец');

test('новый питомец: дома, без «дел», с тремя состояниями', () => {
  const p = H.newPet({ name: 'Пряник', species: 'cat' }, NOW);
  assert.equal(p.location, 'moscow'); assert.equal(H.stateOf(p), 'intro');
  assert.equal(p.care, undefined); assert.equal(p.postcards, undefined);
  for (const key of ['satiety', 'energy', 'mood']) assert.ok(p[key] > 0 && p[key] <= 100);
  assert.equal(H.stateOf(H.seeIntro(p)), 'free');
  assert.throws(() => H.newPet({ name: '  ' }));
  assert.equal(H.newPet({ name: 'Х', species: 'дракон' }).species, 'cat');
});

test('за полсуток питомец проголодался, но не «умер»', () => {
  const p = H.tick(cat({ satiety: 100 }), NOW + 12 * HOUR, day);
  assert.ok(p.satiety < 1 && p.satiety >= 0);
  const later = H.tick(p, NOW + 400 * HOUR, day);
  assert.equal(later.satiety, 0); assert.ok(later.energy >= 10); assert.ok(later.mood >= 20);
});

test('ночью бодрость восстанавливается, днём тратится', () => {
  assert.ok(H.tick(cat({ energy: 40 }), NOW + 3 * HOUR, night).energy > 80);
  assert.ok(H.tick(cat({ energy: 40 }), NOW + 3 * HOUR, day).energy < 30);
});

test('сон на 20 минут возвращает силы и заканчивается сам', () => {
  const rest = H.rest(cat({ energy: 20 }), NOW);
  assert.equal(rest.ok, true); assert.equal(H.isAsleep(rest.pet, NOW + MINUTE, day), true);
  const after = H.tick(rest.pet, NOW + 21 * MINUTE, day);
  assert.ok(after.energy >= 69); assert.equal(after.napUntil, null);
  assert.equal(H.rest(cat({ energy: 95 }), NOW).reason, 'fresh');
  assert.equal(H.wake(rest.pet).napUntil, null);
});

test('самочувствие и нужды называются по порядку важности', () => {
  assert.equal(H.feeling(cat({ satiety: 10, energy: 10 }), NOW, day), 'hungry');
  assert.equal(H.feeling(cat({ satiety: 80, energy: 10 }), NOW, day), 'sleepy');
  assert.equal(H.feeling(cat({ satiety: 80, energy: 80, mood: 25 }), NOW, day), 'bored');
  assert.equal(H.feeling(cat({ satiety: 80, energy: 80, mood: 80 }), NOW, day), 'fine');
  assert.equal(H.feeling(cat(), NOW, night), 'asleep');
});

console.log('\nКормление и ласка');

test('в каждом месте три угощения, в дороге — домашние', () => {
  for (const id of ['moscow', 'tula', 'sergiev-posad', 'pereslavl', 'rostov', 'yaroslavl']) {
    assert.equal(H.treatsFor(story, cat({ location: id })).length, 3, id);
  }
  const road = H.startTrip(cat(), 'tula', cities, NOW);
  assert.deepEqual(H.treatsFor(story, road).map((t) => t.id), H.treatsFor(story, cat()).map((t) => t.id));
});

test('у питомца есть вкус: любимое радует сильнее', () => {
  const treats = H.treatsFor(story, cat({ location: 'tula' }));
  const loved = H.feed(cat({ satiety: 20, mood: 50 }), treats.find((t) => t.loves === 'cat'), NOW);
  const other = H.feed(cat({ satiety: 20, mood: 50 }), treats.find((t) => t.loves === 'dog'), NOW);
  const bowl = H.feed(cat({ satiety: 20, mood: 50 }), treats[0], NOW);
  assert.equal(loved.result, 'love'); assert.equal(other.result, 'ok'); assert.equal(bowl.result, 'plain');
  assert.ok(loved.pet.mood > other.pet.mood && other.pet.mood > bowl.pet.mood);
  assert.ok(bowl.pet.satiety > loved.pet.satiety);
});

test('сытый от угощения отказывается', () => {
  const r = H.feed(cat({ satiety: 98 }), story.treats.bowl, NOW);
  assert.equal(r.result, 'full'); assert.equal(r.pet.satiety, 98);
});

test('гладить приятно пять раз в час, потом питомец разомлел', () => {
  let p = cat({ mood: 40 });
  for (let i = 0; i < 5; i++) { const r = H.stroke(p, 'belly', NOW + i); assert.equal(r.reaction, 'belly'); p = r.pet; }
  assert.equal(p.mood, 60);
  const much = H.stroke(p, 'head', NOW + 10);
  assert.equal(much.reaction, 'much'); assert.equal(much.pet.mood, 60);
  assert.equal(H.stroke(much.pet, 'back', NOW + HOUR + 10).reaction, 'back');
});

console.log('\nДорога');

test('дорога идёт через настоящие города по порядку', () => {
  assert.deepEqual(H.routeStops('tula', 'sergiev-posad'), ['tula', 'serpukhov', 'moscow', 'sergiev-posad']);
  // Поезд на Ярославль идёт через Александров, Переславль-Залесский на железной дороге не стоит.
  assert.deepEqual(H.routeStops('rostov', 'moscow'), ['rostov', 'alexandrov', 'sergiev-posad', 'moscow']);
  const km = H.routeKm('moscow', 'tula', cities);
  assert.ok(km > 185 && km < 200, String(km));
  // Время «Ласточки»: Москва — Тула 2 ч 21 мин, Москва — Ярославль 3 ч 05 мин.
  assert.equal(H.tripMinutesFor('moscow', 'tula', cities), 141);
  assert.equal(H.tripMinutesFor('moscow', 'yaroslavl', cities), 185);
  // Через Москву — пересадка с Курского на Ярославский, 50 минут.
  assert.equal(H.tripMinutesFor('tula', 'sergiev-posad', cities), 141 + 50 + 55);
  const trip = H.startTrip(cat(), 'tula', cities, NOW).trip;
  assert.equal(trip.arriveAt - NOW, 141 * MINUTE);
  const times = H.stopTimes(trip, cities);
  assert.deepEqual(times.map((stop) => stop.id), ['moscow', 'serpukhov', 'tula']);
  assert.equal(times[0].at, trip.startedAt); assert.equal(times.at(-1).at, trip.arriveAt);
  assert.equal(times[1].at, NOW + 80 * MINUTE);
  // Одни часы: маркер в момент прибытия — в конце пути, на середине участка — посередине.
  const riding = cat({ trip });
  assert.equal(H.trainPosition(riding, cities, trip.arriveAt).share, 1);
  assert.ok(Math.abs(H.trainPosition(riding, cities, NOW + 40 * MINUTE).share - times[1].share / 2) < 1e-9);
  // На пересадке в Москве поезд стоит.
  const via = { from: 'tula', to: 'sergiev-posad', startedAt: NOW, arriveAt: NOW + H.tripMinutesFor('tula', 'sergiev-posad', cities) * MINUTE };
  const moscow = H.stopTimes(via, cities)[2];
  const wait = H.trainPosition(cat({ trip: via }), cities, moscow.at + 20 * MINUTE);
  assert.equal(wait.transfer, 'moscow'); assert.equal(wait.share, moscow.share);
  assert.ok(H.routeKm('moscow', 'yaroslavl', cities) > H.routeKm('moscow', 'rostov', cities));
});

test('первая поездка — реальное время пути и без условий', () => {
  const p = H.startTrip(cat({ satiety: 0, energy: 10 }), 'tula', cities, NOW);
  assert.equal(p.trip.kind, 'first');
  assert.equal(p.trip.arriveAt - NOW, H.tripMinutesFor('moscow', 'tula', cities) * MINUTE);
  assert.ok(p.trip.arriveAt - NOW >= 30 * MINUTE);
  assert.equal(p.trip.departureSeen, false);
  assert.equal(H.stateOf(p), 'trip'); assert.equal(H.roadNoteDue(p, NOW + 40000), false);
  // Весточка есть и в первой поездке: один раз ближе к середине пути (владелец 05.12).
  assert.equal(H.roadNoteDue(p, NOW + (p.trip.arriveAt - NOW) / 2), true);
  assert.equal(H.roadNoteDue(H.markRoadNote(p), NOW + (p.trip.arriveAt - NOW) / 2), false);
});

test('дальше поездка длится по расстоянию: от 30 минут до 8 часов', () => {
  const p = H.startTrip(seasoned(), 'tula', cities, NOW);
  assert.equal((p.trip.arriveAt - NOW) / MINUTE, H.tripMinutesFor('moscow', 'tula', cities));
  assert.equal(H.tripMinutes(5), 30); assert.equal(H.tripMinutes(2000), 480);
});

test('голодный, усталый или спящий не едет; в тот же и закрытый город — тоже', () => {
  assert.equal(H.canTravel(seasoned({ satiety: 10 }), 'tula', cities, NOW).reason, 'hungry');
  assert.equal(H.canTravel(seasoned({ energy: 10 }), 'tula', cities, NOW).reason, 'tired');
  assert.equal(H.canTravel(seasoned({ napUntil: NOW + HOUR }), 'tula', cities, NOW).reason, 'nap');
  assert.equal(H.canTravel(seasoned(), 'moscow', cities, NOW).reason, 'here');
  assert.equal(H.canTravel(seasoned(), 'kazan', cities, NOW).reason, 'closed');
  assert.equal(H.canTravel(H.startTrip(seasoned(), 'tula', cities, NOW), 'rostov', cities, NOW).reason, 'trip');
  assert.throws(() => H.startTrip(seasoned(), undefined, cities, NOW));
});

test('весточка приходит один раз ближе к середине пути', () => {
  let p = H.startTrip(seasoned(), 'tula', cities, NOW);
  const half = NOW + (p.trip.arriveAt - NOW) / 2;
  assert.equal(H.roadNoteDue(p, NOW + 1000), false); assert.equal(H.roadNoteDue(p, half), true);
  p = H.markRoadNote(p);
  assert.equal(H.roadNoteDue(p, half), false);
});

test('прибытие: звонок, ответ, выбор занятия; домой — без звонка', () => {
  let p = H.startTrip(cat(), 'tula', cities, NOW);
  assert.equal(H.arrive(p, NOW + 30000).arrived, false);
  const r = H.arrive(p, p.trip.arriveAt);
  assert.equal(r.arrived, true); assert.equal(H.stateOf(r.pet), 'call'); assert.deepEqual(r.pet.visited, ['tula']);
  assert.equal(H.stateOf(H.answerCall(r.pet)), 'choose');
  const back = H.startTrip(H.answerCall(r.pet), 'moscow', cities, NOW + HOUR);
  assert.equal(H.stateOf(H.arrive(back, back.trip.arriveAt).pet), 'free');
});

console.log('\nГорода и рассказы');

test('занятие даёт рассказ и сувенир, повтор сувенир не дублирует', () => {
  let p = arriveIn('tula');
  assert.equal(H.activitiesFor(story, p).length, 2);
  const r = H.doActivity(p, 'tula-samovar', story, NOW);
  assert.equal(r.changed, true); assert.equal(H.stateOf(r.pet), 'scene');
  assert.equal(r.pet.souvenirs.length, 1); assert.ok(r.pet.mood > p.mood); assert.ok(r.pet.satiety < p.satiety);
  assert.equal(H.stateOf(H.closeScene(r.pet)), 'free');
  assert.equal(H.doActivity(H.closeScene(r.pet), 'tula-kremlin', story, NOW).changed, false);
  assert.equal(H.doActivity(p, 'rostov-finift', story, NOW).changed, false);
  const again = H.doActivity(Object.assign({}, r.pet, { scene: null, arrival: { cityId: 'tula', stage: 'choose' } }), 'tula-samovar', story, NOW);
  assert.equal(again.pet.souvenirs.length, 1);
});

test('после сувенира можно выбрать второе занятие в том же городе', () => {
  const p = arriveIn('tula');
  const first = H.doActivity(p, 'tula-samovar', story, NOW);
  const reopened = H.explore(H.closeScene(first.pet), NOW + MINUTE);
  assert.equal(reopened.changed, true);
  assert.equal(H.stateOf(reopened.pet), 'choose');
  const second = H.doActivity(reopened.pet, 'tula-kremlin', story, NOW + MINUTE);
  assert.equal(second.changed, true);
  assert.equal(second.pet.souvenirs.length, 2);
  assert.equal(H.explore(cat(), NOW).changed, false);
});

test('в каждом открытом городе есть занятия с репликами для кота и собаки и источниками', () => {
  for (const city of cities.filter((c) => H.isOpen(cities, c.id))) {
    const list = story.activities[city.id] || [];
    assert.ok(list.length >= 2, 'нет занятий: ' + city.id);
    for (const activity of list) {
      assert.ok(activity.sources.length >= 1, 'нет источника: ' + activity.id);
      for (const species of H.SPECIES) {
        const lines = H.sceneLines(activity, species);
        assert.ok(lines.length >= 4 && lines.every((line) => typeof line === 'string' && line.length > 8), activity.id);
      }
    }
    assert.ok(story.roadNotes[city.id] && story.cases[city.id], 'нет весточки или падежей: ' + city.id);
  }
});

test('в текстах не осталось «дел для себя»', () => {
  const text = JSON.stringify(story);
  assert.ok(!/полезн|сделай дело|одно дело|заварить чай/i.test(text));
});

test('в дороге нет ложного «вечером», реплики имеют готовые записи', () => {
  assert.ok(!JSON.stringify(story.voice).includes('Позвоню вечером'));
  const context = { window: {} };
  require('vm').runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'voice-files.js'), 'utf8'),
    context
  );
  for (const species of ['cat', 'dog']) {
    const text = story.voice[species].road[0].replace('{to}', 'Тулу');
    const file = context.window.HV_VOICE_FILES[species][text];
    assert.ok(file, 'нет записи: ' + text);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'app', 'audio', species, file)), file);
  }
});

test('у обоих питомцев есть все реплики', () => {
  const keys = Object.keys(story.voice.cat).sort();
  assert.deepEqual(Object.keys(story.voice.dog).sort(), keys);
  for (const key of ['intro', 'hello', 'hungry', 'sleepy', 'bored', 'fine', 'asleep', 'love', 'ok', 'full', 'stroke-head',
    'stroke-back', 'stroke-belly', 'stroke-much', 'depart', 'road', 'call', 'explore', 'after', 'nap', 'tired', 'need-food']) {
    assert.ok(story.voice.cat[key]?.length, 'нет реплики ' + key);
  }
});

test('проверенные города: источники есть, Тула не в «Золотом кольце»', () => {
  const open = cities.filter((c) => H.isOpen(cities, c.id));
  assert.equal(open.length, 1);
  assert.equal(H.isOpen(cities, 'tula'), true);
  for (const id of ['sergiev-posad', 'pereslavl', 'rostov', 'yaroslavl']) assert.equal(H.isOpen(cities, id), false, id);
  for (const city of open) {
    assert.ok(city.источники?.length >= 1, city.id); assert.equal(city.не_сверено?.length ?? 0, 0, city.id);
    assert.ok(city.tagline && city.coordinates, city.id);
  }
  assert.ok(!open.find((c) => c.id === 'tula').routes.includes('Золотое кольцо'));
  assert.equal(new Set(cities.map((c) => c.id)).size, cities.length);
});

console.log('\nВикторина и локальный счёт');

test('в каждом главном городе три вопроса с ответами и подсказками', () => {
  for (const id of ['tula', 'sergiev-posad', 'yaroslavl']) {
    const questions = story.quizzes[id];
    assert.equal(questions.length, 3, id);
    for (const question of questions) {
      assert.equal(question.options.length, 3, question.question);
      assert.ok(question.correct >= 0 && question.correct < 3, question.question);
      assert.ok(question.hint.length > 8, question.question);
    }
  }
});

test('ошибка не наказывает, три верных ответа дают значок один раз', () => {
  let p = cat();
  const wrong = quiz.answer(p, 'tula', 1, story, NOW);
  assert.equal(wrong.changed, true); assert.equal(wrong.ok, false); assert.equal(wrong.done, false);
  assert.equal(quiz.state(wrong.pet, 'tula').index, 0); assert.equal(quiz.state(wrong.pet, 'tula').attempts, 1);
  p = wrong.pet;
  for (let i = 0; i < 3; i++) p = quiz.answer(p, 'tula', 0, story, NOW + i + 1).pet;
  assert.equal(quiz.state(p, 'tula').done, true); assert.equal(quiz.state(p, 'tula').correct, 3);
  assert.equal(p.badges.length, 1); assert.equal(quiz.completed(p, 'tula', story), true);
  const again = quiz.answer(p, 'tula', 0, story, NOW + 10);
  assert.equal(again.changed, false); assert.equal(again.pet.badges.length, 1);
});

test('счёт анонимный, без повторов и с возвращением на следующий день', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const day = Date.UTC(2026, 11, 1, 12);
  metrics.record('city-complete', 'tula', day, storage);
  metrics.record('city-complete', 'tula', day + 1000, storage);
  metrics.record('quiz-complete', 'tula', day, storage);
  assert.deepEqual(metrics.summary(storage), { 'city-complete': 1, 'quiz-complete': 1, 'return-next-day': 0 });
  metrics.visit(day, storage);
  metrics.visit(day + 86400000, storage);
  assert.equal(metrics.summary(storage)['return-next-day'], 1);
  assert.ok(!JSON.stringify(values).includes('Пряник')); assert.ok(!JSON.stringify(values).includes('name'));
});

console.log('\nСохранения и «В гости»');

test('старый Бублик в Туле: имя, открытка и город сохранены, можно выбирать занятие', () => {
  const old = { name: 'Бублик', species: 'dog', color: 'ginger', introDone: true, care: { done: false }, trip: null,
    postcards: [{ id: 'a', cityId: 'tula', date: NOW - HOUR, answered: false }], visited: ['tula'], wish: [] };
  const p = H.normalizePet(old, NOW);
  assert.equal(p.v, 3); assert.equal(p.name, 'Бублик'); assert.equal(p.location, 'tula');
  assert.equal(H.stateOf(p), 'choose'); assert.equal(p.souvenirs.length, 1); assert.equal(p.care, undefined);
  assert.deepEqual(H.normalizePet(p, NOW), p);
});

test('старая поездка не теряется, город вне дороги не ломает игру', () => {
  const old = { name: 'Пряник', species: 'cat', introDone: true, postcards: [{ id: 'a', cityId: 'tula' }], visited: ['tula'],
    trip: { cityId: 'yaroslavl', fromCityId: 'tula', startedAt: NOW, returnAt: NOW + HOUR, kind: 'care' } };
  const p = H.normalizePet(old, NOW);
  assert.equal(p.trip.to, 'yaroslavl'); assert.equal(p.trip.arriveAt, NOW + HOUR);
  const far = H.normalizePet({ name: 'Х', species: 'cat', postcards: [{ id: 'k', cityId: 'kazan' }], visited: ['kazan'] }, NOW);
  assert.equal(H.stateOf(far), 'free'); assert.equal(H.canTravel(far, 'moscow', cities, NOW).ok, true);
});

test('паспорт считает открытые города и сувениры', () => {
  const p = seasoned({ visited: ['tula', 'rostov', 'kazan'], souvenirs: [{ id: 'x' }] });
  const book = H.passport(p, [{ id: 'moscow', name: 'Москва' }, ...cities]);
  assert.equal(book.visitedCount, 1); assert.equal(book.total, 1); assert.equal(book.souvenirCount, 1);
});

test('ссылка «В гости» читается обратно и не содержит лишнего', () => {
  const token = H.encodeGuest(cat({ name: 'Ёжик 🐾' }), 'tula');
  assert.deepEqual(H.decodeGuest(token, cities), { name: 'Ёжик 🐾', species: 'cat', cityId: 'tula' });
  const json = Buffer.from(token.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  assert.deepEqual(Object.keys(JSON.parse(json)).sort(), ['c', 'n', 's']);
  assert.equal(H.decodeGuest('мусор', cities), null);
});

console.log('\nЖесты');

test('свайпы: в сторону, вверх и вниз', () => {
  assert.equal(isSwipe('side', -75, 14), true); assert.equal(isSwipe('side', 34, 0), false);
  assert.equal(isSwipe('up', 13, -68), true); assert.equal(isSwipe('up', 6, 75), false);
  assert.equal(isSwipe('down', -14, 77), true); assert.equal(isSwipe('down', 0, 26), false);
});

console.log('\nДомен и переезд');

test('свой домен задан для GitHub Pages, корень ведёт в игру', () => {
  const root = path.join(__dirname, '..');
  assert.equal(fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim(), 'hvostikplay.ru');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(index.includes('src="home.js"') && index.includes('url=https://hvostikplay.ru/tula/?utm_source=domain'));
});

test('старый адрес ведёт на новый с параметрами, новый и локальный не переадресуются', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'redirect.js'), 'utf8');
  const redirect = (address) => {
    const location = new URL(address);
    let target = null;
    location.replace = (value) => { target = value; };
    require('vm').runInNewContext(source, { location });
    return target;
  };
  assert.equal(
    redirect('https://12345daniel12345.github.io/hvostik/app/?x=1#paid'),
    'https://hvostikplay.ru/app/?x=1#paid'
  );
  assert.equal(redirect('https://hvostikplay.ru/app/'), null);
  assert.equal(redirect('http://127.0.0.1:8766/app/?check=1'), null);
});

console.log(`\nИтог: пройдено ${passed} проверок` + (process.exitCode ? ', есть ошибки' : ', ошибок нет'));
