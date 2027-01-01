/* Хвостик 2.0. Автономный кабинет доктора Миры и присмотр соседки.
   Даты храним в миллисекундах, все изменения происходят по действию игрока. */
(function (window, document) {
  'use strict';

  var HOUR = 3600000;
  var MONTH = 30 * 24 * HOUR;
  var months = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
  var session = null;

  var stories = {
    quiet: {
      title: 'Тихий день', icon: 'moon',
      intro: 'Прянику нездоровится. Он оставил рыбку у кресла и прижался щекой. Сходим к доктору Мире вместе?',
      ask: 'Сегодня без погони. Пряник ждёт, пока ты расстелешь его любимый плед.',
      action: 'Расстелить плед', done: 'После тихого вечера Пряник сам принёс рыбку.',
      reply: 'Сначала из-под пледа показался нос. А утром Пряник сам принёс рыбку!'
    },
    storm: {
      title: 'После грозы', icon: 'cloud',
      intro: 'Гром утих, а Пряник всё ещё жмёт ушки. Побудем рядом и вместе покажем их доктору Мире.',
      ask: 'Пряник слушает капли за окном. Приглушим шум дождя и дадим ему отдохнуть.',
      action: 'Прикрыть окно', done: 'У окна Пряник снова ловил тени капель.',
      reply: 'Капли тихонько ползут по стеклу. Чья это лапа ловит их тени на пледе?'
    }
  };

  function story(key) {
    return Object.prototype.hasOwnProperty.call(stories, key) ? stories[key] : null;
  }

  function timestamp(n) {
    return Number.isFinite(n) && n > 0 && n <= 8640000000000000 ? n : 0;
  }

  function records(s) {
    return Array.isArray(s.records) ? s.records.filter(function (v) { return v && timestamp(v.at); }) : [];
  }

  // Safe on an empty save. No timer-driven mutations or awards.
  function info(s) {
    s = s || {};
    var now = Date.now();
    var through = timestamp(s.until);
    var until = through > now ? through : 0;
    var last = timestamp(s.lastCheck);
    var due = !until && (!last || now >= last + MONTH);
    var label = until ? 'С соседкой до ' + dateTime(until) :
      s.visit ? (s.visit.phase === 'rest' ? 'Продолжить историю' : 'Продолжить осмотр') :
      !last ? 'Первый осмотр' : due ? 'Плановый осмотр' : 'Осмотр ' + date(last);
    return {until: until, caredThrough: Math.min(now, through), lastCheck: last, due: due, label: label};
  }

  function two(n) { return ('0' + n).slice(-2); }
  function date(ms, year) {
    var d = new Date(ms);
    return d.getDate() + '\u00a0' + months[d.getMonth()] +
      (year || d.getFullYear() !== new Date(Date.now()).getFullYear() ? '\u00a0' + d.getFullYear() : '');
  }
  function dateTime(ms) {
    var d = new Date(ms);
    return date(ms) + ', ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function localInput(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + 'T' +
      two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function escape(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var paths = {
    close: 'M6 6l12 12M18 6 6 18',
    back: 'M20 12H4m7-7-7 7 7 7',
    next: 'M4 12h16m-7-7 7 7-7 7',
    check: 'M4 12l5 5L20 6',
    moon: 'M20 14a8.7 8.7 0 0 1-10-11A9.2 9.2 0 1 0 20 14Zm-2-11v6m-3-3h6',
    cloud: 'M7 15a4.4 4.4 0 1 1 .2-8.8A6 6 0 0 1 18 8a3.5 3.5 0 0 1-.4 7ZM9 18l-2 3m8-3-2 3',
    book: 'M4 6a3 3 0 0 1 3-3h12v15H7a3 3 0 0 0-3 3zm0 15h15M10 10h5m-2.5-2.5v5',
    pages: 'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14',
    bag: 'M8 6V5q0-3 4-3t4 3v1M7 6h10q4 0 4 5v6q0 4-4 4H7q-4 0-4-4v-6q0-5 4-5ZM8 12v4m4-4v4m4-4v4',
    lock: 'M5 11h14v10H5Zm3 0V7a4 4 0 0 1 8 0v4m-4 4v2',
    heart: 'M12 21 3.5 12A5.4 5.4 0 0 1 12 5.3 5.4 5.4 0 0 1 20.5 12Z',
    pulse: 'M1 12h5l3-7 5 14 3-7h6',
    scope: 'M5 3H3v6a5 5 0 0 0 10 0V3h-2M8 14v1a5.5 5.5 0 0 0 11 0v-3m0 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
    ear: 'M7 19C3 12 5 4 7 3c3-1 10 5 12 11m-9 1a16 16 0 0 1-1-7l5 5',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l4 2',
    pen: 'M4 20l1-5L17 3l4 4L9 19zm11-15 4 4',
    key: 'M14 12a5.6 5.6 0 1 0-2-2l-9 9v2h4v-3h3v-2Z',
    window: 'M4 3h16v17H4ZM12 3v17M4 10h16M2 21h20',
    blanket: 'M3 6h18v11H3Zm3 11v3m4-3v3m4-3v3m4-3v3M7 6v11m10-11v11M3 10h18m-18 3h18',
    paw: 'M5 16c2-3 4-6 7-6s5 3 7 6c2 5-2 6-5 5q-2-1-4 0c-3 1-7 0-5-5Z M2 9c-1-3 2-5 4-2s-2 5-4 2ZM8 6c-1-4 3-5 3-1s-3 4-3 1Zm5-1c0-4 4-3 3 1s-3 3-3-1Zm5 2c2-3 5-1 4 2s-6 1-4-2Z'
  };
  function icon(id) {
    return '<svg aria-hidden="true" class="hc-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
      ' stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + paths[id] + '"/></svg>';
  }
  function button(act, label, id, kind) {
    return '<button type="button" class="hc-btn hc-' + (kind || 'primary') + '" data-hc="' + act + '">' +
      (id ? icon(id) : '') + '<span>' + label + '</span></button>';
  }
  function bare(act, label, id) {
    return '<button type="button" class="hc-round" data-hc="' + act + '" aria-label="' + label + '">' + icon(id) + '</button>';
  }
  function touch(act, label, id, x, y, style) {
    return '<button type="button" class="hc-touch ' + (style || '') + '" data-hc="' + act + '" aria-label="' +
      label + '" style="left:' + x + '%;top:' + y + '%"><span>' + icon(id) + '</span></button>';
  }
  function shot(file, alt, over, cls) {
    return '<div class="hc-stage hc-shot hc-' + file + ' ' + (cls || '') + '">' +
      '<img src="art/' + file + '.webp" alt="' + alt + '" draggable="false">' + (over || '') + '</div>';
  }
  function caption(id, text) {
    return '<span class="hc-caption">' + icon(id) + text + '</span>';
  }

  // A brass latch is a separate tap target. The photo underneath is never warped.
  function carrier() {
    return '<div class="hc-stage hc-carrier">' +
      '<svg viewBox="0 0 400 320" class="hc-bag-art" aria-hidden="true">' +
      '<defs><linearGradient id="hcForest" x2="0" y2="1">' +
      '<stop stop-color="#46776b"/><stop offset=".55" stop-color="#28554f"/><stop offset="1" stop-color="#173d38"/>' +
      '</linearGradient><linearGradient id="hcHide" x2="0" y2="1">' +
      '<stop stop-color="#d49a60"/><stop offset="1" stop-color="#88442a"/></linearGradient></defs>' +
      '<ellipse cx="200" cy="285" rx="174" ry="17" fill="#67462f" opacity=".16"/>' +
      '<path d="M143 62V47q0-26 26-26h62q26 0 26 26v15" fill="none" stroke="#6e4229" stroke-width="19"/>' +
      '<path d="M143 59V47q0-26 26-26h62q26 0 26 26v12" fill="none" stroke="#bb794b" stroke-width="12"/>' +
      '<path d="M126 57h34v13h-34zm114 0h34v13h-34z" fill="#d6a15e" stroke="#936237" stroke-width="2"/>' +
      '<path d="M28 252l14-131q6-62 72-62h172q66 0 72 62l14 131q3 33-31 33H59q-34 0-31-33Z" fill="url(#hcForest)" stroke="#22423b" stroke-width="3"/>' +
      '<path d="M38 251l14-131q6-51 62-51h172q56 0 62 51l14 131q2 24-24 24H62q-26 0-24-24Z" fill="none" stroke="#ebb776" opacity=".8" stroke-width="1.4" stroke-dasharray="4 4"/>' +
      '<path d="M30 232l-2 25q-2 29 31 29h282q33 0 31-29l-2-25Z" fill="url(#hcHide)"/>' +
      '<path d="M34 239h332M45 273h310" fill="none" stroke="#f5cc8e" stroke-width="1.5" stroke-dasharray="4 4"/>' +
      '<g stroke="#112e29" stroke-width="8" stroke-linecap="round">' +
      '<path d="M62 136v12m-2 11v12m-2 11v12m280-58v12m2 11v12m2 11v12"/></g></svg>' +
      '<div class="hc-porthole"><img src="art/eyes.webp" alt="Пряник выглядывает из переноски" draggable="false">' +
      '<i></i></div><div class="hc-hinge"></div>' +
      '<span class="hc-badge" aria-hidden="true">' + icon('paw') + '</span>' +
      touch('unlock', 'Открыть защёлку переноски', 'lock', 80, 56, 'hc-brass') + '</div>';
  }

  function expired(s) {
    return timestamp(s.until) && s.until <= Date.now() && s.noteRead !== s.until;
  }

  function screen(visual, title, body, actions, note) {
    return '<div class="hc-layout"><div class="hc-figure">' + visual + '</div>' +
      '<div class="hc-copy"><h2 tabindex="-1" class="hc-title">' + title + '</h2>' +
      (body ? '<div class="hc-body">' + body + '</div>' : '') +
      '<div class="hc-actions">' + actions + '</div>' +
      (note ? '<div class="hc-note">' + note + '</div>' : '') + '</div></div>';
  }

  function closeLabel() { return session.api.away ? 'К Прянику' : 'Домой'; }
  function completed(s, key) {
    return records(s).some(function (item) { return item.story === key; });
  }
  function home(s) {
    var st = info(s);
    var at = st.lastCheck;
    var title = st.label;
    var message, action, other = '';
    if (s.visit) {
      title = story(s.visit.story) ? story(s.visit.story).title : 'Доктор Мира ждёт';
      message = s.visit.phase === 'rest' ? 'Осмотр позади. Пора устроиться поудобнее.' :
        'Продолжим с того места, где остановились.';
      action = button('resume', st.label, 'next');
    } else {
      if (st.due) {
        message = at ? 'Доктор Мира приглашает Пряника в гости. Загляните, когда будет удобно.' :
          'Доктор Мира ждёт нас в кабинете. В переноске уже лежит любимый плед.';
        action = button('start', 'Взять переноску', 'bag');
      } else {
        title = 'Всё записано';
        message = 'Последний осмотр прошёл ' + date(at) + '. Следующее приглашение появится ' +
          date(at + MONTH) + '.';
        action = button('book', 'Открыть ветпаспорт', 'book');
      }
      other = button('stories', 'Истории о самочувствии', 'pages', 'link');
    }
    return screen(shot('eyes', 'Пряник в зелёном шарфе', caption('scope', 'В гости к Мире')),
      title, message, action + other);
  }

  function storyList(s) {
    var list = Object.keys(stories).map(function (key) {
      var part = story(key);
      return button('tale-' + key, part.title + (completed(s, key) ? '<small>В ветпаспорте</small>' : ''),
        part.icon, 'option');
    }).join('');
    return screen(shot('offer', 'Пряник подставляет щёку'), 'Самочувствие',
      'Выбери историю, чтобы побыть рядом с Пряником.', list);
  }

  function storyIntro(s, key) {
    var tale = story(key);
    var done = completed(s, key);
    return screen(shot(done ? 'rub' : 'offer', 'Пряник рядом', caption(tale.icon, 'История Пряника')),
      tale.title, done ? tale.done : tale.intro,
      done ? button('book', 'Ветпаспорт', 'book') : button('start-' + key, 'Взять переноску', 'bag'),
      !done && info(s).due ? 'Заодно пройдём плановый осмотр.' : '');
  }

  function ear(v, side, x, y) {
    var label = side === 1 ? 'слева' : 'справа';
    return v.ears & side ?
      '<span class="hc-checked" style="left:' + x + '%;top:' + y + '%">' + icon('check') + '</span>' :
      touch('ear-' + side, 'Осветить ушко ' + label, 'ear', x, y);
  }

  function visit(s) {
    var v = s.visit;
    var pic, spots;
    switch (v.phase) {
      case 'door':
        return screen(carrier(), 'Уже в кабинете',
          '«Привет, ' + session.name + '! Я доктор Мира. Давай познакомимся». Открой защёлку на дверце.',
          button('unlock', 'Открыть дверцу', 'lock'));
      case 'comfort':
        pic = shot('eyes', 'Пряник смотрит на тебя',
          touch('comfort', 'Погладить щёчку', 'heart', 67, 66, 'hc-cheek'));
        return screen(pic, 'Побудь со мной',
          'Пряник выглянул из переноски. Погладь его по щеке, пока он знакомится с Мирой.',
          button('comfort', 'Я рядом', 'heart'));
      case 'ears':
        spots = ear(v, 1, 21, 26) + ear(v, 2, 65, 18);
        if (!v.ears) spots += caption('heart', 'Мур-р-р…');
        return screen(shot('rub', 'Пряник прикрыл глаза и потёрся щекой', spots),
          v.ears ? 'И второе ушко' : 'Ушки на макушке',
          v.ears ? 'Одно ушко Мира уже посмотрела. Посвети на другое.' :
            'Пряник расслабился. Помоги Мире осмотреть оба ушка. Коснись любого, чтобы посветить.',
          button('ear-' + (v.ears === 1 ? 2 : 1), v.ears ? 'Посветить на второе' : 'Посветить на ушко', 'ear'));
      case 'listen':
        return screen(shot('rub', 'Пряник спокойно сидит рядом',
          touch('beat', 'Послушать сердце Пряника', 'scope', 47, 81, 'hc-chest')),
          'Что там стучит?', 'Мира осмотрела оба ушка. Приложи стетоскоп к груди Пряника, у самого шарфа.',
          button('beat', 'Послушать сердце', 'scope'));
      case 'stamp':
        pic = shot('rub', 'Пряник прижался к стетоскопу',
          '<svg aria-hidden="true" class="hc-tube" viewBox="0 0 400 320">' +
          '<path d="M188 259Q260 344 346 280T414 177" fill="none" stroke="#21483f" stroke-width="12"/>' +
          '<circle cx="188" cy="259" r="22" stroke="#f3e1bd" stroke-width="5" fill="#427267"/></svg>' +
          '<span class="hc-sound">' + icon('pulse') + 'Тук-тук</span>');
        return screen(pic, 'Вот так моторчик!',
          '«Слышу и сердце, и мурлыканье!» Мира закончила осмотр. Осталось поставить печать в ветпаспорт.',
          button('stamp', 'Поставить печать', 'paw'));
      case 'rest':
        var part = story(v.story);
        var quiet = v.story === 'quiet';
        pic = session.api.away ? shot('rub', 'Пряник ждёт тебя') :
          shot('room', 'Пряник отдыхает в кресле', touch('rest', part.action, quiet ? 'blanket' : 'window',
            quiet ? 28 : 22, quiet ? 78 : 25));
        return screen(pic, part.title, part.ask,
          button('rest', part.action, quiet ? 'blanket' : 'window'));
    }
  }

  function endStory(key) {
    var part = story(key);
    var words = key === 'quiet' && session.api.away ?
      'Пряник отдохнул. Стоило рыбке показаться, как он тут же поймал её лапой!' : part.reply;
    return screen(shot('eyes', 'Пряник снова готов играть', caption('paw', part.title)),
      'Снова вместе', words,
      button('close', closeLabel(), 'heart') + button('book', 'Открыть ветпаспорт', 'book', 'link'));
  }

  function recordTitle(item) {
    var part = story(item.story);
    var t = item.plan ? 'Плановый осмотр' : '';
    return part ? (t ? t + ' и «' + part.title + '»' : part.title) : (t || 'Осмотр');
  }
  function entry(item, first) {
    return '<li class="hc-entry"><div class="hc-when">' + date(item.at, true) + '</div>' +
      '<h3>' + recordTitle(item) + '</h3>' +
      '<p>Мира осмотрела ушки и послушала сердце. ' +
      (item.settled && story(item.story) ? (item.away && item.story === 'quiet' ?
        'В номере Пряник поймал рыбку лапой.' : story(item.story).done) :
        first ? 'Пряник замурлыкал прямо в стетоскоп.' : 'Пряник спокойно сидел рядом.') + '</p></li>';
  }
  function passport(s) {
    var list = records(s).slice().reverse();
    var latest = list[0];
    var st = info(s);
    var visual = '<div class="hc-cover">' + icon('paw') +
      '<div>Игровой<br>ветпаспорт</div><img alt="Портрет Пряника" src="art/eyes.webp">' +
      '<strong>' + session.name + '</strong>' +
      (latest ? '<span class="hc-seal">' + icon('paw') + '<small>Осмотр</small></span>' : '') + '</div>';
    var body = latest ? '<ol class="hc-timeline">' + entry(latest, list.length === 1) + '</ol>' :
      '<p>Здесь появятся дата осмотра и запись доктора Миры.</p>';
    if (list.length > 1) {
      body += '<details class="hc-log"><summary>Прошлые визиты · ' + (list.length - 1) + '</summary>' +
        '<ol class="hc-timeline">' + list.slice(1).map(function (v, i) {
          return entry(v, i === list.length - 2);
        }).join('') + '</ol></details>';
    }
    var actions;
    if (st.until) actions = button('back', 'К записке соседки', 'back');
    else if (s.visit) actions = button('resume', s.visit.phase === 'rest' ? 'Продолжить историю' : 'Продолжить осмотр', 'next');
    else if (st.due) actions = button('start', 'Взять переноску', 'bag');
    else actions = button('close', closeLabel(), 'heart');
    return screen(visual, latest ? 'Запись доктора' : 'Ветпаспорт', body, actions,
      st.lastCheck && !st.due && !st.until ? 'Следующее приглашение — ' + date(st.lastCheck + MONTH) + '.' : '');
  }

  function selectedEnd() {
    var input = session.el.querySelector('[data-hc-date]');
    return session.hours ? Date.now() + session.hours * HOUR : (input && input.value ? Date.parse(input.value) : 0);
  }

  function updateEnd() {
    var target = session.el.querySelector('[data-hc-end]');
    if (!target) return;
    var end = selectedEnd();
    var ok = timestamp(end) > Date.now();
    var caption = ok ? 'До ' + dateTime(end) : 'Выбери дату и время в будущем.';
    if (target.textContent !== caption) target.textContent = caption;
    target.hidden = ok && !session.hours;
    session.el.querySelector('[data-hc="hire"]').disabled = !ok;
  }

  function duration() {
    var times = [[6, '6 часов'], [24, 'Сутки'], [48, '2 дня'], [168, 'Неделя']];
    var choices = times.map(function (p) {
      return '<button class="hc-time" data-hc="time-' + p[0] + '" type="button" aria-pressed="' +
        (session.hours === p[0]) + '">' + p[1] + '</button>';
    }).join('');
    return '<div class="hc-times" role="group" aria-label="Срок присмотра">' + choices + '</div>' +
      '<button class="hc-custom" type="button" data-hc="custom" aria-expanded="' + (!session.hours) + '">' +
      icon('clock') + (session.hours ? 'Выбрать дату и время' : 'Скрыть календарь') + '</button>' +
      (!session.hours ? '<input class="hc-date" data-hc-date type="datetime-local" aria-label="Присмотр до" min="' +
        localInput(Date.now()) + '" value="' + localInput(Date.now() + 24 * HOUR) + '">' : '') +
      '<div class="hc-end" data-hc-end aria-live="polite"></div>';
  }

  function sitter(s) {
    var st = info(s);
    var ended = expired(s);
    var pic = session.api.away ? shot('eyes', 'Пряник в поездке') : shot('room', 'Пряник в любимом кресле');
    var note = session.api.away ? 'Воду сменила. Слежу за порядком. Чемодан охраняет старший по усам.' :
      'Воду сменила. Кресло уступила. Сижу на табуретке.';
    var during = session.api.away ? '«За багажом следит сам Пряник. Я отвечаю за всё остальное».' :
      '«Всё под присмотром. Пряник даже разрешил мне присесть. На краешек».';
    if (st.until || ended) {
      var until = st.until ? '<div class="hc-end">До ' + dateTime(st.until) + '</div>' :
        '<div class="hc-end">Присмотр завершён ' + dateTime(s.until) + '</div>';
      var letter = '<blockquote class="hc-letter">' + (st.until ? during : '«' + note + '»') +
        '<cite>Лида, соседка</cite></blockquote>';
      var act = st.until ? button('return', 'Вернуться раньше', 'key') :
        (s.visit ? button('rejoin', 'Продолжить с Пряником', 'heart') : button('close', closeLabel(), 'heart')) +
        button('again', 'Позвать соседку снова', 'clock', 'link');
      return screen(pic, st.until ? 'С Пряником Лида' : 'С возвращением!', until + letter, act,
        st.until ? (s.visit ? 'Заботу взяла Лида. История продолжится с тобой.' :
          'Лида позаботится о еде, воде, чистоте и отдыхе.') : 'Лида оставила корм и свежую воду.');
    }
    return screen(pic, 'Позвать соседку',
      session.hours ? 'Лида накормит Пряника, сменит воду, уберёт лоток и устроит его спать. Можно вернуться раньше.' :
        'До какого времени Лида присмотрит за Пряником?',
      duration() + button('hire', 'Поручить Лиде', 'key'),
      s.visit ? 'Продолжишь историю, когда вернёшься.' : '');
  }

  function mainPage() {
    return session.mode === 'sitter' || info(session.state).until ? 'sitter' : 'home';
  }

  function render(page, focusAction) {
    var u = session;
    var s = u.state;
    var st = info(s);
    stopResponse(u);
    if (st.until && page !== 'book') page = 'sitter';
    var html;
    switch (page) {
      case 'book': html = passport(s); break;
      case 'stories': html = storyList(s); break;
      case 'intro': html = storyIntro(s, u.story); break;
      case 'visit': html = visit(s); break;
      case 'sitter': html = sitter(s); break;
      case 'end': html = endStory(u.story); break;
      default: html = home(s); break;
    }
    var prev = page !== mainPage() && !(page === 'sitter' && u.mode === 'vet');
    var title = page === 'sitter' ? 'Присмотр' : page === 'book' ? 'Ветпаспорт' :
      page === 'visit' && s.visit.phase === 'rest' ? 'После осмотра' : 'Ветклиника';
    var top = '<div class="hc-header"><div class="hc-brand">' +
      (prev ? bare('back', 'Назад', 'back') : icon(page === 'sitter' ? 'key' : 'scope')) +
      '<span>' + title + '</span></div><div class="hc-tools">' +
      (page !== 'book' && page !== 'sitter' ? bare('book', 'Ветпаспорт', 'book') : '') +
      bare('close', 'Закрыть', 'close') + '</div></div>';
    u.page = page;
    u.active = st.until;
    u.el.setAttribute('aria-label', title);
    u.el.setAttribute('data-screen', page === 'visit' ? s.visit.phase : page);
    u.el.innerHTML = '<div class="hc-shell">' + top + html + '</div>';
    updateEnd();
    var target = focusAction ? u.el.querySelector('[data-hc="' + focusAction + '"]') : null;
    if (!target) target = u.el.querySelector('.hc-title');
    target.focus({preventScroll:true});
    if (!focusAction) u.el.scrollTop = 0;
  }

  // A single real gesture from the local clip, never an idle loop. The first
  // 2.35 seconds run from the front-facing portrait to the relaxed ear pose.
  function stopResponse(u) {
    window.clearTimeout(u.hold);
    window.clearTimeout(u.deadline);
    if (u.movie) {
      u.movie.pause();
      u.movie.removeEventListener('timeupdate', u.frame);
      u.movie.removeEventListener('error', u.finish);
      u.movie.removeAttribute('src');
      if (u.movie.parentNode) u.movie.parentNode.removeChild(u.movie);
      u.movie = null;
    }
    if (u.purr) {
      u.purr.pause();
      u.purr.removeAttribute('src');
      u.purr = null;
    }
  }

  function response() {
    var u = session;
    var shot = u.el.querySelector('.hc-rub');
    if (!shot || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var video = document.createElement('video');
    u.movie = video;
    video.className = 'hc-movie';
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');
    video.poster = 'art/eyes.webp';
    u.finish = function () { if (u.movie === video) stopResponse(u); };
    u.frame = function () {
      if (u.purr && video.currentTime > 1.8) u.purr.volume = Math.max(0, 0.6 * (2.35 - video.currentTime));
      if (video.currentTime >= 2.35) u.finish();
    };
    video.addEventListener('timeupdate', u.frame);
    video.addEventListener('error', u.finish);
    shot.insertBefore(video, shot.children[1]);
    video.src = 'media/rub.mp4';
    video.play().catch(u.finish);
    if (u.api.sound && u.api.sound()) {
      u.purr = new Audio('media/purr.mp3');
      u.purr.volume = 0.35;
      u.purr.play().catch(function () {});
    }
    u.deadline = window.setTimeout(u.finish, 3600);
  }

  function beginHold(e) {
    var b = e.target.closest('.hc-cheek');
    if (!session || !b || e.isPrimary === false || e.button !== 0) return;
    if (b.setPointerCapture) b.setPointerCapture(e.pointerId);
    session.hold = window.setTimeout(function () {
      if (session && session.el.contains(b)) dispatch('comfort');
    }, 180);
  }

  function endHold() {
    if (session) window.clearTimeout(session.hold);
  }

  function playBeat() {
    var u = session;
    if (!u.api.sound || !u.api.sound()) return;
    var Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
      var ctx = u.audio || (u.audio = new Context());
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      [0, 0.17, 0.75, 0.92].forEach(function (delay, i) {
        var t = ctx.currentTime + delay;
        var osc = ctx.createOscillator(), volume = ctx.createGain();
        osc.frequency.setValueAtTime(i % 2 ? 204 : 169, t);
        osc.frequency.exponentialRampToValueAtTime(78, t + 0.13);
        volume.gain.setValueAtTime(0.0001, t);
        volume.gain.exponentialRampToValueAtTime(i % 2 ? 0.075 : 0.11, t + 0.015);
        volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        osc.connect(volume);
        volume.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    } catch (ignore) { /* Visible heartbeat remains available with audio disabled. */ }
  }

  function progress(phase) {
    session.state.visit.phase = phase;
    session.api.save();
    render('visit');
  }

  function stamp() {
    var s = session.state, v = s.visit;
    if (!v || v.phase !== 'stamp' || info(s).until) return;
    var first = !s.lastCheck && !records(s).length;
    var at = Date.now();
    if (!Array.isArray(s.records)) s.records = [];
    s.records.push({at:at, story:v.story, plan:v.plan || info(s).due, away:!!session.api.away});
    s.lastCheck = at;
    if (story(v.story)) {
      v.phase = 'rest';
      v.at = at;
    } else {
      delete s.visit;
    }
    if (first) {
      session.api.award({id:'clinic-first', title:'Первый осмотр', image:'art/rub.webp',
        text:'Доктор Мира услышала, как я мурлычу прямо в стетоскоп.'});
    }
    session.api.save();
    session.bookFrom = '';
    render('book');
  }

  function dismiss() {
    var u = session;
    if (!u) return;
    if (u.page === 'sitter' && expired(u.state)) {
      u.state.noteRead = u.state.until;
      u.api.save();
    }
    u.api.close();
  }

  function dispatch(act) {
    var u = session;
    var s = u.state;
    var st = info(s);
    var v = s.visit;
    if (act === 'close') { dismiss(); return; }
    if (act === 'back') { if (!back()) dismiss(); return; }
    if (act === 'book') {
      u.bookFrom = u.page;
      render('book');
      return;
    }
    if (act === 'return' && st.until) {
      s.until = Date.now();
      u.api.save();
      render('sitter');
      return;
    }
    if (st.until || u.active) { render('sitter'); return; }
    if (u.page === 'sitter') {
      if (act === 'custom') {
        u.hours = u.hours ? 0 : 24;
        render('sitter', 'custom');
        if (!u.hours) u.el.querySelector('[data-hc-date]').focus();
      }
      if (act.indexOf('time-') === 0) {
        u.hours = Number(act.slice(5));
        render('sitter', act);
      }
      if (act === 'hire') {
        var end = timestamp(selectedEnd());
        if (end <= Date.now()) { updateEnd(); return; }
        s.until = end;
        delete s.noteRead;
        u.api.save();
        render('sitter');
      }
      if (act === 'again' || act === 'rejoin') {
        s.noteRead = s.until;
        u.api.save();
        if (act === 'rejoin' && v) {
          u.mode = 'vet';
          render('visit');
        } else render('sitter');
      }
      return;
    }
    if (act === 'stories' && !v) { render('stories'); return; }
    if (act.indexOf('tale-') === 0 && !v) {
      u.story = act.slice(5);
      if (story(u.story)) render('intro');
      return;
    }
    if (act === 'resume' && v) { render('visit'); return; }
    if ((act === 'start' || act.indexOf('start-') === 0) && !v) {
      var key = act.slice(6);
      if (key ? !story(key) || completed(s, key) : !st.due) return;
      s.visit = {plan:st.due, story:key, ears:0, phase:'door'};
      progress('door');
      return;
    }
    if (!v || u.page !== 'visit') return;
    if (act === 'unlock' && v.phase === 'door') progress('comfort');
    else if (act === 'comfort' && v.phase === 'comfort') { progress('ears'); response(); }
    else if ((act === 'ear-1' || act === 'ear-2') && v.phase === 'ears') {
      v.ears |= Number(act.slice(4));
      progress(v.ears === 3 ? 'listen' : 'ears');
    } else if (act === 'beat' && v.phase === 'listen') {
      playBeat();
      progress('stamp');
    } else if (act === 'stamp') stamp();
    else if (act === 'rest' && v.phase === 'rest') {
      var record = records(s).filter(function (item) { return item.at === v.at && item.story === v.story; })[0];
      if (record) {
        record.settled = true;
        record.away = !!u.api.away;
      }
      u.story = v.story;
      delete s.visit;
      u.api.save();
      render('end');
    }
  }

  function click(e) {
    var button = e.target.closest('button[data-hc]');
    if (!button || !session || !session.el.contains(button) || button.disabled) return;
    e.stopPropagation();
    dispatch(button.getAttribute('data-hc'));
  }

  function back() {
    var u = session;
    if (!u) return false;
    if (u.page === 'sitter' || u.page === 'home') return false;
    if (u.page === 'book' && u.bookFrom && (u.bookFrom !== 'visit' || u.state.visit)) {
      var prev = u.bookFrom;
      u.bookFrom = '';
      render(prev);
    } else if (u.page === 'intro') render('stories');
    else render(mainPage());
    return true;
  }

  function keydown(e) {
    if (!session) return;
    if (e.key === 'Escape' && e.target.tagName !== 'INPUT') {
      e.preventDefault();
      e.stopPropagation();
      if (!back()) dismiss();
    } else if (e.key === 'Tab') {
      var focusable = session.el.querySelectorAll('button:not([disabled]),input,summary');
      if (!focusable.length) return;
      var first = focusable[0], last = focusable[focusable.length - 1];
      if ((e.shiftKey && (e.target === first || e.target.tagName === 'H2')) ||
          (!e.shiftKey && e.target === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  }

  function refresh() {
    var u = session;
    if (!u) return;
    if (document.hidden) stopResponse(u);
    if (u.active !== info(u.state).until) render('sitter');
    else if (u.page === 'sitter') updateEnd();
  }

  function close() {
    var u = session;
    if (!u) return;
    session = null;
    stopResponse(u);
    window.clearInterval(u.timer);
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('pageshow', refresh);
    u.el.removeEventListener('pointerdown', beginHold);
    u.el.removeEventListener('pointerup', endHold);
    u.el.removeEventListener('pointercancel', endHold);
    u.el.removeEventListener('click', click);
    u.el.removeEventListener('keydown', keydown);
    u.el.removeEventListener('input', updateEnd);
    u.el.removeEventListener('change', updateEnd);
    if (u.audio && u.audio.state !== 'closed') u.audio.close().catch(function () {});
    if (u.el.parentNode) u.el.parentNode.removeChild(u.el);
    if (u.origin && document.contains(u.origin)) u.origin.focus({preventScroll:true});
  }

  function open(root, api, mode) {
    close();
    var el = document.createElement('section');
    el.className = 'hc-care';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    session = {el:el, api:api, state:api.state, mode:mode === 'sitter' ? 'sitter' : 'vet',
      origin:document.activeElement, hours:24, name:escape(api.name || 'Пряник')};
    var u = session;
    root.appendChild(el);
    el.addEventListener('pointerdown', beginHold);
    el.addEventListener('pointerup', endHold);
    el.addEventListener('pointercancel', endHold);
    el.addEventListener('click', click);
    el.addEventListener('keydown', keydown);
    el.addEventListener('input', updateEnd);
    el.addEventListener('change', updateEnd);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    u.timer = window.setInterval(refresh, 1000);
    var entrance = mainPage();
    render(entrance === 'home' && u.state.visit ? 'visit' : entrance);
  }

  window.Clinic = {open:open, close:close, back:back, info:info};
})(window, document);
