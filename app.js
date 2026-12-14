/* Dink Game Dashboard — Worlds Dallas 2026
   Data: player tracking workbook (5 games). All rates computed from raw counts. */

const GAMES = [
  { id: 1, balls: { total: 155, y: 95, e: 60 }, serve: { att: 10, made: 10 },
    fh: { att: 27, made: 20, attackable: 2, net: 5 }, bh: { att: 23, made: 21, attackable: 0, net: 2 } },
  { id: 2, balls: { total: 334, y: 167, e: 167 }, serve: null,
    fh: { att: 58, made: 42, attackable: 14, net: 2 }, bh: { att: 24, made: 21, attackable: 2, net: 1 } },
  { id: 3, balls: { total: 212, y: 116, e: 96 }, serve: null,
    fh: { att: 25, made: 17, attackable: 5, net: 3 }, bh: { att: 1, made: 1, attackable: 0, net: 0 } },
  { id: 4, balls: { total: 153, y: 77, e: 76 }, serve: null,
    fh: { att: 10, made: 5, attackable: 4, net: 1 }, bh: { att: 2, made: 1, attackable: 1, net: 0 } },
  { id: 5, balls: { total: 167, y: 95, e: 72 }, serve: { att: 16, made: 16 },
    fh: { att: 32, made: 27, attackable: 5, net: 0 }, bh: { att: 12, made: 12, attackable: 0, net: 0 } },
];

const COLORS = {
  accent: '#1B7A74', accentInk: '#135E59', lightTeal: '#9DBDB9',
  sand: '#C9BFA4', problem: '#B2543B', mutedBar: '#C6CBC3', line: '#E2E3DB', ink: '#0F1E1D',
};

const state = { game: 'all' };
const SVGNS = 'http://www.w3.org/2000/svg';

const pct = (a, b) => (b ? (a / b) * 100 : 0);
const one = (v) => v.toFixed(1);

function gameById(id) { return GAMES.find((g) => g.id === id); }

/* Aggregate a scope ('all' or a game id) from raw counts */
function scope(id) {
  const games = id === 'all' ? GAMES : [gameById(id)];
  const dinkBlock = (side) => ({
    att: games.reduce((s, g) => s + g[side].att, 0),
    made: games.reduce((s, g) => s + g[side].made, 0),
    attackable: games.reduce((s, g) => s + g[side].attackable, 0),
    net: games.reduce((s, g) => s + g[side].net, 0),
  });
  const fh = dinkBlock('fh');
  const bh = dinkBlock('bh');
  const trackedServes = games.filter((g) => g.serve);
  return {
    games,
    balls: {
      total: games.reduce((sum, g) => sum + g.balls.total, 0),
      y: games.reduce((sum, g) => sum + g.balls.y, 0),
      e: games.reduce((sum, g) => sum + g.balls.e, 0),
    },
    fh, bh,
    dinks: { att: fh.att + bh.att, made: fh.made + bh.made },
    attackable: fh.attackable + bh.attackable,
    net: fh.net + bh.net,
    serve: trackedServes.length
      ? {
          att: trackedServes.reduce((s, g) => s + g.serve.att, 0),
          made: trackedServes.reduce((s, g) => s + g.serve.made, 0),
          tracked: trackedServes.length,
        }
      : null,
  };
}

const POOLED = scope('all');
const POOLED_SUCCESS = pct(POOLED.dinks.made, POOLED.dinks.att);
const POOLED_ATTACKABLE = pct(POOLED.attackable, POOLED.attackable + POOLED.net);

/* ---------------- svg helpers ---------------- */
function svgEl(tag, attrs = {}, text) {
  const el = document.createElementNS(SVGNS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  if (text != null) el.textContent = text;
  return el;
}
function makeSvg(w, h) {
  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img' });
  return svg;
}
function text(x, y, str, cls, extra = {}) {
  return svgEl('text', { x, y, class: cls, ...extra }, str);
}

/* ---------------- tooltip ---------------- */
const tip = document.getElementById('tip');
function bindTip(el, html) {
  el.addEventListener('mousemove', (e) => {
    tip.innerHTML = html;
    tip.style.left = `${e.clientX}px`;
    tip.style.top = `${e.clientY}px`;
    tip.classList.add('on');
  });
  el.addEventListener('mouseleave', () => tip.classList.remove('on'));
  el.addEventListener('focus', () => tip.classList.remove('on'));
}

/* ---------------- filters ---------------- */
function renderChips() {
  const wrap = document.getElementById('gameChips');
  wrap.innerHTML = '';
  const options = [{ id: 'all', label: 'All games' }, ...GAMES.map((g) => ({ id: g.id, label: `Game ${g.id}` }))];
  options.forEach((opt) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = opt.label;
    b.setAttribute('aria-pressed', String(state.game === opt.id));
    b.addEventListener('click', () => {
      state.game = state.game === opt.id ? 'all' : opt.id;
      render();
    });
    wrap.appendChild(b);
  });
  document.getElementById('filterState').textContent =
    state.game === 'all' ? 'Showing all five games' : `Showing Game ${state.game} only`;
}

