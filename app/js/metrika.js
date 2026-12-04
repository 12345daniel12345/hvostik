// Яндекс.Метрика — анонимная статистика запуска и ключевых событий (решение владельца 05.12).
// Номер счётчика создаётся в аккаунте владельца; пока COUNTER_ID = 0, модуль полностью неактивен:
// никаких внешних запросов и никаких данных приложение не отправляет.
(function (root) {
  'use strict';

  const COUNTER_ID = 114885199; // Счётчик «Хвостик» в Яндекс.Метрике владельца (создан 05.12.2026).

  function goal(name) {
    if (!COUNTER_ID || typeof root.ym !== 'function') return;
    try { root.ym(COUNTER_ID, 'reachGoal', name); } catch { /* офлайн или блокировщик — приложению всё равно */ }
  }

  function init() {
    if (!COUNTER_ID) return;
    // Очередь до загрузки tag.js — стандартный приём Метрики, но без inline-кода (CSP).
    root.ym = root.ym || function () { (root.ym.a = root.ym.a || []).push(arguments); };
    root.ym(COUNTER_ID, 'init', {
      defer: false, clickmap: false, trackLinks: false, webvisor: false,
      accurateTrackBounce: true,
    });
    const script = document.createElement('script');
    script.src = `https://mc.yandex.ru/metrika/tag.js?id=${COUNTER_ID}`;
    script.async = true;
    // Нет сети или заблокировано — статистики просто нет, приложение работает как прежде.
    script.onerror = () => {};
    document.head.append(script);
  }

  // Имя HVMetrika, не HVMetrics: последнее занято модулем паспорта (metrics.js) — конфликт нашёл прогон 05.12.
  root.HVMetrika = { goal, init, get counterId() { return COUNTER_ID; } };
})(globalThis);
