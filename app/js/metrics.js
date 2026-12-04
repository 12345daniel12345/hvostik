(function (root) {
  'use strict';

  const KEY = 'hvostik.v1.metrics';
  const LAST_DAY = 'hvostik.v1.last-active-day';
  const dayKey = (time) => new Date(time).toLocaleDateString('sv-SE');

  function read(storage) {
    try {
      const events = JSON.parse(storage.getItem(KEY) ?? '[]');
      return Array.isArray(events) ? events : [];
    } catch {
      return [];
    }
  }

  function record(type, cityId, now = Date.now(), storage = root.localStorage) {
    const key = type === 'return-next-day' ? `${type}:${dayKey(now)}` : `${type}:${cityId ?? ''}`;
    const events = read(storage);
    if (events.some((event) => event.key === key)) return null;
    const event = { key, type, at: now };
    if (cityId) event.cityId = cityId;
    try {
      storage.setItem(KEY, JSON.stringify([event].concat(events).slice(0, 100)));
    } catch {}
    return event;
  }

  function visit(now = Date.now(), storage = root.localStorage) {
    try {
      const day = dayKey(now);
      const previous = storage.getItem(LAST_DAY);
      storage.setItem(LAST_DAY, day);
      return previous && previous !== day ? record('return-next-day', null, now, storage) : null;
    } catch {
      return null;
    }
  }

  function summary(storage = root.localStorage) {
    const events = read(storage);
    return {
      'city-complete': events.filter((event) => event.type === 'city-complete').length,
      'quiz-complete': events.filter((event) => event.type === 'quiz-complete').length,
      'return-next-day': events.filter((event) => event.type === 'return-next-day').length,
    };
  }

  const api = { record, visit, summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HVMetrics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
