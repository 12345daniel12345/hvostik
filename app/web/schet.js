// Сколько семей пришло и докуда дошли: обезличенные события Яндекс Метрики, те же имена, что у прежней игры.
// Речь, сказки, почта и коды сюда не попадают.
(function (g) {
  'use strict';
  const M = g.HVMetrika; if (!M) return;
  if (location.hostname === 'hvostikplay.ru') M.init();
  const goal = n => { try { M.goal(n); } catch (e) {} };
  let was = null;
  const look = () => {
    const s = g.HvDay && g.HvDay.state(); if (!s) return;
    const now = {city: s.scene && s.scene.city, tula: s.trips.tula || 0, trips: ['tula', 'posad', 'volga'].reduce((n, c) => n + (s.trips[c] || 0), 0)};
    if (was) {
      if (now.city && !was.city) { goal('depart'); if (now.city === 'tula') goal('tula_adventure_start'); else goal('paid_city_activity'); }
      if (now.trips > was.trips) goal('arrive');
      if (now.tula === 1 && !was.tula) goal('first_souvenir');
    }
    was = now;
  };
  let first = false;
  try { first = !g.localStorage.getItem('hvostik.game.20'); } catch (e) {}
  const t = setInterval(() => { if (!(g.PryanikRoom && g.PryanikRoom.reading)) return; clearInterval(t); if (first) goal('launch'); look(); setInterval(look, 1000); }, 200);
  const open = g.HvPass.open; g.HvPass.open = c => { goal('pack_open'); return open(c); };
  const offer = g.PryanikReading.offer;
  g.PryanikReading.offer = o => { goal('reading_open'); const closed = o.closed; return offer(Object.assign({}, o, {closed(done, tale) { if (done) goal('reading_done'); return closed(done, tale); }})); };
})(window);