/* ---------------- KPI cards ---------------- */
function animateValue(el, to, decimals = 1) {
  const from = Number(el.dataset.value || 0);
  el.dataset.value = String(to);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = to.toFixed(decimals);
    return;
  }
  const start = performance.now();
  const dur = 480;
  function frame(now) {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = (from + (to - from) * eased).toFixed(decimals);
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function kpiCard({ label, value, unit, decimals = 1, note, delta, deltaTone }) {
  const card = document.createElement('div');
  card.className = 'kpi';
  card.innerHTML = `
    <p class="kpi-label">${label}</p>
    <p class="kpi-value"><span class="num">0</span>${unit && value != null ? `<span class="unit">${unit}</span>` : ''}</p>
    <p class="kpi-note">${note}</p>
    <p class="kpi-delta ${deltaTone || ''}">${delta || ''}</p>`;
  const numEl = card.querySelector('.num');
  if (value == null) {
    numEl.textContent = '—';
    numEl.dataset.value = '0';
  } else {
    numEl.dataset.value = '0';
    requestAnimationFrame(() => animateValue(numEl, value, decimals));
  }
  return card;
}

function renderKpis() {
  const s = scope(state.game);
  const success = pct(s.dinks.made, s.dinks.att);
  const attackableShare = pct(s.attackable, s.attackable + s.net);
  const serveOk = s.serve ? pct(s.serve.made, s.serve.att) : null;
  const wrap = document.getElementById('kpis');
  wrap.innerHTML = '';

  const deltaSuccess = state.game === 'all' ? '' : `${success >= POOLED_SUCCESS ? '+' : '\u2212'}${one(Math.abs(success - POOLED_SUCCESS))} pts vs five games`;
  const deltaAttack = state.game === 'all' ? '' : `${attackableShare <= POOLED_ATTACKABLE ? '−' : '+'}${one(Math.abs(attackableShare - POOLED_ATTACKABLE))} pts vs five games`;

  wrap.append(
    kpiCard({
      label: 'Dink success',
      value: success, unit: '%',
      note: `${s.dinks.made} of ${s.dinks.att} dinks`,
      delta: deltaSuccess,
      deltaTone: state.game === 'all' ? '' : success >= POOLED_SUCCESS ? 'good' : 'bad',
    }),
    kpiCard({
      label: 'Dinks made',
      value: s.dinks.made, unit: '', decimals: 0,
      note: `from ${s.dinks.att} attempts`,
      delta: state.game === 'all' ? '214 tracked across the event' : `${one(pct(s.dinks.att, 214))}% of event volume`,
    }),
    kpiCard({
      label: 'Attackable misses',
      value: attackableShare, unit: '%',
      note: `${s.attackable} of ${s.attackable + s.net} unsuccessful`,
      delta: deltaAttack,
      deltaTone: state.game === 'all' ? '' : attackableShare <= POOLED_ATTACKABLE ? 'good' : 'bad',
    }),
    kpiCard({
      label: 'Serve accuracy',
      value: serveOk, unit: '%',
      note: s.serve
        ? `${s.serve.made} of ${s.serve.att} serves · ${s.serve.tracked} of 5 games`
        : 'Not tracked in this game',
      delta: s.serve
        ? (s.serve.made === s.serve.att ? 'No serves missed' : `${s.serve.att - s.serve.made} missed`)
        : 'Recorded in games 1 and 5 only',
    })
  );
}

/* ---------------- chart 1: dink success by game ---------------- */
function renderColumn() {
  const host = document.getElementById('chartColumn');
  host.innerHTML = '';
  const W = 640, H = 300, L = 46, R = 14, T = 26, B = 46;
  const plotW = W - L - R, plotH = H - T - B;
  const y = (v) => T + plotH * (1 - v / 100);
  const svg = makeSvg(W, H);

  [0, 25, 50, 75, 100].forEach((tick) => {
    svg.appendChild(svgEl('line', { x1: L, y1: y(tick), x2: W - R, y2: y(tick), class: 'grid-line' }));
    svg.appendChild(text(L - 10, y(tick) + 4, `${tick}%`, 'axis-text', { 'text-anchor': 'end' }));
  });

  svg.appendChild(svgEl('line', { x1: L, y1: y(POOLED_SUCCESS), x2: W - R, y2: y(POOLED_SUCCESS), class: 'avg-line' }));

  const band = plotW / GAMES.length;
  const barW = Math.min(58, band * 0.52);
  const selected = state.game;

  GAMES.forEach((g, i) => {
    const value = pct(g.fh.made + g.bh.made, g.fh.att + g.bh.att);
    const cx = L + band * i + band / 2;
    const top = y(value);
    const isSel = selected === g.id;
    const dimmed = selected !== 'all' && !isSel;

    const grp = svgEl('g', {
      class: 'mark-clickable' + (dimmed ? ' dim' : ''),
      tabindex: '0',
      role: 'button',
      'aria-label': `Game ${g.id}: ${one(value)} percent dink success. Filter to this game.`,
    });
    grp.appendChild(svgEl('rect', {
      x: cx - barW / 2, y: top, width: barW, height: plotH + T - top,
      rx: 2, class: 'bar',
      fill: isSel || selected === 'all' ? COLORS.accent : COLORS.mutedBar,
    }));
    grp.appendChild(text(cx, top - 8, `${one(value)}%`, 'value-text', { 'text-anchor': 'middle' }));
    grp.appendChild(text(cx, H - 20, `Game ${g.id}`, 'cat-text', { 'text-anchor': 'middle' }));
    grp.appendChild(text(cx, H - 6, `${g.fh.att + g.bh.att} dinks`, 'axis-text', { 'text-anchor': 'middle' }));
    grp.addEventListener('click', () => {
      state.game = state.game === g.id ? 'all' : g.id;
      render();
    });
    grp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); grp.dispatchEvent(new Event('click')); }
    });
    bindTip(grp, `Game ${g.id}<br>${one(value)}% success<br>${g.fh.made + g.bh.made} of ${g.fh.att + g.bh.att} dinks`);
    svg.appendChild(grp);
  });

  host.appendChild(svg);
}

