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
    tula: [10, 4, 'start'],
    serpukhov: [-10, 4, 'end'],
    moscow: [-12, 4, 'end'],
    'sergiev-posad': [10, 4, 'start'],
    pereslavl: [-10, -2, 'end'],
    rostov: [10, 4, 'start'],
    yaroslavl: [-10, -6, 'end'],
  };
  const roadBadges = [
    { name: 'М-2', lon: 37.48, lat: 55.32, dx: 12, dy: 0, any: ['tula', 'serpukhov'] },
    { name: 'М-8', lon: 39.08, lat: 56.96, dx: 10, dy: 10, any: ['sergiev-posad', 'pereslavl', 'rostov', 'yaroslavl'] },
  ];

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
    const scale = Math.min((width - 32) / (maxX - minX), (height - 32) / (maxY - minY));
    const x = width / 2 - (minX + maxX) / 2 * scale;
    const y = height / 2 - (minY + maxY) / 2 * scale;
    return { scale, x, y, place: (point) => ({ x: point.x * scale + x, y: point.y * scale + y }) };
  }

  const xy = (point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  const asPoints = (coordinates) => coordinates.map(([x, y]) => ({ x, y }));

  function path(coordinates, view) {
    return coordinates.map(([x, y], index) => `${index ? 'L' : 'M'}${xy(view.place({ x, y }))}`).join('');
  }

  function routeBadges(view, primaryIds) {
    return roadBadges.filter((badge) => badge.any.some((id) => primaryIds.includes(id))).map((badge) => {
      const point = view.place(project(badge.lon, badge.lat));
      return `<g class="map-road-badge" transform="translate(${point.x + badge.dx} ${point.y + badge.dy})"><rect x="-10" y="-7" width="20" height="13" rx="3"></rect><text text-anchor="middle" y="2.5">${badge.name}</text></g>`;
    }).join('');
  }

  function geography(view, primaryIds) {
    return `<g transform="translate(${view.x} ${view.y}) scale(${view.scale})">
      <image class="map-terrain-image" href="img/map/central-relief.webp" x="0" y="0" width="${terrain.size[0]}" height="${terrain.size[1]}" preserveAspectRatio="none"></image>
    </g>
    ${routeBadges(view, primaryIds)}
    <text class="map-credit" x="${width - 5}" y="${height - 5}" text-anchor="end">${terrain.attribution}</text>`;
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
    const roads = upper <= junction ? 'по трассе М-2' : lower >= junction ? 'по трассе М-8' : 'по трассам М-2 и М-8';
    const distanceKm = terrain.legKm.slice(lower, upper).reduce((sum, value) => sum + value, 0);
    return { stops, roads, coordinates, arrivals, distanceKm };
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
    const { stops, roads, coordinates, arrivals, distanceKm } = road;
    const view = frame(asPoints(coordinates));
    const points = stops.map(({ lon, lat }) => view.place(project(lon, lat)));
    const d = path(coordinates, view);
    const heading = `${stops[0].name} → ${stops.at(-1).name}`;
    return `<header class="route-header">
      <h2 id="sheet-title" tabindex="-1">${heading}</h2>
      <div class="route-meta">
        <p>≈ ${Math.round(distanceKm)} км ${roads} <span>(по автомобильной дороге)</span></p>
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
    </div>`;
  }

  function stopName(id) {
    return towns.get(id)?.name ?? 'Город';
  }

  function destinations(places, pet, selected) {
    const coordinates = terrain.corridor;
    const view = frame(asPoints(coordinates));
    const d = path(coordinates, view);
    const ids = places.map(({ id }) => id);
    return `<div class="destination-map" aria-label="Карта городов первого маршрута">
      <svg class="route-map" viewBox="0 0 ${width} ${height}" aria-hidden="true">
        ${geography(view, ids)}
        <path class="route-casing" d="${d}"></path><path class="route-base" d="${d}"></path>
        ${places.map(({ id }) => {
          const point = view.place(project(towns.get(id).lon, towns.get(id).lat));
          const [dx, dy, anchor] = labelOffsets[id];
          const label = id === 'pereslavl' ? 'Переславль' : stopName(id);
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
    const route = container.querySelector('.route-progress');
    const length = route.getTotalLength();
    route.style.strokeDasharray = `${length} ${length}`;
    route.style.strokeDashoffset = length * (1 - progress);
    const point = route.getPointAtLength(length * progress);
    container.querySelector('.route-marker').setAttribute('transform', `translate(${xy(point)})`);
    for (const stop of container.querySelectorAll('[data-route-stop]')) {
      stop.toggleAttribute('data-passed', progress >= Number(stop.dataset.routeStop));
    }
  }

  return { render, destinations, overview, update, stopName };
})();
