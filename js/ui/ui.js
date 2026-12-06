// 버튼, 상태창, 목록, 패널, 클릭 처리
const $ = s => document.querySelector(s);
const UI = { mode: null, seed: null, lastSpray: {}, listHtml: '', logHtml: '', hint: '', hintUntil: 0, scene: null, tick: 0 };

const activeJ = () => JARS[state.active];
const activeJs = () => state.jars[state.active];

function setMode(mode, seed = null) {
  UI.mode = mode; UI.seed = seed;
  $('#jar').classList.toggle('picking', !!mode);
  refresh();
}
function flashHint(msg) { UI.hint = msg; UI.hintUntil = Date.now() + 2500; refresh(); }

// ---------- HUD ----------
function renderHud() {
  const J = activeJ(), js = activeJs();
  setText('#btn-light', `[ 조명: ${LIGHT_NAMES[state.light]} ]`);
  const lid = $('#btn-lid');
  lid.hidden = !J.lid;
  setText(lid, `[ 뚜껑: ${js.lidOpen ? '열림' : '닫힘'} ]`);
  const trimNeeded = js.plants.some(p => needsTrim(J, p) || (!p.dead && p.brown > 0));
  const tb = $('#btn-trim');
  setText(tb, UI.mode === 'trim' ? '[ 다듬는 중 ]' : trimNeeded ? '[ 다듬기 ! ]' : '[ 다듬기 ]');
  tb.classList.toggle('active', UI.mode === 'trim');
  tb.classList.toggle('alert', trimNeeded && UI.mode !== 'trim');
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === state.speed));

  setText('#stat-humid', Math.round(js.humid) + '%');
  setText('#stat-light', state.light + '%');
  setText('#stat-org', Math.floor(state.org) + ' pt');
  const am = $('#stat-auto');
  am.hidden = !state.autoMist.owned;
  setText(am, `자동분무 ${state.autoMist.on ? 'ON' : 'OFF'}`);

  const t = fmtTime(state.minutes);
  setText('#status-jar', J.name);
  setText('#status-time', `Day ${t.day} ${t.hm}`);
  const label = jarLabel(js);
  setText('#status-state', label);
  $('#status-state').classList.toggle('ok', label === '안정됨');
  $('#status-state').classList.toggle('warn', label !== '안정됨');
  setText('#status-stability', Math.round(js.stability) + '%');

  let hint = '';
  if (UI.hintUntil > Date.now()) hint = UI.hint;
  else if (UI.mode === 'plant') hint = `${PLANT_MAP[UI.seed].name}: 병 안에서 심을 자리(열)를 클릭하세요 · Esc 취소`;
  else if (UI.mode === 'trim') hint = '다듬을 식물 칸을 클릭하세요. 한 번에 한 칸씩 잘립니다 · Esc 종료';
  else if (state.speed === 0) hint = '⏸ 시간 정지 중 · 분무, 다듬기, 심기는 할 수 있지만 식물과 습도는 변하지 않습니다';
  setText('#hint', hint);
  setText('#light-note', `조명 ${LIGHT_NAMES[state.light]} · ${LIGHT_NOTES[state.light]}`);
  $('#light-note').classList.toggle('dark', state.light === 0);
}

const LIGHT_NOTES = {
  0: '식물이 자라지 않고 지금 상태를 유지합니다. 증발이 절반으로 줄고, 안정도 85% 이상이면 반딧불이가 나타납니다. 습도가 너무 낮거나 높으면 갈변은 계속됩니다.',
  40: '음지 식물이 잘 자랍니다. 양지 식물은 빛이 부족해 성장을 멈춥니다 (죽지는 않음).',
  80: '양지 식물이 잘 자랍니다. 음지 식물도 자라지만 시간이 2배 걸립니다. 증발 1.5배.',
};

// 값이 바뀔 때만 DOM을 건드린다
function setText(el, text) {
  if (typeof el === 'string') el = $(el);
  if (el.textContent !== text) el.textContent = text;
}

