// Игра приходит по сети, а не лежит в телефоне: честно показываем, сколько осталось, и не даём сцене зависнуть.
(function (g) {
  'use strict';
  // ---------- Первый экран ----------
  const label = document.querySelector('#loading span'), parts = [...document.querySelectorAll('[data-texture]')];
  let ready = 0;
  const show = () => { if (label.isConnected) label.textContent = 'Открываем дверь… ' + Math.min(99, Math.round(ready / (parts.length + 1) * 100)) + ' %'; };
  parts.forEach(i => ['load', 'error'].forEach(n => i.addEventListener(n, () => { ready++; show(); }, {once: true})));

  // ---------- Ролик не догрузился ----------
  let boarding = false, share = 0;
  const note = document.createElement('div');
  note.id = 'hv-wait'; note.setAttribute('role', 'status'); note.hidden = true;
  (document.querySelector('main') || document.body).appendChild(note);
  let late = 0;
  function wait(text) { clearTimeout(late); if (!text) { note.hidden = true; return; } late = setTimeout(() => { note.textContent = text; note.hidden = false; }, 1200); }
  const film = e => e.target instanceof HTMLVideoElement && e.target.closest('.d-box') && !e.target.paused;
  document.addEventListener('waiting', e => { if (!boarding && film(e)) wait('Ещё немного, картинка догружается…'); }, true);
  ['playing', 'pause', 'emptied', 'error', 'ended'].forEach(n => document.addEventListener(n, e => { if (!boarding && e.target instanceof HTMLVideoElement) wait(''); }, true));

  // ---------- Большие файлы: сколько пришло ----------
  const MB = n => Math.round(n / 1e6);
  async function pull(url, step) {
    const r = await fetch(url);
    if (!r.ok) throw Error(url + ' ' + r.status);
    if (!r.body || !r.body.getReader) return r.blob();
    const all = +r.headers.get('Content-Length') || 0, from = r.body.getReader(), got = [];
    let n = 0;
    for (;;) { const {done, value} = await from.read(); if (done) break; got.push(value); n += value.length; step(n, all); }
    return new Blob(got);
  }
  // Кадры вагона (33 МБ) начинаем читать со сборов. Не успели к поезду — ждём в темноте с подписью, потом едем роликом.
  const coach = () => { if (boarding) wait('Поезд подходит… ' + share + ' %'); };
  g.HvWeb = {
    frames: url => pull(url, (n, all) => { const p = all ? Math.min(99, Math.floor(n / all * 100)) : 0; if (p !== share) { share = p; if (boarding && !note.hidden) note.textContent = 'Поезд подходит… ' + p + ' %'; } }),
    board(on) { boarding = on; if (on) coach(); else wait(''); },
    // Ждём поезд, пока кадры идут: 25 секунд без единого нового процента — значит, связи нет.
    patient(load) {
      let was = share, quiet = 0;
      return new Promise((yes, no) => {
        const t = setInterval(() => { if (document.hidden) return; quiet = share === was ? quiet + 1 : 0; was = share; if (quiet >= 25) { clearInterval(t); no(Error('кадры вагона не пришли')); } }, 1000);
        load.then(v => { clearInterval(t); yes(v); }, e => { clearInterval(t); no(e); });
      });
    }
  };

  // ---------- Ушки Пряника: модель речи 46 МБ, один раз ----------
  if (g.BroadcastChannel) new BroadcastChannel('hv-ushki').onmessage = e => {
    const sheet = document.getElementById('read-sheet'), line = sheet && sheet.querySelector('.read-line');
    if (!line || sheet.dataset.mode !== 'wait') return;
    const {n, all} = e.data;
    line.textContent = n < all ? 'Пряник настраивает ушки: ' + MB(n) + ' из ' + MB(all) + ' МБ. Это один раз' : 'Почти готово. Ещё минутка…';
  };
})(window);
