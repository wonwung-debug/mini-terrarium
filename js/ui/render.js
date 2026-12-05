// 병 장면을 글자 그리드로 만들고 HTML로 바꾼다.
const COL = {
  glass: '#94a3b8', lid: '#a8a29e', soil: ['#a16207', '#78350f', '#57534e'],
  water: '#60a5fa', mold: '#e7e5e4', brown: '#92400e', web: '#64748b',
};
const headOf = J => J.head || 3;   // 병 위 머리 줄 수 (뚜껑·목, 온실은 지붕)

function newGrid(W, H) {
  return Array.from({ length: H }, () => Array.from({ length: W }, () => ({ ch: ' ', c: null, o: null })));
}
function gput(g, col, row, text, c, o = null) {
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ') continue;
    const R = g[row];
    if (R && R[col + i]) R[col + i] = { ch: text[i], c, o };
  }
}
// 내부 좌표 (x, r) 에 한 글자. 유리벽 밖이면 무시
function iput(J, g, x, r, ch, c, o = null) {
  if (r < 0 || r >= J.h) return;
  const [lo, hi] = bounds(J, r);
  if (x < lo || x > hi || ch === ' ') return;
  g[headOf(J) + r][x + 1] = { ch, c, o };
}
function itext(J, g, x, r, text, c, o) {
  for (let i = 0; i < text.length; i++) iput(J, g, x + i, r, text[i], c, o);
}

function drawFrame(J, js, g) {
  const W = J.w + 2, ins = J.insets, h = J.h;
  for (let r = 0; r < h; r++) {
    const i = ins[r];
    const prev = r === 0 ? (J.shoulder ? i + 1 : i) : ins[r - 1];
    let L = '|', R = '|';
    if (i < prev) { L = '/'; R = '\\'; } else if (i > prev) { L = '\\'; R = '/'; }
    gput(g, i, headOf(J) + r, L, COL.glass);
    gput(g, W - 1 - i, headOf(J) + r, R, COL.glass);
  }
  const b = ins[h - 1];
  gput(g, b, headOf(J) + h, "'" + '-'.repeat(W - 2 - 2 * b) + "'", COL.glass);

  const i0 = ins[0];
  if (J.roof) {
    // 계단식 둥근 지붕:  .-'  '-.  가 한 줄 오를 때마다 2칸씩 안으로. 맨 위는 평평한 .------.
    // 뚜껑을 열면 평평한 꼭대기가 한 칸 들린다.
    const eave = headOf(J) - 1, steps = 4;
    gput(g, 0, eave, ".-'" + '-'.repeat(W - 6) + "'-.", COL.lid);
    for (let k = 1; k < steps; k++) {
      gput(g, 2 * k, eave - k, ".-'", COL.lid);
      gput(g, W - 3 - 2 * k, eave - k, "'-.", COL.lid);
    }
    const tl = 2 * steps;
    gput(g, tl, eave - steps - (js.lidOpen ? 1 : 0), '.' + '-'.repeat(W - 2 - 2 * tl) + '.', COL.lid);
    return;
  }
  if (J.lid) {
    const ns = i0 + (i0 > 0 ? 1 : 0), ne = W - 1 - ns;
    gput(g, ns, 2, '.' + '-'.repeat(ne - ns - 1) + '.', COL.glass);
    const ls = ns + 1, len = ne - ns - 1;
    const lid = J.roof ? '/' + '='.repeat(len - 2) + '\\' : '.' + '='.repeat(len - 2) + '.';
    gput(g, ls, js.lidOpen ? 0 : 1, lid, COL.lid);
  } else {
    // 열린 병 입구: 바깥으로 살짝 말린 입술  .-      -.
    gput(g, i0 - 1, 2, '.-', COL.glass);
    gput(g, W - 1 - i0, 2, '-.', COL.glass);
  }
}

function drawSoil(J, js, g) {
  const chars = [':', ';', '#'];
  for (let k = 0; k < 3; k++) {
    const r = J.h - 3 + k;
    const [lo, hi] = bounds(J, r);
    const puddle = k === 0 && hasPuddle(js);
    for (let x = lo; x <= hi; x++) iput(J, g, x, r, puddle ? '~' : chars[k], puddle ? COL.water : COL.soil[k]);
  }
  const gr = groundRow(J);
  for (const x of js.mold) iput(J, g, x, gr, '#', COL.mold);
}

