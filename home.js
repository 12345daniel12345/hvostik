'use strict';

// Адрес hvostikplay.ru с заставки ролика: новичка ведём на страницу Тулы, того, у кого уже есть питомец, — сразу к нему.
(() => {
  let saved = false;
  try { saved = Boolean(localStorage.getItem('hvostik.game.20') || JSON.parse(localStorage.getItem('hvostik.v1'))?.pet); } catch { /* приватный режим */ }
  const query = new URLSearchParams(location.search);
  if (!query.has('utm_source')) {
    query.set('utm_source', 'domain');
    query.set('utm_medium', 'typed');
    query.set('utm_campaign', 'home');
  }
  location.replace(`${saved ? 'app/' : 'tula/'}?${query}`);
})();
