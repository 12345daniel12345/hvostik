(function (root) {
  'use strict';

  // Живой питомец: ролики Kling на синем фоне, фон вырезается в телефоне (WebGL), моменты сменяются плавно.
  // Все ролики начинаются и заканчиваются одним опорным кадром, поэтому переход «момент → покой» без скачка.
  const CLIPS = {
    cat: {
      idle: 'video/cat/idle.mp4',
      talk: 'video/cat/hello.mp4',
      pet: 'video/cat/pet.mp4',
      eat: 'video/cat/eat.mp4',
      joy: 'video/cat/joy.mp4',
    },
    dog: {
      idle: 'video/dog/idle.mp4',
      talk: 'video/dog/hello.mp4',
    },
  };
  const VERSION = '20261209-nataly1';
  // Важность момента: разговор не перебивает ласку, еду и радость.
  const RANK = { idle: 0, talk: 1, pet: 2, eat: 2, joy: 3 };
  const FADE = 220;
  // Доли кадра (540×836): центр рта по кадру разговора каждого питомца.
  const MOUTH = { cat: { x: .47, y: .45 }, dog: { x: .5, y: .46 } };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  const VERTEX = `attribute vec2 p; varying vec2 uv;
    void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
  const FRAGMENT = `precision mediump float;
    uniform sampler2D a; uniform sampler2D b; uniform float k; uniform vec2 px; varying vec2 uv;
    float cover(vec3 c) { return 1. - smoothstep(.07, .2, c.b - max(c.r, c.g)); }
    vec4 key(sampler2D t) {
      vec3 c = texture2D(t, uv).rgb;
      float al = cover(c);
      // Подрезаем полупиксельный синий ореол сжатого видео по соседям.
      float n = min(min(cover(texture2D(t, uv + vec2(px.x, 0.)).rgb), cover(texture2D(t, uv - vec2(px.x, 0.)).rgb)),
                    min(cover(texture2D(t, uv + vec2(0., px.y)).rgb), cover(texture2D(t, uv - vec2(0., px.y)).rgb)));
      al = min(al, mix(al, n, .65));
      c.b = min(c.b, (c.r + c.g) * .5);
      return vec4(c * al, al);
    }
    void main() { gl_FragColor = mix(key(a), key(b), k); }`;

  function shader(gl, type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function texture(gl) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    return t;
  }

  function supported() {
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl', { premultipliedAlpha: true }));
    } catch { return false; }
  }

  class LiveCat {
    constructor(host, species = 'cat') {
      this.host = host;
      this.species = species === 'dog' ? 'dog' : 'cat';
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'live-cat';
      this.canvas.dataset.species = this.species;
      this.canvas.width = 540;
      this.canvas.height = 836;
      host.append(this.canvas);
      const gl = this.canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
      if (!gl) throw new Error('webgl');
      this.gl = gl;
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const p = gl.getAttribLocation(program, 'p');
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(gl.getUniformLocation(program, 'a'), 0);
      gl.uniform1i(gl.getUniformLocation(program, 'b'), 1);
      gl.uniform2f(gl.getUniformLocation(program, 'px'), 1 / 540, 1 / 836);
      this.mixAt = gl.getUniformLocation(program, 'k');
      this.textures = [texture(gl), texture(gl)];
      gl.clearColor(0, 0, 0, 0);

      this.videos = {};
      for (const [kind, src] of Object.entries(CLIPS[this.species])) {
        const v = document.createElement('video');
        v.muted = true;
        v.defaultMuted = true;
        v.playsInline = true;
        v.setAttribute('playsinline', '');
        v.preload = kind === 'idle' ? 'auto' : 'none';
        v.loop = kind === 'idle';
        v.src = `${src}?v=${VERSION}`;
        if (kind !== 'idle') v.addEventListener('ended', () => { if (this.kind === kind) this.play('idle', true); });
        this.videos[kind] = v;
      }
      this.kind = 'idle';
      this.from = null;
      this.fadeStart = 0;
      this.ready = false;
      this.stopped = false;
      const idle = this.videos.idle;
      idle.addEventListener('playing', () => {
        if (this.ready) return;
        this.ready = true;
        host.classList.add('live-ready');
        // Реакции остаются ленивыми: загружаются только при вызове.
      }, { once: false });
      this.onVisibility = () => this.sync();
      document.addEventListener('visibilitychange', this.onVisibility);
      motion.addEventListener('change', this.onVisibility);
      this.sync();
      this.frame = this.frame.bind(this);
      this.raf = requestAnimationFrame(this.frame);
    }

    sync() {
      const still = document.hidden || motion.matches || this.stopped;
      const active = this.videos[this.kind];
      for (const v of Object.values(this.videos)) if (v !== active) v.pause();
      if (still) active.pause();
      else active.play().catch(() => {});
      if (motion.matches && !this.ready) {
        // «Меньше движения»: показываем неподвижного кота с первого кадра.
        active.addEventListener('loadeddata', () => { this.ready = true; this.host.classList.add('live-ready'); this.draw(1); }, { once: true });
      }
    }

    // Снятое действие в месте: заставка видна до загрузки, затем ролик на весь экран.
    // В конце питомец остаётся живым, а фон за 400 мс возвращается к портретному размытию.
    scene(src) {
      if (this.stopped || motion.matches) return false;
      const layer = this.host.parentElement;
      const url = new URL(src, document.baseURI).href;
      if (this.clip?.src.startsWith(url)) return true;
      if (this.clip) {
        const previous = this.clip;
        this.clip = null;
        previous.classList.remove('scene-on');
        layer.classList.remove('scene-playing');
        setTimeout(() => {
          previous.pause();
          previous.remove();
        }, 400);
      }
      const clip = document.createElement('video');
      clip.className = 'scene-clip scene-on';
      clip.muted = true;
      clip.defaultMuted = true;
      clip.playsInline = true;
      clip.setAttribute('playsinline', '');
      clip.preload = 'auto';
      clip.src = `${src}?v=${VERSION}`;
      clip.poster = `${src.replace('video/scenes/', 'img/scenes/').replace('.mp4', '.webp')}?v=${VERSION}`;
      this.clip = clip;
      const finish = () => {
        if (this.clip !== clip) return;
        this.clip = null;
        this.play('idle', true);
        layer.classList.remove('scene-playing');
        clip.classList.remove('scene-on');
        setTimeout(() => clip.remove(), 400);
      };
      clip.addEventListener('playing', () => layer.classList.add('scene-playing'), { once: true });
      clip.addEventListener('ended', finish);
      clip.addEventListener('error', finish);
      // Не загрузился за 6 с — остаётся живой питомец, ничего не ломается.
      setTimeout(() => { if (this.clip === clip && clip.readyState < 3) finish(); }, 6000);
      layer.append(clip);
      clip.play().catch(finish);
      return true;
    }

    play(kind, force = false) {
      if (!this.videos[kind] || this.stopped || motion.matches) return false;
      if (this.clip && kind !== 'idle') return false;
      if (kind === this.kind && kind !== 'idle') return false;
      if (!force && RANK[kind] < RANK[this.kind] && kind !== 'idle') return false;
      const next = this.videos[kind];
      const previous = this.videos[this.kind];
      this.from = previous;
      this.kind = kind;
      this.fadeStart = performance.now();
      next.preload = 'auto';
      next.currentTime = 0;
      next.play().catch(() => {});
      setTimeout(() => { if (this.from === previous) { previous.pause(); this.from = null; } }, FADE + 60);
      return true;
    }

    upload(unit, video) {
      if (!video || video.readyState < 2) return false;
      const gl = this.gl;
      gl.activeTexture(unit ? gl.TEXTURE1 : gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      return true;
    }

    draw(k) {
      const gl = this.gl;
      gl.viewport(0, 0, 540, 836);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(this.mixAt, k);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    frame(now) {
      if (this.stopped) return;
      this.raf = requestAnimationFrame(this.frame);
      if (document.hidden) return;
      const current = this.videos[this.kind];
      const fading = this.from && now - this.fadeStart < FADE;
      // Ролик 24 кадра/с: перерисовываем только новый кадр — меньше нагрев и расход батареи.
      if (!fading && current.currentTime === this.shown && current.readyState >= 2) return;
      this.shown = fading ? -1 : current.currentTime;
      // Пока новый ролик не дал кадр, держим прежний — никаких чёрных вспышек.
      if (!this.upload(1, current)) {
        if (this.from) this.upload(0, this.from);
        this.draw(0);
        return;
      }
      if (fading) {
        this.upload(0, this.from);
        this.draw(Math.min(1, (now - this.fadeStart) / FADE));
      } else this.draw(1);
    }

    mouth() {
      const r = this.canvas.getBoundingClientRect();
      const point = MOUTH[this.species];
      return { x: r.left + r.width * point.x, y: r.top + r.height * point.y };
    }

    destroy() {
      this.stopped = true;
      this.clip?.pause();
      this.clip = null;
      cancelAnimationFrame(this.raf);
      document.removeEventListener('visibilitychange', this.onVisibility);
      motion.removeEventListener('change', this.onVisibility);
      for (const v of Object.values(this.videos)) { v.pause(); v.removeAttribute('src'); v.load(); }
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }

  root.HVLiveCat = {
    supported,
    create(host, species) {
      if (!supported()) return null;
      try { return new LiveCat(host, species); } catch { return null; }
    },
    motion,
  };
})(globalThis);
