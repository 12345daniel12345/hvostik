Life.ready(function () {
  'use strict';
  // Один вход в игру: 3D-комната, а на телефоне без ускоренной графики — та же игра в снятой комнате (room/flat.js).
  var loader = document.getElementById('loading');
  var chromium = /(?:Chrome|Chromium)\/(\d+)/.exec(navigator.userAgent);
  var classicOnly = chromium && Number(chromium[1]) < 93;
  var room = window.PryanikRoom = {open: false, ready: ready, fallback: fallback};
  var scene = document.getElementById('scene');
  var forced = /[?&]flatroom\b/.test(location.search);

  function flat() {
    if (room.flat) return;
    room.flat = true; room.open = false;
    var script = document.createElement('script');
    script.src = 'room/flat.js';
    document.body.appendChild(script);
  }

  // На программном WebGL первый кадр блокирует и обработчики кнопок, и таймер
  // запасного входа. Проверяем маленький контекст до текстур и тяжёлой сцены.
  function canRenderRoom() {
    var gl;
    try {
      var canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      var options = {failIfMajorPerformanceCaveat:true, powerPreference:'high-performance'};
      gl = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
      if (!gl) return false;
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      return !/SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(name);
    } catch (error) {
      return false;
    } finally {
      if (gl) try {
        var release = gl.getExtension('WEBGL_lose_context');
        if (release) release.loseContext();
      } catch (error) {}
    }
  }

  // 3D-комната не открылась: играем в снятой.
  function fallback() {
    if (!loader.isConnected) return;
    flat();
  }

  function ready() {
    loader.parentElement.classList.remove('room-opening');
    window.HvBack = function () {
      if (window.HvPass && window.HvPass.back()) return true;
      var dialog = document.querySelector('dialog[open]');
      if (dialog) { dialog.close(); return true; }
      return !!(window.HvDay && window.HvDay.back());
    };
  }

  if (forced || classicOnly || /Android/i.test(navigator.userAgent) && !canRenderRoom()) { flat(); return; }
  // Слабый телефон долго готовит комнату: честно говорим об этом и не бросаем ребёнка на пустом экране.
  setTimeout(function () { if (loader.isConnected && !room.flat) loader.querySelector('span').textContent = 'Ещё немного, Пряник просыпается'; }, 12000);
  setTimeout(function () { if (loader.isConnected && !room.flat && !room.reading) flat(); }, 120000);
  room.open = true;
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) location.reload();
  });
  var loaded = false;
  window.addEventListener('error', function (event) {
    if (!loaded && typeof event.filename === 'string' && /\/room\/main\.js$/.test(event.filename)) fallback();
  });
  document.querySelectorAll('[data-texture]').forEach(function (image) {
    image.src = image.dataset.texture;
  });
  var bundle = document.createElement('script');
  bundle.src = scene.dataset.roomScript;
  bundle.onerror = fallback;
  bundle.onload = function () { loaded = true; };
  document.body.appendChild(bundle);
});
