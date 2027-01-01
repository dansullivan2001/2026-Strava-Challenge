// Animated route globe / map for the dashboard. Needs d3 v7 and topojson-client.
window.RouteGlobe = (() => {
  const LAND_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json';
  const DURATION = 7000;
  let land = null, state = null;

  // Position along the route after `km`, following great circles between stops.
  function positionAt(stops, km) {
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i];
      if (km <= b.km) {
        return d3.geoInterpolate([a.lon, a.lat], [b.lon, b.lat])((km - a.km) / (b.km - a.km));
      }
    }
    const last = stops[stops.length - 1];
    return [last.lon, last.lat];
  }

  function draw() {
    const { canvas, stops, shownKm, mode, spin } = state;
    const width = canvas.parentElement.clientWidth;
    // Hidden (an individual is selected): keep the last picture rather than shrinking to nothing.
    if (!width) return;
    const height = mode === 'globe' ? Math.min(width, 460) : Math.round(width * 0.5);
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.height = height + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);

    const here = positionAt(stops, shownKm);
    // Flat map is framed on the route; the globe turns to keep the runner in view.
    const projection = mode === 'globe'
      ? d3.geoOrthographic()
          .fitExtent([[6, 6], [width - 6, height - 6]], { type: 'Sphere' })
          .rotate(spin || [-here[0], -here[1] * 0.7])
          .clipExtent([[0, 0], [width, height]])
      : d3.geoMercator().fitExtent([[30, 40], [width - 30, height - 40]],
          { type: 'MultiPoint', coordinates: stops.map(s => [s.lon, s.lat]) });
    // Zoom in so neighbouring stops have room for their names.
    if (mode === 'globe') projection.scale(projection.scale() * 1.25);
    state.projection = projection;
    const path = d3.geoPath(projection, ctx);
    const fill = (obj, colour) => { ctx.beginPath(); path(obj); ctx.fillStyle = colour; ctx.fill(); };
    const line = (coords, colour, w, dash) => {
      ctx.beginPath(); path({ type: 'LineString', coordinates: coords });
      ctx.strokeStyle = colour; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };

    fill({ type: 'Sphere' }, '#10202e');
    ctx.beginPath(); path(d3.geoGraticule10()); ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1; ctx.stroke();
    if (land) fill(land, '#33443a');

    line(stops.map(s => [s.lon, s.lat]), 'rgba(255,255,255,0.45)', 1.5, [4, 4]);
    const done = stops.filter(s => s.km <= shownKm).map(s => [s.lon, s.lat]);
    line([...done, here], '#FC4C02', 3.5);

    // A point on the far side of the globe is not drawn.
    const visible = p => mode !== 'globe' ||
      d3.geoDistance(p, projection.invert([width / 2, height / 2])) < Math.PI / 2 - 0.02;

    ctx.font = '12px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const taken = [];
    // Last reached and next stop are labelled first, so they win any overlap.
    const nextIdx = stops.findIndex(s => s.km > shownKm);
    const lastIdx = (nextIdx === -1 ? stops.length : nextIdx) - 1;
    const order = [lastIdx, nextIdx, 0, stops.length - 1, ...stops.keys()].filter(i => i >= 0);
    stops.forEach(s => {
      const p = [s.lon, s.lat];
      if (!visible(p)) return;
      const [x, y] = projection(p);
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = s.km <= shownKm ? '#FC4C02' : '#ddd'; ctx.fill();
    });
    new Set(order).forEach(i => {
      const s = stops[i], p = [s.lon, s.lat];
      if (!visible(p)) return;
      const [x, y] = projection(p);
      const text = `${s.emoji} ${s.name.replace(/^the /, '')}`;
      const w = ctx.measureText(text).width;
      const spot = [[x + 7, y - 11], [x - w - 7, y - 11], [x + 7, y + 11], [x - w - 7, y + 11]].find(([lx, ly]) =>
        lx >= 0 && lx + w <= width && !taken.some(t => lx < t[0] + t[2] && lx + w > t[0] && Math.abs(ly - t[1]) < 15));
      if (!spot) return;
      taken.push([spot[0], spot[1], w]);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(text, spot[0], spot[1]);
      ctx.fillStyle = s.km <= shownKm ? '#fff' : '#bbb'; ctx.fillText(text, spot[0], spot[1]);
    });

    // Each person, as far as they would have got alone. Close dots stack upwards.
    const placed = [];
    state.people.forEach(person => {
      const p = positionAt(stops, person.km * state.dotScale * (state.totalKm ? Math.min(1, shownKm / state.totalKm) : 1));
      if (!visible(p)) return;
      let [x, y] = projection(p);
      while (placed.some(q => Math.hypot(q[0] - x, q[1] - y) < 15)) y -= 15;
      placed.push([x, y]);
      ctx.beginPath(); ctx.arc(x, y, 8, 0, 2 * Math.PI);
      ctx.fillStyle = person.colour; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(person.letter, x, y + 0.5);
      ctx.textAlign = 'start';
      ctx.font = '12px system-ui, sans-serif';
    });

    if (visible(here)) {
      const [x, y] = projection(here);
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(252,76,2,0.35)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 2 * Math.PI);
      ctx.fillStyle = '#fff'; ctx.fill();
    }
    state.kmLabel.textContent = `${Math.round(shownKm).toLocaleString('en-GB')} km`;
  }

  function play() {
    cancelAnimationFrame(state.frame);
    state.spin = null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { state.shownKm = state.totalKm; draw(); return; }
    let start = null;
    const step = now => {
      start = start ?? now;
      const t = Math.min(1, (now - start) / DURATION);
      state.shownKm = state.totalKm * d3.easeCubicInOut(t);
      draw();
      if (t < 1) state.frame = requestAnimationFrame(step);
    };
    state.frame = requestAnimationFrame(step);
  }

  function build(container) {
    container.innerHTML = `
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
        <button class="fbtn active" data-mode="globe">Globe</button>
        <button class="fbtn" data-mode="map">Map</button>
        <button class="fbtn" data-replay>▶ Replay</button>
        <strong data-km style="margin-left:auto"></strong>
      </div>
      <canvas style="display:block;width:100%;cursor:grab" role="img" aria-label="Route from start to finish with current position"></canvas>
      <div data-legend style="display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:10px;font-size:13px"></div>`;
    const canvas = container.querySelector('canvas');
    state = { canvas, mode: 'globe', spin: null, shownKm: 0, kmLabel: container.querySelector('[data-km]') };

    container.querySelectorAll('[data-mode]').forEach(btn => btn.addEventListener('click', () => {
      state.mode = btn.dataset.mode;
      container.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b === btn));
      draw();
    }));
    container.querySelector('[data-replay]').addEventListener('click', play);

    // Drag sideways to turn the globe (vertical swipes still scroll the page).
    canvas.style.touchAction = 'pan-y';
    let from = null;
    canvas.addEventListener('pointerdown', e => {
      if (state.mode !== 'globe') return;
      cancelAnimationFrame(state.frame);
      state.shownKm = state.totalKm;
      from = [e.clientX, e.clientY, state.projection.rotate()];
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!from) return;
      const [x, y, r] = from;
      state.spin = [r[0] + (e.clientX - x) * 0.35, Math.max(-80, Math.min(80, r[1] - (e.clientY - y) * 0.35))];
      draw();
    });
    ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { from = null; }));
    // Redraws on a change of size, including when the card is shown again.
    new ResizeObserver(draw).observe(container);
  }

  function legend(box, people) {
    box.replaceChildren(...people.map(p => {
      const item = document.createElement('span');
      const dot = document.createElement('b');
      dot.textContent = `● ${p.letter} `;
      dot.style.color = p.colour;
      item.append(dot, `${p.name} ${Math.round(p.km).toLocaleString('en-GB')} km`);
      return item;
    }));
    const note = document.createElement('div');
    note.textContent = 'Each dot shows how far the group would be if all six matched that person.';
    note.style.cssText = 'width:100%;opacity:0.6;font-size:12px';
    box.append(note);
  }

  function render(container, stops, totalKm, people = [], dotScale = 1) {
    build(container);
    state.people = people;
    state.dotScale = dotScale;
    legend(container.querySelector('[data-legend]'), people);
    state.stops = stops;
    state.totalKm = Math.min(totalKm, stops[stops.length - 1].km);
    play();
    if (!land) {
      fetch(LAND_URL).then(r => r.json())
        .then(world => { land = topojson.feature(world, world.objects.land); draw(); })
        .catch(e => console.warn('Could not load the land outlines', e));
    }
  }

  return { render };
})();
