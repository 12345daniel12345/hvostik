// Кнопка «Назад» телефона сначала закрывает окно или возвращает домой, как в приложении, и только потом уводит с сайта.
(function (g) {
  'use strict';
  let armed = false;
  const arm = () => { if (!armed) { armed = true; history.pushState({hvostik: 1}, ''); } };
  // Браузер учитывает запись только после касания.
  g.addEventListener('pointerup', arm, true);
  g.addEventListener('keyup', arm, true);
  g.addEventListener('popstate', () => {
    if (!armed) return;
    armed = false;
    if (g.HvBack && g.HvBack()) arm(); else history.back();
  });
  // Ушли со страницы: микрофон выключить сразу.
  g.addEventListener('pagehide', () => { try { g.PryanikReading.stop(); } catch (e) {} });
})(window);
