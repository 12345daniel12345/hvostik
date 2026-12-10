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
}
if (location.hostname === 'hvostikplay.ru') window.HVMetrika?.init();