/* ---------------- chart 2: forehand vs backhand ---------------- */
function renderSplit() {
  const host = document.getElementById('chartSplit');
  host.innerHTML = '';
  const s = scope(state.game);
  const W = 520, H = 354, L = 148, R = 62, T = 40, B = 52;
  const plotW = W - L - R;
  const svg = makeSvg(W, H);
  const rows = [
    { name: 'Forehand', block: s.fh, color: COLORS.lightTeal },
    { name: 'Backhand', block: s.bh, color: COLORS.accent },
  ];
  const rowH = (H - T - B) / rows.length;

  [0, 25, 50, 75, 100].forEach((tick) => {
    const x = L + plotW * (tick / 100);
    svg.appendChild(svgEl('line', { x1: x, y1: T, x2: x, y2: T + rowH * 2, class: 'grid-line' }));
    svg.appendChild(text(x, H - 16, `${tick}%`, 'axis-text', { 'text-anchor': 'middle' }));
  });

  rows.forEach((row, i) => {
    const value = pct(row.block.made, row.block.att);
    const cy = T + rowH * i + rowH / 2;
    const barH = 40;
    svg.appendChild(text(L - 14, cy - 2, row.name, 'cat-text', { 'text-anchor': 'end' }));
    svg.appendChild(text(L - 14, cy + 13, `${row.block.att} attempts`, 'axis-text', { 'text-anchor': 'end' }));
    svg.appendChild(svgEl('rect', { x: L, y: cy - barH / 2, width: plotW, height: barH, rx: 2, fill: '#F0F1EA' }));
    svg.appendChild(svgEl('rect', { x: L, y: cy - barH / 2, width: Math.max(2, plotW * (value / 100)), height: barH, rx: 2, class: 'bar', fill: row.color }));
    svg.appendChild(text(L + plotW * (value / 100) + 10, cy + 4, `${one(value)}%`, 'value-text'));
  });

  host.appendChild(svg);
  document.getElementById('splitSub').textContent =
    state.game === 'all' ? 'All games · 214 dinks' : `Game ${state.game} · ${s.dinks.att} dinks`;
}

