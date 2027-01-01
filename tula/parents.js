'use strict';

// Keep campaign attribution when a parent opens the game. Organic search
// keeps its original referrer through the shared counter on both pages.
const attribution = new URLSearchParams(location.search);
for (const link of document.querySelectorAll('[data-play]')) {
  const game = new URL(link.href);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'yclid']) {
    if (attribution.has(key)) game.searchParams.set(key, attribution.get(key));
  }
  link.href = game.href;
  link.addEventListener('click', () => window.HVMetrika?.goal('tula_play_click'));
}
if (location.hostname === 'hvostikplay.ru') window.HVMetrika?.init();
for (const link of document.querySelectorAll('[data-store]')) {
  link.addEventListener('click', () => {
    if (typeof window.ym === 'function') window.ym(window.HVMetrika.counterId, 'extLink', link.href);
  });
}

// A shared invitation starts a new journey. Never copy location.search,
// the current player's progress or a click identifier into the invitation.
const invitation = {
  title: 'В Тулу с котом Пряником — Хвостик',
  text: 'Загляните с Пряником в музей самоваров, а вечером почитайте ему сказку. Первая поездка бесплатна, 6+.',
  url: 'https://hvostikplay.ru/tula/?utm_source=parent_share&utm_medium=referral&utm_campaign=tula_first_families&utm_content=museum_story',
};
const share = document.getElementById('share');
const copy = document.getElementById('copy');
const statusLine = document.getElementById('share-status');
const manual = document.getElementById('share-link');

function resetMessage() {
  statusLine.textContent = '';
  manual.hidden = true;
}

if (typeof navigator.share === 'function') {
  share.hidden = false;
  share.addEventListener('click', async () => {
    resetMessage();
    try {
      await navigator.share(invitation);
    } catch (error) {
      if (error.name !== 'AbortError') {
        statusLine.textContent = 'Меню недоступно. Нажмите «Скопировать ссылку».';
      }
    }
  });
}

copy.addEventListener('click', async () => {
  resetMessage();
  try {
    await navigator.clipboard.writeText(invitation.url);
    statusLine.textContent = 'Ссылка скопирована.';
  } catch {
    manual.value = invitation.url;
    manual.hidden = false;
    manual.focus();
    manual.select();
    statusLine.textContent = 'Выделенную ссылку можно скопировать вручную.';
  }
});
document.getElementById('send').hidden = false;