// ---------- 목록 ----------
function renderList() {
  const J = activeJ(), js = activeJs();
  // 행 데이터: 표시 · 이름(+단계) · 필요 습도 · 조도 · 상태 · [삭제]
  const rows = [];
  if (!js.plants.length) rows.push({ key: 'empty', level: 'empty', nm: '아직 심은 식물이 없습니다. [ 씨앗 ]을 눌러 심어 보세요.' });
  for (const p of js.plants) {
    const sp = PLANT_MAP[p.sp];
    const s = plantStatus(state, J, js, p);
    const e = plantEnv(state, J, js, p);
    rows.push({ key: 'p' + p.uid, level: s.level, mark: s.level === 'ok' ? '*' : '!',
      nm: sp.name, stg: p.extra ? `${p.stage}단계+${p.extra}` : `${p.stage}단계`,
      hum: `${sp.hmin}~${sp.hmax}%`, humBad: e.hs !== 'ok',
      lt: sp.light === 'sun' ? '양지' : '음지', ltBad: e.lr < 1,
      st: s.text, del: p.uid });
  }
  for (const k of CREATURE_ORDER) {
    const n = js.cr[k];
    if (!n) continue;
    const c = CREATURES[k];
    let doing = c.doing;
    if (k === 'worm') doing = state.light === 0 ? '흙 위로 나옴' : '흙 속에 숨음';
    rows.push({ key: 'c' + k, level: c.bad ? 'bad' : 'ok', mark: c.bad ? '!' : '*', nm: `${c.name} x${n}`, st: doing });
  }
  if (js.mold.length) rows.push({ key: 'mold', level: 'warn', mark: '!', nm: `곰팡이 x${js.mold.length}`, st: '톡토기가 먹음' });

  // 기존 <li>를 재사용해 글자만 바꾼다 (버튼이 교체되지 않아 클릭이 씹히지 않음)
  const ul = $('#entity-list');
  const old = new Map([...ul.children].map(li => [li.dataset.key, li]));
  rows.forEach((r, i) => {
    let li = old.get(r.key);
    if (!li) {
      li = document.createElement('li');
      li.dataset.key = r.key;
      li.innerHTML = r.level === 'empty' ? '<span class="nm"></span>'
        : '<span class="mark"></span><span class="nm"><span class="name"></span> <span class="stg"></span></span>' +
          '<span class="hum"></span><span class="lt"></span><span class="st"></span>' +
          (r.del != null ? `<button data-del="${r.del}">[ 삭제 ]</button>` : '<button class="ghost" tabindex="-1" aria-hidden="true">[ 삭제 ]</button>');
    }
    old.delete(r.key);
    const cls = r.level + (r.del == null && r.level !== 'empty' ? ' cr' : '');
    if (li.className !== cls) li.className = cls;
    if (r.level === 'empty') { setText(li.querySelector('.nm'), r.nm); }
    else {
      const set = (sel, v) => setText(li.querySelector(sel), v || '');
      set('.mark', r.mark); set('.name', r.nm); set('.stg', r.stg);
      set('.hum', r.hum); set('.lt', r.lt); set('.st', r.st);
      li.querySelector('.hum').classList.toggle('off', !!r.humBad);
      li.querySelector('.lt').classList.toggle('off', !!r.ltBad);
    }
    if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
  });
  old.forEach(li => li.remove());
}

function renderLog() {
  const html = state.log.slice(0, 5).map(l => `<li><span class="dim">[${l.t}]</span> ${l.msg}</li>`).join('');
  if (html !== UI.logHtml) { UI.logHtml = html; $('#log').innerHTML = html; }
}

function renderJar() {
  const A = syncActors(state, state.active);
  UI.scene = buildScene(state, state.active, A, UI.tick);
  const rows = sceneRows(UI.scene);
  const pre = $('#jar');
  // 병이 바뀌면 줄 수가 달라지므로 줄 요소를 새로 만든다
  if (pre.children.length !== rows.length) {
    pre.innerHTML = rows.map(() => '<div></div>').join('');
    UI.jarRows = [];
  }
  rows.forEach((h, i) => {
    if (UI.jarRows[i] !== h) { UI.jarRows[i] = h; pre.children[i].innerHTML = h; }
  });
}

function refresh() {
  renderHud(); renderJar(); renderList(); renderLog();
  if (UI.panel) renderPanel();
}

// ---------- 패널 ----------
function openPanel(kind) { UI.panel = kind; $('#overlay').hidden = false; renderPanel(); }
function closePanel() { UI.panel = null; UI.panelHtml = ''; $('#overlay').hidden = true; }

function renderPanel() {
  const html = panelHTML();
  if (html !== UI.panelHtml) { UI.panelHtml = html; $('#panel').innerHTML = html; }
  const org = $('#panel-org');
  if (org) setText(org, String(Math.floor(state.org)));
}