function drawMoss(state, J, js, g, p) {
  const sp = PLANT_MAP[p.sp], gr = groundRow(J);
  const brownC = sp.brownColor || COL.brown;
  p.floor.forEach((x, idx) => {
    let ch, c = sp.color;
    if (p.stage === 1) ch = sp.small[x % sp.small.length];
    else if (p.stage === 2) ch = sp.mid[x % sp.mid.length];
    else ch = sp.pattern[x % sp.pattern.length];
    const oi = sp.overAt.indexOf(x % sp.pattern.length);
    if (p.stage === 4 && oi >= 0) { ch = sp.over[oi]; c = brownC; }
    if (p.dead || idx < p.brown) c = COL.brown;
    iput(J, g, x, gr, ch, c, p.uid);
  });
  for (let k = 0; k < p.wallL; k++) { const r = gr - 1 - k; iput(J, g, bounds(J, r)[0], r, k % 2 ? 'm' : 'w', sp.color, p.uid); }
  for (let k = 0; k < p.wallR; k++) { const r = gr - 1 - k; iput(J, g, bounds(J, r)[1], r, k % 2 ? 'm' : 'w', sp.color, p.uid); }
}

function drawPlant(state, J, js, g, p) {
  const sp = PLANT_MAP[p.sp];
  if (sp.kind === 'spread') return drawMoss(state, J, js, g, p);
  const gr = groundRow(J);
  const lines = plantArt(p);
  const left = p.x - Math.floor(artWidth(lines) / 2);
  let idx = 0, overSeen = 0;
  // 꽃: 3단계에서 조건을 만족할 때만 보인다
  const bloomOn = sp.bloom && p.stage === 3 && !p.dead && sp.bloom.when(state, js);
  lines.forEach((line, i) => {
    const r = gr - 1 - (lines.length - 1 - i);
    for (let k = 0; k < line.length; k++) {
      const ch = line[k];
      if (ch === ' ') continue;
      let c = sp.color;
      const isOver = sp.kind === 'art' && p.stage === 4 && OVER_CHARS.includes(ch);
      if (isOver) {
        overSeen++;
        if (overSeen <= p.trims) { idx++; continue; }   // 잘라낸 칸
        c = sp.brownColor || COL.brown;
      } else if (sp.bloom && p.stage === 3 && sp.bloom.chars.includes(ch)) {
        if (!bloomOn && !p.dead) { idx++; continue; }   // 꽃이 아직 안 핌
        c = (sp.bloom.colors && sp.bloom.colors[ch]) || sp.bloom.color;
      } else {
        if (sp.accent && sp.accent.chars.includes(ch)) c = sp.accent.color;
        if (state.light === 0 && sp.glow && (sp.glow.all || sp.glow.chars.includes(ch))) c = sp.glow.color;
      }
      if (p.dead || idx < p.brown) c = COL.brown;
      iput(J, g, left + k, r, ch, c, p.uid);
      idx++;
    }
  });
}

function plantTop(J, p) {
  const lines = plantArt(p);
  return { x: p.x, r: groundRow(J) - lines.length };
}

function drawActors(state, J, js, g, A, tick) {
  const gr = groundRow(J);
  const C = k => CREATURES[k].color;
  const artPlants = js.plants.filter(p => PLANT_MAP[p.sp].kind !== 'spread' && !p.dead);

  if (state.light === 0) A.worm.forEach(a => itext(J, g, a.x, J.h - 3, '~s~', C('worm')));
  A.springtail.forEach((a, i) => iput(J, g, a.x, a.y, (tick + i) % 2 ? ',' : '.', C('springtail')));
  A.isopod.forEach((a, i) => {
    const s = a.curl > Date.now() ? 'o' : a.dir > 0 ? '@i' : 'i@';
    itext(J, g, a.x, a.y, s, C('isopod'), 'iso:' + i);
  });
  A.snail.forEach(a => itext(J, g, a.x, a.y, a.dir > 0 ? '_@/' : '\\@_', C('snail')));

  // 진딧물은 갈변이 있는 식물 꼭대기에, 무당벌레는 그 근처 잎에
  const host = artPlants.find(p => p.brown > 0) || artPlants[0];
  if (host) {
    const t = plantTop(J, host);
    A.aphid.forEach((a, i) => iput(J, g, t.x - 1 + (i % 3), t.r + 1 + Math.floor(i / 3), ':', C('aphid')));
    A.ladybug.forEach((a, i) => {
      const p = artPlants[(a.target + i) % artPlants.length];
      const tt = plantTop(J, p);
      iput(J, g, tt.x + (i ? 1 : -1), tt.r, 'ö', C('ladybug'));
    });
  }
  A.firefly.forEach((a, i) => iput(J, g, a.x, a.y, (tick + i) % 2 ? '*' : '·', C('firefly')));
  A.moth.forEach((a, i) => itext(J, g, a.x, a.y, (tick + i) % 2 ? '\\v/' : '/v\\', C('moth')));
  if (A.spider.length) {
    const cx = Math.floor(J.w / 2) - 2;
    itext(J, g, cx, 0, '/\\*/\\', C('spider'));
    itext(J, g, cx - 1, 1, '\\/ \\/ \\/', COL.web);
  }
}

