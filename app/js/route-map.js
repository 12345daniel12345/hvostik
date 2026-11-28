window.HVRouteMap = (() => {
  'use strict';

  const map = window.HVMap;
  const detail = window.HVMapDetail;
  const H = window.Hvostik;
  const towns = new Map(detail?.towns.map((town) => [town.id, town]));
  const crimea = detail?.roads_named['М-2 «Крым»'] ?? [];
  const kholmogory = detail?.roads_named['М-8 «Холмогоры»'] ?? [];
  const corridor = [...crimea, ...kholmogory.slice(1)];
  const junction = corridor.indexOf('moscow');
  const width = 300;
  // Общая карта России спроецирована с центром на 105° в. д., поэтому в Центральной России север
  // смотрит вправо-вверх (~57°). Для карты маршрута разворачиваем всё севером вверх вокруг 38.5° в. д., 56° с. ш.
  const pivot = map.project(38.5, 56);
  const northTip = map.project(38.5, 57);
  const tilt = Math.atan2(northTip.x - pivot.x, pivot.y - northTip.y);
  const turn = -tilt, cosT = Math.cos(turn), sinT = Math.sin(turn);
  const turnDeg = turn * 180 / Math.PI;
  const rotate = ({ x, y }) => ({
    x: (x - pivot.x) * cosT - (y - pivot.y) * sinT + pivot.x,
    y: (x - pivot.x) * sinT + (y - pivot.y) * cosT + pivot.y,
  });
  const height = 286;
  // Подписи рек ставятся по координатам точки на реке (lon/lat), уже после разворота севером вверх.
  const riverLabels = [
    { name: 'Волга', lon: 38.9, lat: 57.95, dx: 18, dy: -6, angle: -8 },
    { name: 'Ока', lon: 38.6, lat: 54.75, dx: 6, dy: 14, angle: -20 },
  ];
  // Смещения в поле SVG оставляют место для маркера на линии и соседних подписей.
  const labelOffsets = {
    tula: [10, 4, 'start'],
    serpukhov: [-10, 4, 'end'],
    moscow: [-12, 4, 'end'],
    'sergiev-posad': [10, 4, 'start'],
    pereslavl: [-10, -2, 'end'],
    rostov: [10, 4, 'start'],
    yaroslavl: [-10, -6, 'end'],
  };
  const contextTowns = [
    { id: 'serpukhov', name: 'Серпухов', lon: 37.4195533, lat: 54.9155247, offset: [-7, 10, 'end'] },
    { id: 'kaluga', name: 'Калуга', lon: 36.2598115, lat: 54.5101087, offset: [-7, 3, 'end'] },
    { id: 'vladimir', name: 'Владимир', lon: 40.4075203, lat: 56.1288899, offset: [7, 3, 'start'] },
    { id: 'rybinsk', name: 'Рыбинск', lon: 38.8558908, lat: 58.0489536, offset: [-7, -2, 'end'] },
  ];
  const roadBadges = [
    { name: 'М-2', lon: 37.48, lat: 55.32, dx: 12, dy: 0, any: ['tula', 'serpukhov'] },
    { name: 'М-8', lon: 39.08, lat: 56.96, dx: 10, dy: 10, any: ['sergiev-posad', 'pereslavl', 'rostov', 'yaroslavl'] },
  ];

  function frame(points) {
    const xs = points.map(({ x }) => x);
    const ys = points.map(({ y }) => y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.min(width / Math.max(57, maxX - minX + 20), height / (maxY - minY + 22));
    const x = width / 2 - (minX + maxX) / 2 * scale;
    const y = height * 0.52 - (minY + maxY) / 2 * scale;
    return { scale, x, y, place: (point) => ({ x: point.x * scale + x, y: point.y * scale + y }) };
  }

  const xy = (point) => `${point.x.toFixed(3)} ${point.y.toFixed(3)}`;

  function curve(points) {
    // Каждый кубический сегмент Catmull–Rom проходит через две соседние остановки.
    const control = (anchor, from, to) => ({
      x: anchor.x + (to.x - from.x) / 6,
      y: anchor.y + (to.y - from.y) / 6,
    });
    const start = `M${xy(points[0])}`;
    const prefixes = points.slice(1).reduce((paths, end, i) => {
      const begin = points[i];
      const first = control(begin, points[i - 1] ?? begin, end);
      const second = control(end, points[i + 2] ?? end, begin);
      paths.push(`${paths.at(-1)} C${xy(first)} ${xy(second)} ${xy(end)}`);
      return paths;
    }, [start]);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const lengths = prefixes.map((d) => {
      path.setAttribute('d', d);
      return path.getTotalLength();
    });
    return { d: prefixes.at(-1), arrivals: lengths.map((length) => length / lengths.at(-1)) };
  }

  function contextLabels(view, primaryIds) {
    return contextTowns.filter(({ id }) => !primaryIds.includes(id)).map((town) => {
      const point = view.place(rotate(map.project(town.lon, town.lat)));
      const [dx, dy, anchor] = town.offset;
      return `<g class="map-context" transform="translate(${xy(point)})"><circle r="2.1"></circle><text x="${dx}" y="${dy}" text-anchor="${anchor}">${town.name}</text></g>`;
    }).join('');
  }

  function routeBadges(view, primaryIds) {
    return roadBadges.filter((badge) => badge.any.some((id) => primaryIds.includes(id))).map((badge) => {
      const point = view.place(rotate(map.project(badge.lon, badge.lat)));
      return `<g class="map-road-badge" transform="translate(${point.x + badge.dx} ${point.y + badge.dy})"><rect x="-10" y="-7" width="20" height="13" rx="3"></rect><text text-anchor="middle" y="2.5">${badge.name}</text></g>`;
    }).join('');
  }

  function geography(view, primaryIds = []) {
    return `<g class="map-geography" transform="translate(${view.x} ${view.y}) scale(${view.scale}) rotate(${turnDeg.toFixed(3)} ${pivot.x.toFixed(3)} ${pivot.y.toFixed(3)})">
      <path class="russia-shape" fill-rule="evenodd" d="${map.shape}"></path>
      ${detail.lakes.map(({ d }) => `<path class="map-lake" d="${d}"></path>`).join('')}
      <path class="map-rail" d="${detail.rail.map(({ d }) => d).join(' ')}"></path>
      ${detail.roads.map(({ type, d }) => `<path class="map-road${type === 'Major Highway' ? ' map-road-major' : ''}" d="${d}"></path>`).join('')}
      ${detail.rivers.map(({ name, d }) => `<path class="map-river${name === 'Volga' || name === 'Oka' ? ' map-river-major' : ''}" d="${d}"></path>`).join('')}
    </g>
    ${riverLabels.map(({ name, lon, lat, dx, dy, angle }) => {
      const point = view.place(rotate(map.project(lon, lat)));
      const labelX = point.x + dx, labelY = point.y + dy;
      if (labelX < 6 || labelX > width - 36 || labelY < 20 || labelY > height - 12) return '';
      return `<text class="map-river-name" transform="translate(${labelX} ${labelY}) rotate(${angle})">${name}</text>`;
    }).join('')}
    ${contextLabels(view, primaryIds)}
    ${routeBadges(view, primaryIds)}
    <text class="map-credit" x="${width - 5}" y="${height - 5}" text-anchor="end">Natural Earth · © OpenStreetMap</text>`;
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
      <circle r="${endpoint ? 5.2 : 3.4}"></circle>
      ${town.capital ? '<g class="map-home-mark" transform="translate(0 -14)"><circle r="7.5"></circle><path class="map-house" d="M-4.5 0 0-4 4.5 0 M-3.2-.8V4H3.2V-.8 M0 4V1.8"></path></g>' : ''}
      <text class="map-town-name" x="${dx}" y="${dy}" text-anchor="${anchor}">${name}</text>
    </g>`;
  }

  function roadRoute(fromId, toId) {
    const from = corridor.indexOf(fromId), to = corridor.indexOf(toId);
    if (from === -1 || to === -1 || from === to) return null;
    const lower = Math.min(from, to), upper = Math.max(from, to);
    const stops = corridor.slice(lower, upper + 1).map((id) => towns.get(id));
    if (!stops.every(Boolean)) return null;
    if (from > to) stops.reverse();
    const roads = upper <= junction ? 'по трассе М-2' : lower >= junction ? 'по трассе М-8' : 'по трассам М-2 и М-8';
    return { stops, roads };
  }

  function render(fromId, toId, cities) {
    const road = roadRoute(fromId, toId);
    if (!road) {
      const names = [fromId, toId].map((id) => cities.find((place) => place.id === id)?.name ?? stopName(id));
      const escape = (name) => name.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
      return `<h2 id="sheet-title" tabindex="-1">Карта поездки</h2>
        <div class="route-meta"><span>${names.map(escape).join(' → ')}</span>
          <span class="route-percent" data-route-percent role="progressbar" aria-label="Пройдено" aria-valuenow="0">0%</span></div>
        <progress class="legacy-progress" max="1" value="0" aria-label="Ход поездки"></progress>`;
    }
    const { stops, roads } = road;
    const km = H.routeKm(fromId, toId, cities);
    const projected = stops.map(({ lon, lat }) => rotate(map.project(lon, lat)));
    const view = frame(projected);
    const points = projected.map(view.place);
    const { d, arrivals } = curve(points);
    const heading = `${stops[0].name} → ${stops.at(-1).name}`;
    return `<header class="route-header">
      <h2 id="sheet-title" tabindex="-1">${heading}</h2>
      <div class="route-meta">
        <p>≈ ${Math.round(km)} км ${roads} <span>(между городами по прямой)</span></p>
        <span class="route-percent" data-route-percent role="progressbar" aria-label="Пройдено" aria-valuenow="0">0%</span>
      </div>
    </header>
    <div class="route-map-frame">
      <svg class="route-map route-map-detailed" viewBox="0 0 ${width} ${height}" role="img" aria-label="${heading}, ${roads}">
        ${geography(view, stops.map(({ id }) => id))}
        <path class="route-casing" d="${d}"></path>
        <path class="route-base" d="${d}"></path>
        <path class="route-progress" data-at-start d="${d}"></path>
        ${stops.map((town, i) => mapStop(town, points[i], arrivals[i], i === 0 || i === stops.length - 1)).join('')}
        <g class="route-marker map-pet" transform="translate(${xy(points[0])})">
          <circle class="map-pet-halo" r="14"></circle>
          <circle class="map-pet-disc" r="9.5"></circle>
          <path class="map-paw" d="M0-1c1.9 0 2.2 1.5 3.3 2.5C5.5 3.6 3.5 5.7 1.6 5L0 4.5l-1.6.5C-3.5 5.7-5.5 3.6-3.3 1.5-2.2.5-1.9-1 0-1Z"></path>
          <ellipse class="map-paw" cx="-4.5" cy="-1.8" rx="1.2" ry="1.6" transform="rotate(-24 -4.5 -1.8)"></ellipse>
          <ellipse class="map-paw" cx="-1.65" cy="-4.2" rx="1.2" ry="1.6"></ellipse>
          <ellipse class="map-paw" cx="1.65" cy="-4.2" rx="1.2" ry="1.6"></ellipse>
          <ellipse class="map-paw" cx="4.5" cy="-1.8" rx="1.2" ry="1.6" transform="rotate(24 4.5 -1.8)"></ellipse>
        </g>
      </svg>
    </div>
    <div class="route-details">
      <ol class="route-stops" role="list" aria-label="Остановки по маршруту">
        ${stops.map((town, i) => `<li data-route-stop="${arrivals[i]}"><span class="stop-status" aria-hidden="true"></span>${town.name}<span class="sr-only stop-visited">, пройдено</span></li>`).join('')}
      </ol>
      <p class="route-credit">Карта: Natural Earth · города: © участники OpenStreetMap</p>
    </div>`;
  }

  function stopName(id) {
    return towns.get(id)?.name ?? 'Город';
  }

  function destinations(places, pet, selected) {
    const points = corridor.map((id) => towns.get(id))
      .map(({ lon, lat }) => rotate(map.project(lon, lat)));
    const view = frame(points);
    const projected = points.map(view.place);
    const { d } = curve(projected);
    return `<div class="destination-map" aria-label="Карта городов первого маршрута">
      <svg class="route-map" viewBox="0 0 ${width} ${height}" aria-hidden="true">
        ${geography(view, places.map(({ id }) => id))}
        <path class="route-casing" d="${d}"></path><path class="route-base" d="${d}"></path>
        ${places.map(({ id }) => {
          const point = projected[corridor.indexOf(id)];
          const [dx, dy, anchor] = labelOffsets[id];
          const label = id === 'pereslavl' ? 'Переславль' : stopName(id);
          return `<text class="destination-name" x="${point.x + dx * 1.5}" y="${point.y + dy}" text-anchor="${anchor}">${label}</text>`;
        }).join('')}
      </svg>
      ${places.map(({ id }) => {
        const point = projected[corridor.indexOf(id)];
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

  function update(container, progress) {
    const percent = container.querySelector('[data-route-percent]');
    if (!percent) return;
    const rounded = Math.floor(progress * 100);
    percent.textContent = `${rounded}%`;
    percent.setAttribute('aria-valuenow', rounded);
    const legacy = container.querySelector('.legacy-progress');
    if (legacy) {
      legacy.value = progress;
      return;
    }
    const path = container.querySelector('.route-progress');
    const length = path.getTotalLength();
    path.style.strokeDasharray = `${length} ${length}`;
    path.style.strokeDashoffset = length * (1 - progress);
    const point = path.getPointAtLength(length * progress);
    container.querySelector('.route-marker').setAttribute('transform', `translate(${xy(point)})`);
    for (const stop of container.querySelectorAll('[data-route-stop]')) {
      stop.toggleAttribute('data-passed', progress >= Number(stop.dataset.routeStop));
    }
  }

  return { render, destinations, overview, update, stopName };
})();
