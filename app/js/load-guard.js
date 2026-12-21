'use strict';

// Сторож запуска (21.12.2026): на слабом мобильном интернете один из скриптов может не догрузиться,
// игра падает при старте и ребёнок видит чёрный экран. Если после загрузки страницы игра не отметилась
// как запущенная (window.HVReady ставит app.js в самом конце запуска), показываем понятную подсказку
// и кнопку «Обновить». Оформление — прямо здесь: стили тоже могли не догрузиться.
(() => {
  let shown = false;

  function show() {
    if (shown || window.HVReady || !document.body) return;
    shown = true;
    const box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483647;display:flex;flex-direction:column;'
      + 'align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;'
      + 'background:#181511;color:#fff0d8;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;';
    const title = document.createElement('p');
    title.textContent = 'Пряник не успел собраться в дорогу';
    title.style.cssText = 'margin:0;font-size:21px;font-weight:700;color:#f3bd7c;';
    const text = document.createElement('p');
    text.textContent = 'Похоже, интернет на секунду пропал и игра загрузилась не до конца. Обновите страницу.';
    text.style.cssText = 'margin:0;max-width:330px;color:#d2bda5;';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Обновить';
    button.style.cssText = 'margin-top:6px;min-width:200px;min-height:52px;padding:0 28px;border:0;border-radius:26px;'
      + 'background:#f3bd7c;color:#181511;font:inherit;font-weight:700;cursor:pointer;';
    button.addEventListener('click', () => location.reload());
    box.append(title, text, button);
    document.body.append(box);
    button.focus();
  }

  // Все скрипты игры подключены с defer: к DOMContentLoaded они уже выполнены (или не загрузились).
  document.addEventListener('DOMContentLoaded', () => setTimeout(show, 0));
})();