function buildScene(state, id, A, tick) {
  const J = JARS[id], js = state.jars[id];
  const W = J.w + 2, H = headOf(J) + J.h + 1;
  const g = newGrid(W, H);
  drawFrame(J, js, g);
  drawSoil(J, js, g);
  // 이끼 → 낮은 식물 → 키 큰 식물 순서로 덮어 그림
  const order = [...js.plants].sort((a, b) => plantArt(a).length - plantArt(b).length);
  for (const p of order) if (PLANT_MAP[p.sp].kind === 'spread') drawPlant(state, J, js, g, p);
  for (const p of order) if (PLANT_MAP[p.sp].kind !== 'spread') drawPlant(state, J, js, g, p);
  drawActors(state, J, js, g, A, tick);
  return { grid: g, W, H };
}

// 줄마다 HTML 문자열 배열을 돌려준다 (바뀐 줄만 DOM에 반영하기 위해)
function sceneRows(scene) {
  const esc = c => c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c;
  return scene.grid.map(row => {
    let html = '', cur, buf = '';
    const flush = () => { if (buf) html += cur ? `<span style="color:${cur}">${buf}</span>` : buf; buf = ''; };
    for (const cell of row) {
      if (cell.c !== cur) { flush(); cur = cell.c; }
      buf += esc(cell.ch);
    }
    flush();
    return html || ' ';
  });
}

// ---------- 생물 움직임 (현실 시간 기준) ----------
const actors = {};
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

function spawnActor(J, t) {
  const gr = groundRow(J);
  const [lo, hi] = bounds(J, gr - 1);
  const a = { x: rnd(lo, hi - 2), y: gr - 1, dir: Math.random() < 0.5 ? 1 : -1, curl: 0, target: rnd(0, 5) };
  if (t === 'springtail') a.y = Math.random() < 0.5 ? gr - 1 : gr;
  if (t === 'firefly') a.y = rnd(2, Math.max(2, gr - 4));
  if (t === 'moth') a.y = rnd(1, 3);
  if (t === 'worm') a.y = J.h - 3;
  return a;
}

function syncActors(state, id) {
  const J = JARS[id], js = state.jars[id];
  const A = actors[id] || (actors[id] = {});
  for (const t of CREATURE_ORDER) {
    const arr = A[t] || (A[t] = []);
    while (arr.length < js.cr[t]) arr.push(spawnActor(J, t));
    arr.length = js.cr[t];
  }
  return A;
}

function clampActor(J, a, width) {
  const r = clamp(a.y, 0, J.h - 1);
  const [lo, hi] = bounds(J, r);
  a.y = r;
  if (a.x < lo) { a.x = lo; a.dir = 1; }
  if (a.x > hi - width + 1) { a.x = hi - width + 1; a.dir = -1; }
}

function animTick(state, id, tick) {
  const J = JARS[id], A = syncActors(state, id);
  const gr = groundRow(J);
  A.springtail.forEach(a => { if (Math.random() < 0.5) { a.x += rnd(-2, 2); a.y = Math.random() < 0.7 ? gr - 1 : gr; } clampActor(J, a, 1); });
  A.isopod.forEach(a => { if (a.curl < Date.now() && tick % 3 === 0) { if (Math.random() < 0.05) a.dir *= -1; a.x += a.dir; } clampActor(J, a, 2); });
  A.snail.forEach(a => { if (tick % 8 === 0) a.x += a.dir; clampActor(J, a, 3); });
  A.firefly.forEach(a => { a.x += rnd(-1, 1); a.y = clamp(a.y + rnd(-1, 1), 2, gr - 3); clampActor(J, a, 1); });
  A.moth.forEach(a => { a.x += rnd(-1, 1); a.y = clamp(a.y + rnd(-1, 1), 1, 4); clampActor(J, a, 3); });
  A.worm.forEach(a => { if (tick % 5 === 0) a.x += a.dir; clampActor(J, a, 3); });
  A.ladybug.forEach(a => { if (tick % 12 === 0) a.target++; });
}