function panelHTML() {
  const el = { innerHTML: '' };
  if (UI.panel === 'seed') {
    // 정렬: 바닥 이끼 → 식물·균류(음지) → 식물(양지), 그룹 안에서는 필요 습도가 낮은 순
    const groups = [
      { title: '바닥 이끼', f: sp => sp.kind === 'spread' },
      { title: '음지 식물', f: sp => sp.kind !== 'spread' && sp.light === 'shade' },
      { title: '양지 식물', f: sp => sp.kind !== 'spread' && sp.light === 'sun' },
    ];
    const row = sp => {
      const owned = state.owned.includes(sp.id);
      const tags = [sp.light === 'sun' ? '양지' : '음지', `습도 ${sp.hmin}~${sp.hmax}%`];
      return `<li><span class="nm">${sp.name}</span><span class="dim">${tags.join(' · ')}</span>` +
        `${sp.wet ? '<span class="warn">과습 주의</span>' : '<span></span>'}` +
        (owned ? `<button data-act="plant" data-id="${sp.id}">[ 심기 ]</button>`
               : `<button data-act="buy" data-id="${sp.id}" ${state.org < PRICE.plant ? 'disabled' : ''}>[ 구매 · 유기물 ${PRICE.plant} ]</button>`) +
        (sp.kind === 'spread' ? `<span class="pair">잘 맞는 식물: ${companions(sp)}</span>` : '') +
        (sp.bloom ? `<span class="pair">꽃: ${sp.bloom.note}</span>` : '') +
        (sp.kind === 'stem' ? '<span class="pair">줄기 식물: 다 자란 뒤에도 줄기가 계속 자라고, 다듬으면 한 칸씩 줄어요</span>' : '') + '</li>';
    };
    const lists = groups.map(g => {
      const items = PLANTS.filter(g.f).sort((a, b) => a.hmin - b.hmin || a.hmax - b.hmax);
      return `<h3>${g.title}</h3><ul class="shop">${items.map(row).join('')}</ul>`;
    }).join('');
    const am = state.autoMist;
    el.innerHTML = `<h2>[ 씨앗 ]</h2>
      <p class="dim">유기물 <span id="panel-org"></span> pt · 한 번 산 식물은 계속 심을 수 있습니다. 그룹 안은 필요 습도가 낮은 순입니다.</p>
      ${lists}
      <h3>자동분무 모드</h3>
      <p class="dim">키우는 식물들의 적정 습도 평균(지금 ${autoMistTarget(activeJs())}%)에 맞춰 분무합니다. 물웅덩이가 생기는 선은 넘기지 않습니다.</p>
      ${am.owned ? `<button data-act="auto">[ 자동분무: ${am.on ? 'ON' : 'OFF'} ]</button>`
                 : `<button data-act="buyauto" ${state.org < PRICE.autoMist ? 'disabled' : ''}>[ 구매 · 유기물 ${PRICE.autoMist} ]</button>`}
      <p><button data-act="close">[ 닫기 ]</button></p>`;
  } else if (UI.panel === 'jar') {
    const rows = JAR_ORDER.map(id => {
      const J = JARS[id];
      const un = state.unlocked.includes(id);
      const info = `${J.sizeText} · 증발 ${J.evap}%/일 · ${J.lid ? '뚜껑 있음' : '열린 병'}`;
      let btn;
      if (state.active === id) btn = '<span class="ok">[ 현재 병 ]</span>';
      else if (un) btn = `<button data-act="move" data-id="${id}">[ 이동 ]</button>`;
      else btn = `<button data-act="unlock" data-id="${id}" ${state.org < J.unlock ? 'disabled' : ''}>[ 해금 · 유기물 ${J.unlock} ]</button>`;
      const n = un ? ` · 식물 ${state.jars[id].plants.length}` : '';
      return `<li><span class="nm">${J.name}</span><span class="dim">${info}${n}</span>${btn}</li>`;
    }).join('');
    el.innerHTML = `<h2>[ 병 ]</h2>
      <p class="dim">유기물 <span id="panel-org"></span> pt · 공벌레의 분해와 다듬기로 모입니다. 해금한 병은 모두 함께 시간이 흐릅니다.</p>
      <ul class="shop">${rows}</ul>
      <p><button data-act="close">[ 닫기 ]</button></p>`;
  }
  return el.innerHTML;
}