/* ---------------- chart 3: error composition ---------------- */
function renderErrors() {
  const host = document.getElementById('chartErrors');
  host.innerHTML = '';
  const s = scope(state.game);
  const total = s.attackable + s.net;
  const W = 520, H = 326;
  const svg = makeSvg(W, H);
  const bx = 4, bw = W - 8, by = Math.round(H * 0.15), bh = Math.round(H * 0.23);

  svg.appendChild(text(4, 14, `${total} unsuccessful dinks`, 'cat-text'));
  svg.appendChild(text(W - 4, 14, 'share of misses', 'axis-text', { 'text-anchor': 'end' }));

  svg.appendChild(svgEl('rect', { x: bx, y: by, width: bw, height: bh, rx: 2, fill: '#F0F1EA' }));

  if (total > 0) {
    const aw = bw * (s.attackable / total);
    const nw = bw - aw;
    if (aw > 0) {
      svg.appendChild(svgEl('rect', { x: bx, y: by, width: aw, height: bh, rx: 2, class: 'bar', fill: COLORS.problem }));
      if (aw > 90) svg.appendChild(text(bx + 14, by + bh / 2 + 6, `${s.attackable} attackable`, 'value-text on-fill'));
    }
    if (nw > 0) {
      svg.appendChild(svgEl('rect', { x: bx + aw, y: by, width: nw, height: bh, rx: 2, class: 'bar', fill: COLORS.sand }));
      if (nw > 90) svg.appendChild(text(bx + aw + 14, by + bh / 2 + 6, `${s.net} net`, 'value-text on-fill'));
    }
  }

  const legendRows = [
    { label: 'Left the ball attackable', value: s.attackable, share: pct(s.attackable, total), color: COLORS.problem },
    { label: 'Missed in the net', value: s.net, share: pct(s.net, total), color: COLORS.sand },
  ];
  legendRows.forEach((item, i) => {
    const ly = Math.round(H * (0.55 + i * 0.15));
    svg.appendChild(svgEl('rect', { x: 4, y: ly - 12, width: 12, height: 12, rx: 3, fill: item.color }));
    svg.appendChild(text(24, ly, item.label, 'axis-text'));
    svg.appendChild(text(W - 4, ly, total ? `${item.value}  ·  ${one(item.share)}%` : '0', 'cat-text', { 'text-anchor': 'end' }));
  });
  svg.appendChild(text(4, Math.round(H * 0.95),
    total ? `${one(pct(s.attackable, total))}% of misses stayed attackable` : 'No misses in this game',
    'axis-text'));

  host.appendChild(svg);
  document.getElementById('errorSub').textContent =
    state.game === 'all' ? 'All games · 47 misses' : `Game ${state.game} · ${total} misses`;
}

/* ---------------- chart 4: ball share ---------------- */
function renderShare() {
  const host = document.getElementById('chartShare');
  host.innerHTML = '';
  const W = 620, H = 268, L = 76, R = 62, T = 14, B = 44;
  const plotW = W - L - R;
  const svg = makeSvg(W, H);
  const rowH = (H - T - B) / GAMES.length;
  const barH = 24;
  const selected = state.game;

  GAMES.forEach((g, i) => {
    const cy = T + rowH * i + rowH / 2;
    const dimmed = selected !== 'all' && selected !== g.id;
    const grp = svgEl('g', {
      class: 'mark-clickable' + (dimmed ? ' dim' : ''),
      tabindex: '0', role: 'button',
      'aria-label': `Game ${g.id}: Player Y ${one(pct(g.balls.y, g.balls.total))} percent, Player E ${one(pct(g.balls.e, g.balls.total))} percent of ${g.balls.total} balls. Filter to this game.`,
    });
    const yw = plotW * (g.balls.y / g.balls.total);
    const ew = plotW * (g.balls.e / g.balls.total);
    grp.appendChild(text(L - 12, cy + 4, `Game ${g.id}`, 'cat-text', { 'text-anchor': 'end' }));
    grp.appendChild(svgEl('rect', { x: L, y: cy - barH / 2, width: plotW, height: barH, rx: 2, fill: '#F0F1EA' }));
    grp.appendChild(svgEl('rect', { x: L, y: cy - barH / 2, width: yw, height: barH, rx: 2, class: 'bar', fill: COLORS.accent }));
    grp.appendChild(svgEl('rect', { x: L + yw, y: cy - barH / 2, width: Math.max(2, ew), height: barH, rx: 2, class: 'bar', fill: COLORS.sand }));
    if (yw > 58) grp.appendChild(text(L + 10, cy + 4, `${one(pct(g.balls.y, g.balls.total))}%`, 'value-text on-fill'));
    if (ew > 54) grp.appendChild(text(L + yw + 10, cy + 4, `${one(pct(g.balls.e, g.balls.total))}%`, 'value-text'));
    grp.appendChild(text(W - 4, cy + 4, `${g.balls.total}`, 'axis-text', { 'text-anchor': 'end' }));
    grp.addEventListener('click', () => {
      state.game = state.game === g.id ? 'all' : g.id;
      render();
    });
    grp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); grp.dispatchEvent(new Event('click')); }
    });
    bindTip(grp, `Game ${g.id} · ${g.balls.total} balls<br>Player Y ${g.balls.y} · Player E ${g.balls.e}`);
    svg.appendChild(grp);
  });

  const legendY = H - 16;
  [['Player Y', COLORS.accent, L], ['Player E', COLORS.sand, L + 132], ['Total balls', null, W - 4]].forEach(([label, color, x]) => {
    if (color) svg.appendChild(svgEl('rect', { x, y: legendY - 10, width: 10, height: 10, rx: 2, fill: color }));
    svg.appendChild(text(color ? x + 16 : x, legendY - 1, label, 'axis-text', color ? {} : { 'text-anchor': 'end' }));
  });

  host.appendChild(svg);
}

