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
  $('#btn-light').textContent = `[ 조명: ${LIGHT_NAMES[state.light]} ]`;
  const lid = $('#btn-lid');
  lid.hidden = !J.lid;
  lid.textContent = `[ 뚜껑: ${js.lidOpen ? '열림' : '닫힘'} ]`;
  const trimNeeded = js.plants.some(p => needsTrim(J, p) || (!p.dead && p.brown > 0));
  const tb = $('#btn-trim');
  tb.textContent = UI.mode === 'trim' ? '[ 다듬는 중 ]' : trimNeeded ? '[ 다듬기 ! ]' : '[ 다듬기 ]';
  tb.classList.toggle('active', UI.mode === 'trim');
  tb.classList.toggle('alert', trimNeeded && UI.mode !== 'trim');
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === state.speed));

  $('#stat-humid').textContent = Math.round(js.humid) + '%';
  $('#stat-light').textContent = state.light + '%';
  $('#stat-org').textContent = Math.floor(state.org) + ' pt';
  const am = $('#stat-auto');
  am.hidden = !state.autoMist.owned;
  am.innerHTML = `자동분무 <b>${state.autoMist.on ? 'ON' : 'OFF'}</b>`;

  const t = fmtTime(state.minutes);
  $('#status-jar').textContent = J.name;
  $('#status-time').textContent = `Day ${t.day} ${t.hm}`;
  const label = jarLabel(js);
  const st = $('#status-state');
  st.textContent = label;
  st.className = label === '안정됨' ? 'ok' : 'warn';
  $('#status-stability').textContent = Math.round(js.stability) + '%';

  let hint = '';
  if (UI.hintUntil > Date.now()) hint = UI.hint;
  else if (UI.mode === 'plant') hint = `${PLANT_MAP[UI.seed].name}: 병 안에서 심을 자리(열)를 클릭하세요 · Esc 취소`;
  else if (UI.mode === 'trim') hint = '다듬을 식물 칸을 클릭하세요. 한 번에 한 칸씩 잘립니다 · Esc 종료';
  $('#hint').textContent = hint;
}

// ---------- 목록 ----------
function renderList() {
  const J = activeJ(), js = activeJs();
  const rows = js.plants.map(p => {
    const sp = PLANT_MAP[p.sp];
    const s = plantStatus(state, J, js, p);
    const mark = s.level === 'ok' ? '*' : '!';
    return `<li class="${s.level}"><span class="mark">${mark}</span><span class="nm">${sp.name}</span>` +
      `<span class="stg">${stageLabel(J, p)}</span><span class="st">${s.text}</span>` +
      `<button data-del="${p.uid}">[ 삭제 ]</button></li>`;
  });
  for (const k of CREATURE_ORDER) {
    const n = js.cr[k];
    if (!n) continue;
    const c = CREATURES[k];
    let doing = c.doing;
    if (k === 'worm') doing = state.light === 0 ? '흙 위로 나옴' : '흙 속에 숨음';
    rows.push(`<li class="${c.bad ? 'bad' : 'ok'} cr"><span class="mark">${c.bad ? '!' : '*'}</span>` +
      `<span class="nm">${c.name} x${n}</span><span class="stg"></span><span class="st">${doing}</span></li>`);
  }
  if (js.mold.length) rows.push(`<li class="warn cr"><span class="mark">!</span><span class="nm">곰팡이 x${js.mold.length}</span><span class="stg"></span><span class="st">톡토기가 먹어 치움</span></li>`);
  if (!js.plants.length) rows.unshift('<li class="empty">아직 심은 식물이 없습니다. [ 씨앗 ]을 눌러 심어 보세요.</li>');
  const html = rows.join('');
  if (html !== UI.listHtml) { UI.listHtml = html; $('#entity-list').innerHTML = html; }
}

function renderLog() {
  const html = state.log.slice(0, 5).map(l => `<li><span class="dim">[${l.t}]</span> ${l.msg}</li>`).join('');
  if (html !== UI.logHtml) { UI.logHtml = html; $('#log').innerHTML = html; }
}

function renderJar() {
  const A = syncActors(state, state.active);
  UI.scene = buildScene(state, state.active, A, UI.tick);
  $('#jar').innerHTML = sceneHTML(UI.scene);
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
}

function panelHTML() {
  const el = { innerHTML: '' };
  if (UI.panel === 'seed') {
    const rows = PLANTS.map(sp => {
      const owned = state.owned.includes(sp.id);
      const tags = [sp.cat === 'moss' ? '이끼·균류' : '식물', sp.light === 'sun' ? '양지' : '음지', `습도 ${sp.hmin}~${sp.hmax}%`];
      return `<li><span class="nm">${sp.name}</span><span class="dim">${tags.join(' · ')}</span>` +
        `${sp.wet ? '<span class="warn">과습 주의</span>' : ''}${sp.isNew ? '<span class="new">신규</span>' : ''}` +
        (owned ? `<button data-act="plant" data-id="${sp.id}">[ 심기 ]</button>`
               : `<button data-act="buy" data-id="${sp.id}">[ 구매 10캐시 ]</button>`) + '</li>';
    }).join('');
    const am = state.autoMist;
    el.innerHTML = `<h2>[ 씨앗 · 상점 ]</h2>
      <p class="dim">캐시 ∞ (베타) · 지금까지 ${state.cashSpent}캐시 사용</p>
      <ul class="shop">${rows}</ul>
      <h3>자동분무 모드</h3>
      <p class="dim">습도가 식물에게 부족해지면 물웅덩이가 생기지 않는 선까지 자동으로 분무합니다.</p>
      ${am.owned ? `<button data-act="auto">[ 자동분무: ${am.on ? 'ON' : 'OFF'} ]</button>`
                 : '<button data-act="buyauto">[ 구매 50캐시 ]</button>'}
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
      <p class="dim">유기물 ${Math.floor(state.org)} pt · 공벌레의 분해와 다듬기로 모입니다. 해금한 병은 모두 함께 시간이 흐릅니다.</p>
      <ul class="shop">${rows}</ul>
      <p><button data-act="close">[ 닫기 ]</button> <button data-act="reset" class="danger">[ 처음부터 다시 ]</button></p>`;
  }
  return el.innerHTML;
}

function onPanelClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case 'close': closePanel(); break;
    case 'buy':
      state.owned.push(id); state.cashSpent += 10;
      addLog(state, `${josa(PLANT_MAP[id].name, '을', '를')} 구매했습니다.`);
      break;
    case 'plant': closePanel(); setMode('plant', id); return;
    case 'buyauto':
      state.autoMist = { owned: true, on: true }; state.cashSpent += 50;
      addLog(state, '자동분무 모드를 구매했습니다.');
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
    case 'reset':
      if (!confirm('모든 진행 상황을 지우고 처음부터 시작할까요? 되돌릴 수 없습니다.')) return;
      state = newState(); saveState(state);
      for (const k in actors) delete actors[k];
      closePanel(); setMode(null);
      break;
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
    addLog(state, `조명을 '${LIGHT_NAMES[state.light]}'(으)로 바꿨습니다. 조도 ${state.light}%`);
    refresh();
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
  document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { state.speed = +b.dataset.speed; refresh(); });
  $('#jar').addEventListener('click', onJarClick);
  $('#entity-list').addEventListener('click', onListClick);
  $('#panel').addEventListener('click', onPanelClick);
  $('#overlay').addEventListener('click', e => { if (e.target.id === 'overlay') closePanel(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setMode(null); closePanel(); } });
}