// 바닥 이끼와 같은 조도 + 습도 범위가 10% 이상 겹치는 식물 (겹치는 폭이 큰 순, 최대 4개)
function companions(moss) {
  if (moss.id === 'lotus_moss') return '없음 · 물웅덩이(습도 90% 이상) 위에서 자라는 이끼라 단독으로 키우기 좋아요';
  const list = PLANTS
    .filter(p => p.kind !== 'spread' && p.light === moss.light)
    .map(p => ({ p, ov: Math.min(p.hmax, moss.hmax) - Math.max(p.hmin, moss.hmin) }))
    .filter(x => x.ov >= 10)
    .sort((a, b) => b.ov - a.ov)
    .slice(0, 4)
    .map(x => x.p.name);
  return list.length ? list.join(', ') : '없음';
}

function onPanelClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case 'close': closePanel(); break;
    case 'buy':
      if (state.org < PRICE.plant || state.owned.includes(id)) return;
      state.org -= PRICE.plant; state.owned.push(id);
      addLog(state, `유기물 ${PRICE.plant}pt로 ${josa(PLANT_MAP[id].name, '을', '를')} 구매했습니다.`);
      break;
    case 'plant': closePanel(); setMode('plant', id); return;
    case 'buyauto':
      if (state.org < PRICE.autoMist) return;
      state.org -= PRICE.autoMist; state.autoMist = { owned: true, on: true };
      addLog(state, `유기물 ${PRICE.autoMist}pt로 자동분무 모드를 구매했습니다.`);
      break;
    case 'auto': state.autoMist.on = !state.autoMist.on; break;
    case 'move': state.active = id; setMode(null); closePanel(); break;
    case 'unlock': {
      const J = JARS[id];
      if (state.org < J.unlock) return;
      state.org -= J.unlock;
      state.unlocked.push(id);
      state.jars[id] = newJarState(id);
      addLog(state, `${josa(J.name, '을', '를')} 해금했습니다.`);
      break;
    }
  }
  refresh();
}

// ---------- 병 클릭 ----------
function cellAt(e) {
  const pre = $('#jar'), r = pre.getBoundingClientRect(), s = UI.scene;
  return {
    col: Math.floor((e.clientX - r.left) / (r.width / s.W)),
    row: Math.floor((e.clientY - r.top) / (r.height / s.H)),
  };
}
function ownerNear(col, row) {
  const g = UI.scene.grid;
  for (const [dc, dr] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const c = g[row + dr] && g[row + dr][col + dc];
    if (c && c.o != null) return c.o;
  }
  return null;
}

function tryPlant(x) {
  const J = activeJ(), js = activeJs(), sp = PLANT_MAP[UI.seed];
  const gr = groundRow(J);
  const [lo, hi] = bounds(J, gr);
  if (x < lo || x > hi) return flashHint('병 안쪽 바닥 위를 골라 주세요.');
  if (sp.kind === 'spread') {
    if (mossOccupied(js).has(x)) return flashHint('이미 이끼가 자라는 자리입니다.');
  } else {
    const cls = plantClass(sp), hw = halfW(sp);
    if (x < lo + 1 || x > hi - 1) return flashHint('유리벽에 너무 붙어 있습니다.');
    for (const q of js.plants) {
      const qs = PLANT_MAP[q.sp];
      if (qs.kind === 'spread' || plantClass(qs) !== cls) continue;
      const qw = halfW(qs);
      const overlap = Math.min(x + hw, q.x + qw) - Math.max(x - hw, q.x - qw) + 1;
      if (overlap > 1) return flashHint(`${josa(qs.name, '과', '와')} 너무 가깝습니다. 조금 떨어뜨려 주세요.`);
    }
  }
  const p = { uid: state.uid++, sp: sp.id, x, stage: 1, prog: 0, brown: 0, trims: 0, extra: 0, bud: 0, dead: false };
  if (sp.kind === 'spread') { p.floor = [x]; p.wallL = 0; p.wallR = 0; js.mold = js.mold.filter(m => m !== x); }
  js.plants.push(p);
  addLog(state, `${josa(sp.name, '을', '를')} 심었습니다.`);
  setMode(null);
}

