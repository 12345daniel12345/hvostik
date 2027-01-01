// Первый кадр игры: вечером — без дневного портрета на заставке.
// Подключается до заставки, поэтому отдельный маленький файл.
(function () {
  'use strict';
  document.documentElement.classList.add('has-day');
  try {
    var home = JSON.parse(localStorage.getItem('hvostik.game.20'));
    if (home && (home.scene || Date.now() - home.evening < 3 * 3600000)) document.documentElement.classList.add('at-evening');
  } catch (error) {}
})();