/* ---------------- table ---------------- */
function renderTable() {
  const tbody = document.querySelector('#gameTable tbody');
  tbody.innerHTML = '';
  const rows = [{ id: 'all', label: 'All five games', s: POOLED }, ...GAMES.map((g) => ({ id: g.id, label: `Game ${g.id}`, s: scope(g.id) }))];

  rows.forEach((row) => {
    const s = row.s;
    const tr = document.createElement('tr');
    tr.tabIndex = 0;
    tr.setAttribute('aria-selected', String(state.game === row.id));
    tr.innerHTML = `
      <td class="game">${row.label}</td>
      <td class="num">${s.balls.y + s.balls.e}</td>
      <td class="num">${s.balls.y} (${one(pct(s.balls.y, s.balls.y + s.balls.e))}%)</td>
      <td class="num">${s.balls.e} (${one(pct(s.balls.e, s.balls.y + s.balls.e))}%)</td>
      <td class="num">${s.dinks.att}</td>
      <td class="num">${s.dinks.made}</td>
      <td class="num">${one(pct(s.dinks.made, s.dinks.att))}%</td>
      <td class="num">${s.attackable} of ${s.attackable + s.net}</td>
      <td class="num">${s.serve ? `${s.serve.made} of ${s.serve.att}` : '—'}</td>`;
    const pick = () => {
      state.game = state.game === row.id ? 'all' : row.id;
      render();
    };
    tr.addEventListener('click', pick);
    tr.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
    });
    tbody.appendChild(tr);
  });

  document.getElementById('tableNote').textContent =
    state.game === 'all' ? 'Five games pooled' : `Filtered to game ${state.game}`;
}

/* ---------------- export ---------------- */
function exportCsv() {
  const header = ['game', 'balls_total', 'player_y_balls', 'player_e_balls', 'dink_attempts', 'dinks_made', 'dink_success_pct', 'forehand_attempts', 'forehand_made', 'backhand_attempts', 'backhand_made', 'unsuccessful_dinks', 'attackable_misses', 'net_misses', 'serves_attempted', 'serves_made'];
  const lines = [header.join(',')];
  GAMES.forEach((g) => {
    const att = g.fh.att + g.bh.att, made = g.fh.made + g.bh.made;
    lines.push([
      `Game ${g.id}`, g.balls.total, g.balls.y, g.balls.e, att, made, one(pct(made, att)),
      g.fh.att, g.fh.made, g.bh.att, g.bh.made,
      g.fh.attackable + g.fh.net + g.bh.attackable + g.bh.net,
      g.fh.attackable + g.bh.attackable, g.fh.net + g.bh.net,
      g.serve ? g.serve.att : '', g.serve ? g.serve.made : '',
    ].join(','));
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'worlds-dallas-dinks.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---------------- boot ---------------- */
function render() {
  renderChips();
  renderKpis();
  renderColumn();
  renderSplit();
  renderErrors();
  renderShare();
  renderTable();
}

document.getElementById('exportBtn').addEventListener('click', exportCsv);
render();