function onJarClick(e) {
  if (!UI.scene) return;
  const { col, row } = cellAt(e);
  const x = col - 1;
  if (UI.mode === 'plant') return tryPlant(x);
  const o = ownerNear(col, row);
  if (UI.mode === 'trim') {
    const js = activeJs();
    const p = js.plants.find(q => q.uid === o);
    if (!p) return flashHint('식물 칸을 클릭하세요.');
    const msg = trimPlant(state, activeJ(), js, p);
    if (msg) addLog(state, msg); else flashHint('지금은 다듬을 곳이 없습니다.');
    return refresh();
  }
  if (typeof o === 'string' && o.startsWith('iso:')) {
    const a = actors[state.active].isopod[+o.slice(4)];
    if (a) { a.curl = Date.now() + 3000; refresh(); }
  }
}

function onListClick(e) {
  const b = e.target.closest('[data-del]');
  if (!b) return;
  const js = activeJs(), uid = +b.dataset.del;
  const p = js.plants.find(q => q.uid === uid);
  if (!p || !confirm(`${josa(PLANT_MAP[p.sp].name, '을', '를')} 삭제할까요?`)) return;
  js.plants = js.plants.filter(q => q !== p);
  addLog(state, `${josa(PLANT_MAP[p.sp].name, '을', '를')} 뽑아냈습니다.`);
  refresh();
}

function onSpray() {
  const id = state.active, js = activeJs();
  const left = 3000 - (Date.now() - (UI.lastSpray[id] || 0));
  if (left > 0) return flashHint(`분무기를 다시 쓰려면 ${Math.ceil(left / 1000)}초 기다려 주세요.`);
  if (js.plants.some(p => !p.dead && PLANT_MAP[p.sp].wet) && js.humid + 20 >= 80 &&
      !confirm('과습 주의 식물이 있습니다. 그래도 분무할까요?')) return;
  UI.lastSpray[id] = Date.now();
  spray(state, id, false);
  refresh();
}

function initUI() {
  $('#btn-water').onclick = onSpray;
  $('#btn-light').onclick = () => {
    state.light = LIGHTS[(LIGHTS.indexOf(state.light) + 1) % LIGHTS.length];
    addLog(state, `조명 '${LIGHT_NAMES[state.light]}' · ${LIGHT_NOTES[state.light]}`);
    refresh();
  };
  $('#btn-reset').onclick = () => {
    // 지금 보고 있는 병만 처음 상태로. 다른 병, 유기물, 산 식물, 해금, 시간은 그대로
    const id = state.active, J = JARS[id];
    const n = state.jars[id].plants.length;
    if (!confirm(`${J.name} 병의 식물 ${n}개와 생물·습도를 처음 상태로 되돌릴까요?\n다른 병과 유기물, 구매한 식물은 그대로입니다. 되돌릴 수 없습니다.`)) return;
    state.jars[id] = newJarState(id);
    delete actors[id];
    addLog(state, `${josa(J.name, '을', '를')} 비우고 새로 시작했습니다.`);
    saveState(state);
    UI.jarRows = []; closePanel(); setMode(null);
  };
  $('#btn-lid').onclick = () => {
    const js = activeJs();
    js.lidOpen = !js.lidOpen;
    addLog(state, js.lidOpen ? '뚜껑을 열었습니다. 증발이 2배가 됩니다.' : '뚜껑을 닫았습니다.');
    refresh();
  };
  $('#btn-trim').onclick = () => setMode(UI.mode === 'trim' ? null : 'trim');
  $('#btn-jar').onclick = () => openPanel('jar');
  $('#btn-seed').onclick = () => openPanel('seed');
  document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => {
    const sp = +b.dataset.speed;
    if (sp === state.speed) return;
    if (sp === 0) addLog(state, '시간을 정지했습니다. 창을 닫아도 다시 켤 때까지 아무것도 변하지 않습니다.');
    else if (state.speed === 0) addLog(state, `시간이 다시 흐릅니다. (${sp}x)`);
    state.speed = sp;
    saveState(state);   // 정지 상태를 바로 저장 (휴대폰에서 창을 닫아도 유지)
    refresh();
  });
  // 병은 0.3초마다 다시 그려지므로 click 대신 누르는 순간(pointerdown)에 처리
  $('#jar').addEventListener('pointerdown', e => { if (e.button === 0) onJarClick(e); });
  $('#entity-list').addEventListener('click', onListClick);
  $('#panel').addEventListener('click', onPanelClick);
  $('#overlay').addEventListener('click', e => { if (e.target.id === 'overlay') closePanel(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setMode(null); closePanel(); } });
}
