// Три города: что Пряник там делает и какое дело делает рукой ребёнок. Только съёмка, поверх кота ничего не рисуем.
// Тула — ищем и отпускаем каплю, Посад — открываем, Ярославль — ведём пальцем вверх. Разбор GPT и режиссёра 26.12.2026.
(function (g) {
  'use strict';
  const K = g.DayKit, el = K.el;
  const knob = (name, label) => el('<div class="d-knob" id="day-' + name + '" aria-label="' + label + '"></div>');

  // T: next() — следующая сцена, dark(мс) — темнота и дальше, sub — на чём остановились внутри сцены.
  const TULA = {
    name: 'Тула', town: 'Вот и Тула!', say: 'tula-pack', photo: 'day/snimki/tula.webp', steps: ['kremlin', 'museum', 'drops', 'okno'],
    kremlin(T) {
      K.frame('tula-arrive-cat-winter', {video: true, fx: 58}); K.dusk(false); K.say('kremlin');
      K.film(0, 4.95, () => T.dark(900), {volume: .2});      // кот в музее сидит так же: встык казалось бы, что сменился фон
    },
    // Самый маленький самовар ищем на настоящей полке, пальцем.
    museum(T) {
      let found = false;
      K.frame('tula-samovar-cat-winter', {video: true, fx: 72}); K.dusk(false); K.say('museum');
      K.later(700, () => { if (!found) K.line('Найди самый маленький самовар'); });
      K.film(0, 4.95, () => {}, {volume: .2});
      const LOOK = {tall: 'Этот высокий, как башня. Посмотри левее!', big: 'Этот на всех гостей! Поищи на верхней полке.',
        other: 'Смотри, сколько самоваров за Пряником! Коснись самого маленького.'};
      const area = K.put(el('<div class="d-full d-touch" id="day-museum"></div>'), 0, 0);
      area.onpointerdown = e => {
        if (found || !e.isPrimary) return;
        const hit = [['tiny', 57, 21, 34], ['tall', 81, 19, 32], ['big', 88, 42, 90]].find(s => { const p = K.at(s[1], s[2]); return Math.hypot(p.x - e.clientX, p.y - e.clientY) < s[3]; });
        if (!hit || hit[0] !== 'tiny') { K.line(LOOK[hit ? hit[0] : 'other']); K.hint.on(tiny); return; }
        found = true; K.hint.off(); K.line('Нашли!'); K.chime(true); K.later(1300, T.next);
      };
      const tiny = () => [K.at(54, 22), K.at(60, 20)];
      K.later(12000, () => { if (!found) K.hint.on(tiny); });
    },
    // Три настоящие капли из ролика: каждую отпускает ребёнок.
    drops(T) {
      const HANG = [1.25, 3.25, 4.92];
      K.frame('tula-three-drops', {video: true, fx: 48});
      let told = false;
      const fact = () => {
        if (told) return; told = true;
        // Голос из ролика звучит целиком, остановки его не рвут.
        K.say('journeys/media/tula-three-drops.mp4');
        K.line('В этот тульский самовар помещаются всего три капли воды!');
        K.later(7800, () => T.dark(1050));
      };
      const wait = () => {
        if (T.sub >= 3) { K.film(HANG[2], 7.9, fact, {volume: 0, cue: {at: HANG[2] + .7, run: fact}}); return; }      // голос вскоре после капли, не после всего ролика
        K.film(T.sub ? HANG[T.sub - 1] : .1, HANG[T.sub], () => {
          const k = K.mark(knob('drop', 'Капля'), 47, 10);
          K.pull(k, 62, () => { K.hint.off(); k.remove(); T.sub++; wait(); }, {follow: false});
          K.hint.on(() => { const p = K.at(47, 10); return [p, {x: p.x, y: p.y + 120}]; }, T.sub === 0);
        }, {volume: 0});
      };
      K.still(T.sub ? HANG[Math.min(T.sub, 3) - 1] : .1); K.dusk(false); wait();
    },
    okno(T) { K.frame('tula-room', {fx: 45}); K.dusk(false); K.say('home'); K.later(4000, () => T.dark(1000)); }
  };

  // Внутри одной мастерской темнота короткая, после улицы — длинная, как в Туле.
  const blink = T => { K.root.classList.add('quick'); T.dark(270); };
  const POSAD = {
    name: 'Сергиев Посад', town: 'Вот и Сергиев Посад!', say: 'posad-pack', photo: 'day/snimki/posad.webp', steps: ['kupola', 'polka', 'bolshaya', 'malenkaya', 'podarok'],
    kupola(T) {
      K.frame('posad-kupola', {video: true, fx: 57}); K.dusk(false); K.later(900, () => K.say('domes'));
      K.film(0, 6.8, () => T.dark(800), {volume: .8});
    },
    polka(T) {
      K.frame('posad-polka', {video: true, fx: 57}); K.dusk(false);
      K.film(0, 5.0, () => blink(T), {volume: .8});
    },
    // Пряник упёрся лбом, а верх не идёт: помогает ребёнок.
    bolshaya(T) {
      K.frame('posad-bolshaya', {video: true, fx: 57}); K.dusk(false);
      const s = K.strip('kryshka', 21, 1.0);
      K.film(0, 1.2, () => {
        const k = K.mark(knob('lid', 'Верх матрёшки'), 69, 45); k.classList.add('big');
        K.hint.on(() => [K.at(58, 43), K.at(72, 42), K.at(92, 40)], true);
        K.lead(k, s, [66, 0], {a: s.at(1.2), b: s.at(1.8), past: s.at(1.5), wait: [s.at(1.1), s.at(1.35)], back: () => K.say('stuk')}, () => {
          K.hint.off(); k.remove();
          s.play(1.7917, 5.25, () => blink(T), {volume: 1, cue: {at: 2.6, run: () => K.say('vnutri')}});
        });
      }, {volume: .8});
    },
    // Коснулся маленькой — и Пряник трогает её лапой.
    malenkaya(T) {
      K.frame('posad-malenkaya', {video: true, fx: 43}); K.dusk(false);
      K.film(0, .8, () => {
        const k = K.mark(knob('doll', 'Маленькая матрёшка'), 21, 62);
        K.hint.on(() => [K.at(15, 65), K.at(26, 58)], true);
        K.touch(k, () => { K.hint.off(); k.remove(); K.film(.8, 3.28, () => blink(T), {volume: 1}); });
      }, {volume: .8});
    },
    podarok(T) {
      K.frame('sergiev-posad-matryoshka-talk-nataly', {video: true, fx: 43}); K.dusk(false);
      K.film(0, 7.05, () => T.dark(900));
    }
  };

  const VOLGA = {
    name: 'Ярославль', town: 'Вот и Ярославль!', say: 'volga-pack', linger: .4, photo: 'day/snimki/volga.webp', steps: ['reka', 'medved', 'lavka', 'drug'],
    reka(T) {
      K.frame('yaroslavl-strelka-talk-nataly', {video: true}); K.dusk(false);
      K.film(0, 7.95, () => T.dark(800));
    },
    // Пряник сел у ног медведя. Ребёнок ведёт пальцем вверх, и Пряник поднимает голову всё выше.
    medved(T) {
      K.frame('volga-medved', {video: true, fx: 57}); K.dusk(false); K.later(400, () => K.say('bear'));
      // Раньше 5,33 с кот ещё садится: палец вниз поднимал бы его с места (режиссёр, 26.12.2026).
      const s = K.strip('medved', 37, 5.0), SAT = 5 + 8 / 24;
      K.film(0, SAT, () => {
        const k = K.put(el('<div class="d-full" id="day-bear" aria-label="Снежный медведь"></div>'), 0, 0);
        K.hint.on(() => [K.at(74, 56), K.at(74, 36), K.at(70, 15)], true);
        K.lead(k, s, [0, -240], {a: s.at(SAT), b: 36, stay: true}, () => { K.hint.off(); k.remove(); s.play(6.5, 7.9, () => T.dark(800), {volume: .8}); });
      }, {volume: .8});
    },
    lavka(T) {
      K.frame('volga-lavka', {video: true, fx: 43}); K.dusk(false);
      const s = K.strip('lavka', 11, 2.2917);
      K.film(0, 2.7083, () => {
        const rock = K.sway(s, 0, 10, 10), k = K.mark(knob('teddy', 'Плюшевый мишка'), 27, 60); k.classList.add('big');
        K.hint.on(() => [K.at(18, 62), K.at(36, 59)], true);
        K.touch(k, () => { K.hint.off(); k.remove(); rock.stop(); s.play(2.7083, 3.9, () => blink(T), {volume: 1}); });
      }, {volume: .8});
    },
    drug(T) {
      K.frame('volga-drug', {video: true, fx: 43}); K.dusk(false);
      K.film(0, 7.45, () => T.dark(900));
    }
  };
  g.HvGoroda = {tula: TULA, posad: POSAD, volga: VOLGA};
})(window);
