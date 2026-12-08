window.HVRouteMap = (() => {
  'use strict';

  const map = window.HVMap;
  const terrain = window.HVMapTerrain;
  const H = window.Hvostik;
  const towns = new Map(terrain.towns.map((town) => [town.id, town]));
  const corridor = terrain.stopIds;
  const junction = corridor.indexOf('moscow');
  const width = 300;
  const height = 286;
  const worldSize = 256 * 2 ** terrain.zoom;
  const labelOffsets = {
    tula: [11, 4, 'start'],
    alexandrov: [10, 4, 'start'],
    serpukhov: [-10, 4, 'end'],
    moscow: [-12, 4, 'end'],
    'sergiev-posad': [-10, 4, 'end'],
    pereslavl: [-10, -2, 'end'],
    rostov: [10, 4, 'start'],
    yaroslavl: [-10, -6, 'end'],
  };

  function project(lon, lat) {
    const x = (lon + 180) / 360 * worldSize - terrain.origin[0];
    const y = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * worldSize - terrain.origin[1];
    return { x, y };
  }

  function frame(points) {
    const xs = points.map(({ x }) => x);
    const ys = points.map(({ y }) => y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    // Поля: сверху место для маркера с Пряником, по бокам — для подписей станций.
    const scale = Math.min((width - 130) / Math.max(1, maxX - minX), (height - 70) / Math.max(1, maxY - minY));
    const x = width / 2 - (minX + maxX) / 2 * scale;
    const y = height / 2 + 10 - (minY + maxY) / 2 * scale;
    return { scale, x, y, place: (point) => ({ x: point.x * scale + x, y: point.y * scale + y }) };
  }

  const xy = (point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  const asPoints = (coordinates) => coordinates.map(([x, y]) => ({ x, y }));

  function path(coordinates, view) {
    return coordinates.map(([x, y], index) => `${index ? 'L' : 'M'}${xy(view.place({ x, y }))}`).join('');
  }

  // Зимняя подложка своей отрисовки (снег, ельник, лёд); автодорог и чужих подписей на ней нет.
  function geography(view) {
    return `<g transform="translate(${view.x} ${view.y}) scale(${view.scale})">
      <image class="map-terrain-image" href="${terrain.image ?? 'img/map/winter-rail.webp'}" x="0" y="0" width="${terrain.size[0]}" height="${terrain.size[1]}" preserveAspectRatio="none"></image>
    </g>
    <text class="map-credit" x="${width - 5}" y="${height - 5}" text-anchor="end">${terrain.attribution}</text>`;
  }

  // Города под снегом — тёплые пятна застройки (радиус в км; на z9 один пиксель ≈ 172 м).
  const townKm = { moscow: 16, tula: 7, yaroslavl: 8, serpukhov: 4, 'sergiev-posad': 4, alexandrov: 3, rostov: 3 };
  function townAreas(view, ids) {
    return ids.filter((id) => towns.has(id)).map((id) => {
      const point = view.place(project(towns.get(id).lon, towns.get(id).lat));
      const r = Math.max(5, (townKm[id] ?? 3) * 1000 / 172 * view.scale);
      return `<circle class="map-town-glow" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${(r * 1.7).toFixed(1)}"></circle>
        <circle class="map-town-area" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${r.toFixed(1)}"></circle>`;
    }).join('');
  }

  // Железная дорога как на картах: тёмная окантовка, белое полотно с чёрными шпалами-штрихами; пройденное — янтарём.
  function railLine(d, progress = true, muted = false) {
    const className = muted ? ' rail-muted' : '';
    return `<path class="rail-casing${className}" d="${d}"></path><path class="rail-base${className}" d="${d}"></path><path class="rail-ties${className}" d="${d}"></path>
      ${progress ? `<path class="route-progress" data-at-start d="${d}"></path>` : ''}`;
  }

  function mapStop(town, point, arrival, endpoint) {
    const [dx, dy, anchor] = labelOffsets[town.id];
    const name = town.id === 'pereslavl'
      ? `<tspan x="${dx}">Переславль-</tspan><tspan x="${dx}" dy="1.4em">Залесский</tspan>`
      : town.name;
    const leaderX = Math.abs(dy) < 12 ? Math.sign(dx) * 5 : Math.sign(dx) * Math.min(Math.abs(dx), 16);
    const leaderY = Math.abs(dy) < 12 ? 0 : (dy < 0 ? dy + 5 : dy - 14);
    return `<g class="map-stop${endpoint ? ' map-stop-endpoint' : ''}${town.capital ? ' map-stop-capital' : ''}" data-route-stop="${arrival}" transform="translate(${xy(point)})">
      <path class="map-stop-leader" d="M0 0 ${leaderX} ${leaderY}"></path>
      ${endpoint ? '<circle class="map-stop-goal" r="11"></circle>' : ''}
      <circle r="${town.capital ? 7.5 : endpoint ? 6 : 4.4}"></circle>
      ${town.capital ? '<path class="map-house" d="M-4.2 .4 0-3.4 4.2 .4 M-3 -.4V3.6H3V-.4"></path>' : '<path class="map-stop-check" d="M-2.2 0 -.6 1.7 2.4-1.8"></path>'}
      <text class="map-town-name" x="${dx}" y="${dy}" text-anchor="${anchor}" data-x="${dx}" data-anchor="${anchor}">${name}</text>
    </g>`;
  }

  function railRoute(fromId, toId) {
    const from = corridor.indexOf(fromId), to = corridor.indexOf(toId);
    if (from === -1 || to === -1 || from === to) return null;
    const lower = Math.min(from, to), upper = Math.max(from, to);
    const firstIndex = terrain.stopIndices[lower], lastIndex = terrain.stopIndices[upper];
    const coordinates = terrain.corridor.slice(firstIndex, lastIndex + 1);
    const stops = corridor.slice(lower, upper + 1).map((id) => towns.get(id));
    const firstProgress = terrain.stopProgress[lower], lastProgress = terrain.stopProgress[upper];
    let arrivals = terrain.stopProgress.slice(lower, upper + 1).map((value) => (value - firstProgress) / (lastProgress - firstProgress));
    if (from > to) {
      coordinates.reverse();
      stops.reverse();
      arrivals = arrivals.map((value) => 1 - value).reverse();
    }
    const distanceKm = terrain.legKm.slice(lower, upper).reduce((sum, value) => sum + value, 0);
    return { stops, coordinates, arrivals, distanceKm };
  }

  const clockText = (time) => new Date(time).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  function leftText(ms) {
    const minutes = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return minutes ? `Осталось ${h ? `${h} ч` : ''}${h && m ? ' ' : ''}${m ? `${m} мин` : ''}` : 'Подъезжаем';
  }

  // Вагон «Ласточки» тёмно-зелёный, с тёплыми окнами, над ним — кружок с Пряником из кадра фильма.
  const trainMarker = (point) => `<g class="route-marker train-marker" transform="translate(${xy(point)})">
      <g class="train-sway">
        <g class="train-car" transform="translate(0 11)"><rect x="-9" y="-3.6" width="18" height="8" rx="3"></rect>
          <rect class="train-window" x="-6.4" y="-2" width="3.2" height="2.8"></rect><rect class="train-window" x="-1.6" y="-2" width="3.2" height="2.8"></rect><rect class="train-window" x="3.2" y="-2" width="3.2" height="2.8"></rect>
          <circle class="train-wheel" cx="-5.4" cy="4.8" r="1.3"></circle><circle class="train-wheel" cx="5.4" cy="4.8" r="1.3"></circle></g>
        <circle class="pet-ring" r="9.6"></circle>
        <image href="img/map/pryanik-face.webp" x="-8.6" y="-8.6" width="17.2" height="17.2" clip-path="url(#pet-face-clip)"></image>
      </g>
    </g>`;

  // trip — поездка, times — станции с временем (Hvostik.stopTimes): одни часы с прибытием кота.
  function render(fromId, toId, cities, trip, times = []) {
    const road = railRoute(fromId, toId);
    const escape = (name) => String(name).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    if (!road) {
      const names = [fromId, toId].map((id) => cities.find((place) => place.id === id)?.name ?? stopName(id));
      return `<h2 id="sheet-title" tabindex="-1">Карта поездки</h2>
        <div class="route-meta"><span>${names.map(escape).join(' → ')}</span>
          <span class="route-percent" data-route-percent role="progressbar" aria-label="Пройдено" aria-valuenow="0">0%</span></div>
        <progress class="legacy-progress" max="1" value="0" aria-label="Ход поездки"></progress>`;
    }
    const { stops, coordinates, distanceKm } = road;
    const shares = stops.map((town, i) => times[i]?.share ?? road.arrivals[i]);
    const view = frame(asPoints(coordinates));
    const points = stops.map(({ lon, lat }) => view.place(project(lon, lat)));
    const d = path(coordinates, view);
    const heading = `${stops[0].name} → ${stops.at(-1).name}`;
    const transfer = times.find((stop, i) => i && i < times.length - 1 && stop.leaveAt > stop.at);
    return `<header class="route-header">
      <h2 id="sheet-title" tabindex="-1">${heading}</h2>
      <p class="route-left" data-route-left>${trip ? leftText(trip.arriveAt - Date.now()) : ''}</p>
      <div class="route-meta">
        <p>${trip ? `Отправление ${clockText(trip.startedAt)} · прибытие ≈ ${clockText(trip.arriveAt)}` : ''}
          <span>≈ ${Math.round(distanceKm)} км по железной дороге${transfer ? ' · пересадка в Москве' : ''}</span></p>
      </div>
    </header>
    <div class="route-map-frame">
      <svg class="route-map route-map-detailed" viewBox="0 0 ${width} ${height}" role="img" aria-label="${heading}, по железной дороге">
        <defs><clipPath id="pet-face-clip"><circle r="8.6"></circle></clipPath></defs>
        ${geography(view)}
        ${townAreas(view, stops.map(({ id }) => id))}
        ${railLine(d)}
        ${stops.map((town, i) => mapStop(town, points[i], shares[i], i === 0 || i === stops.length - 1)).join('')}
        ${trainMarker(points[0])}
      </svg>
    </div>
    <div class="route-details">
      <ol class="route-timetable" role="list" aria-label="Станции и время">
        ${stops.map((town, i) => {
          const stop = times[i];
          const wait = stop && i && i < stops.length - 1 && stop.leaveAt > stop.at
            ? `<small>пересадка на Ярославский вокзал, до ${clockText(stop.leaveAt)}</small>` : '';
          return `<li data-route-stop="${shares[i]}"><span class="stop-status" aria-hidden="true"></span>
            <span class="stop-name">${escape(town.name)}${wait}</span>${stop ? `<time>≈ ${clockText(stop.at)}</time>` : ''}<span class="sr-only stop-visited">, пройдено</span></li>`;
        }).join('')}
      </ol>
    </div>`;
  }

  function stopName(id) {
    return towns.get(id)?.name ?? 'Город';
  }

  function destinations(places, pet, selected) {
    const coordinates = terrain.corridor;
    const view = frame(asPoints(coordinates));
    const d = path(coordinates, view);
    const selectedRoad = railRoute(pet.location, selected);
    const ids = places.map(({ id }) => id);
    return `<div class="destination-map" aria-label="Карта городов первого маршрута">
      <svg class="route-map" viewBox="0 0 ${width} ${height}" aria-hidden="true">
        ${geography(view)}
        ${townAreas(view, corridor)}
        ${railLine(d, false, true)}
        ${selectedRoad ? railLine(path(selectedRoad.coordinates, view), false) : ''}
        ${places.map(({ id }) => {
          const point = view.place(project(towns.get(id).lon, towns.get(id).lat));
          const [dx, dy, anchor] = labelOffsets[id];
          const label = stopName(id);
          return `<text class="destination-name" x="${point.x + dx * 1.5}" y="${point.y + dy}" text-anchor="${anchor}">${label}</text>`;
        }).join('')}
      </svg>
      ${places.map(({ id }) => {
        const point = view.place(project(towns.get(id).lon, towns.get(id).lat));
        const here = pet.location === id;
        const done = pet.visited.includes(id);
        const mark = here ? '•' : done ? '✓' : id === H.HOME_CITY_ID ? '⌂' : '';
        return `<button type="button" class="destination-dot" data-action="city" data-id="${id}"
          aria-label="${stopName(id)}${here ? ', я здесь' : done ? ', уже были' : ''}" aria-pressed="${selected === id}"
          ${here ? 'data-here' : ''} style="--x:${point.x / width * 100}%;--y:${point.y / height * 100}%"><span>${mark}</span></button>`;
      }).join('')}
    </div>`;
  }

  function overview(places, selected) {
    return `<svg class="future-map" viewBox="0 75 1000 460" role="img" aria-label="Будущие направления">
      <path class="russia-shape" fill-rule="evenodd" d="${map.shape}"></path>
      ${places.map(({ id, name, coordinates }) => {
        const point = map.project(coordinates.lon, coordinates.lat);
        return `<circle class="future-point" cx="${point.x}" cy="${point.y}" r="9" ${selected === id ? 'data-selected' : ''}><title>${name}</title></circle>`;
      }).join('')}
    </svg>`;
  }

  // share — доля пути (где поезд по часам), left — сколько осталось до прибытия, transfer — стоит на пересадке.
  function update(container, share, { left = null, transfer = null, transferUntil = null } = {}) {
    const legacy = container.querySelector('.legacy-progress');
    if (legacy) {
      legacy.value = share;
      const percent = container.querySelector('[data-route-percent]');
      if (percent) percent.textContent = `${Math.floor(share * 100)}%`;
      return;
    }
    if (!container.querySelector('.route-progress')) return;
    const leftLine = container.querySelector('[data-route-left]');
    if (leftLine && left !== null) {
      leftLine.innerHTML = transfer
        ? `Пересадка в Москве${transferUntil ? ` · поезд в ${clockText(transferUntil)}` : ''}<small>${leftText(left)}</small>`
        : leftText(left);
    }
    const route = container.querySelector('.route-progress');
    const length = route.getTotalLength();
    route.style.strokeDasharray = `${length} ${length}`;
    route.style.strokeDashoffset = length * (1 - share);
    const point = route.getPointAtLength(length * share);
    const marker = container.querySelector('.route-marker');
    marker.setAttribute('transform', `translate(${xy(point)})`);
    marker.toggleAttribute('data-transfer', Boolean(transfer));
    for (const stop of container.querySelectorAll('.map-stop')) {
      const [sx, sy] = stop.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
      const text = stop.querySelector('.map-town-name');
      const near = Math.hypot(sx - point.x, sy - point.y) < 16;
      const x = Number(text.dataset.x);
      text.setAttribute('x', near ? -x : x);
      text.setAttribute('text-anchor', near ? (text.dataset.anchor === 'end' ? 'start' : 'end') : text.dataset.anchor);
      for (const tspan of text.querySelectorAll('tspan')) tspan.setAttribute('x', near ? -x : x);
    }
    for (const stop of container.querySelectorAll('[data-route-stop]')) {
      stop.toggleAttribute('data-passed', share >= Number(stop.dataset.routeStop) - 1e-9);
    }
  }

  return { render, destinations, overview, update, stopName };
})();
