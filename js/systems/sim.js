// 시뮬레이션: 화면과 무관하게 state만 바꾼다. 시간 단위는 생태계 분.
const STEP = 10;                // 시뮬레이션 한 걸음 (생태계 10분)
const DAY = 1440;
const REAL_TO_ECO = 2.4;        // 1배속: 현실 1초 = 생태계 2.4분 (10분 = 1일)
const LIGHTS = [0, 40, 80];
const LIGHT_NAMES = { 0: '끄기', 40: '약', 80: '강' };
const LIGHT_EVAP = { 0: 0.5, 40: 1, 80: 1.5 };
const STAGE_DAYS = [1, 2, 3];   // 1→2단계, 2→3단계, 3→과성장 까지 걸리는 일수

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const chance = (mean, dt) => Math.random() < dt / mean;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

function josa(word, a, b) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 ? a : b);
}

function fmtTime(min) {
  const m = Math.floor(min % DAY);
  return {
    day: Math.floor(min / DAY) + 1,
    hm: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'),
  };
}

function addLog(state, msg, jarId) {
  const t = fmtTime(state.minutes);
  const pre = jarId && jarId !== state.active ? `[${JARS[jarId].name}] ` : '';
  state.log.unshift({ t: `D${t.day} ${t.hm}`, msg: pre + msg });
  if (state.log.length > 60) state.log.length = 60;
}

// ---------- 병 기하 ----------
const groundRow = J => J.h - 4;
const bounds = (J, r) => [J.insets[r], J.w - 1 - J.insets[r]];
// 습도는 병 전체가 같다 (높이별 차이 없음)
const rowHumid = (J, base, r) => clamp(base, 0, 100);
const hasPuddle = js => js.humid >= 90;

// ---------- 식물 공통 ----------
function plantArt(p) {
  const sp = PLANT_MAP[p.sp];
  if (sp.kind === 'spread') return [];
  let lines = sp.stages[Math.min(p.stage, sp.stages.length) - 1];
  if (sp.kind === 'vine' && p.extra > 0) {
    const add = [];
    for (let k = p.extra; k >= 1; k--) add.push(k % 2 ? ' ~v~' : '~v~ ');
    lines = add.concat(lines);
  }
  if (sp.kind === 'stem' && p.extra > 0) {
    // 웃자란 줄기: 맨 아래 줄 바로 위에 줄기 마디를 끼워 넣어 키가 커진다
    const stems = [];
    for (let k = 0; k < p.extra; k++) stems.push(sp.stem[k % sp.stem.length]);
    const keep = sp.stemKeep || 1;   // 뿌리처럼 맨 아래에 남겨 둘 줄 수
    lines = lines.slice(0, -keep).concat(stems, lines.slice(-keep));
  }
  return lines;
}
const artCells = lines => lines.join('').replace(/ /g, '').length;
const artWidth = lines => Math.max(...lines.map(l => l.length));
const overCount = sp => sp.stages[3] ? [...sp.stages[3].join('')].filter(c => OVER_CHARS.includes(c)).length : 0;
// 줄기·덩굴이 더 자랄 수 있는 칸 수: 병 천장 한 칸 아래까지
const growMax = (J, sp) => Math.max(1, groundRow(J) - 1 - sp.stages[2].length);
const vineMax = J => growMax(J, PLANT_MAP.ivy);
const STEM_TRIM_AT = 3;   // 줄기가 이만큼 웃자라면 '다듬기 필요'

function plantClass(sp) {
  if (sp.kind === 'spread') return 'ground';
  return sp.stages[2].length <= 3 ? 'low' : 'tall';
}
const halfW = sp => Math.floor(artWidth(sp.stages[2]) / 2);

function cellCount(p) {
  return PLANT_MAP[p.sp].kind === 'spread' ? p.floor.length : artCells(plantArt(p));
}

function needsTrim(J, p) {
  if (p.dead) return false;
  const sp = PLANT_MAP[p.sp];
  if (sp.kind === 'spread') return p.wallL + p.wallR > 0;
  if (sp.kind === 'vine') return p.extra >= vineMax(J);
  if (sp.kind === 'stem') return p.extra >= STEM_TRIM_AT;
  return p.stage === 4;
}

function plantEnv(state, J, js, p) {
  const sp = PLANT_MAP[p.sp];
  const h = js.humid;
  let hs = 'ok';
  if (h < sp.hmin - 10) hs = 'vdry';
  else if (h < sp.hmin) hs = 'dry';
  else if (h > sp.hmax + 10) hs = 'vwet';
  else if (h > sp.hmax) hs = 'wet';
  const L = state.light;
  let lr;
  if (L === 0) lr = 0;
  else if (sp.light === 'shade') lr = L === 40 ? 1 : 0.5;
  else lr = L === 80 ? 1 : 0;
  const hr = hs === 'ok' ? 1 : (hs === 'dry' || hs === 'wet') ? 0.5 : 0;
  return { h, hs, lr, hr };
}

// 화면에 보여줄 상태 { text, level: ok|warn|bad }
function plantStatus(state, J, js, p) {
  const sp = PLANT_MAP[p.sp];
  if (p.dead) return { text: '고사', level: 'bad' };
  if (sp.wet && hasPuddle(js)) return { text: '과습 위험', level: 'bad' };
  const e = plantEnv(state, J, js, p);
  if (p.brown > 0) return { text: e.hs.includes('dry') ? '갈변 · 건조' : e.hs.includes('wet') ? '갈변 · 과습' : '갈변', level: 'bad' };
  if (needsTrim(J, p)) return { text: '다듬기 필요', level: 'warn' };
  if (e.lr === 0) return { text: '빛 부족 · 멈춤', level: 'warn' };
  if (e.hs === 'dry' || e.hs === 'vdry') return { text: '분무 필요', level: 'warn' };
  if (e.hs === 'wet' || e.hs === 'vwet') return { text: '과습', level: 'warn' };
  if (e.lr < 1) return { text: '빛 강함 · 느림', level: 'warn' };
  if (sp.bloom && p.stage === 3 && sp.bloom.when(state, js)) return { text: '꽃 핌', level: 'ok' };
  return { text: '건강함', level: 'ok' };
}

const STAGE_LABEL = ['', '1단계 씨앗', '2단계 성장 중', '3단계 다 자람', '4단계 과성장'];
function stageLabel(J, p) {
  const sp = PLANT_MAP[p.sp];
  if (sp.kind === 'vine' && p.stage === 3) return p.extra ? `3단계 +${p.extra}줄` : STAGE_LABEL[3];
  if (sp.kind === 'stem' && p.stage === 3) return p.extra ? `3단계 +${p.extra}칸 웃자람` : STAGE_LABEL[3];
  if (sp.kind === 'spread' && p.stage === 4) return '4단계 벽 타기';
  return STAGE_LABEL[p.stage];
}

// ---------- 이끼 ----------
function mossOccupied(js) {
  const s = new Set();
  for (const q of js.plants) if (PLANT_MAP[q.sp].kind === 'spread') q.floor.forEach(x => s.add(x));
  return s;
}

function mossFreeNeighbors(J, js, p, occ) {
  const [lo, hi] = bounds(J, groundRow(J));
  const out = new Set();
  for (const x of p.floor) for (const n of [x - 1, x + 1]) if (n >= lo && n <= hi && !occ.has(n)) out.add(n);
  return [...out];
}

function floorFull(J, js) {
  const [lo, hi] = bounds(J, groundRow(J));
  return mossOccupied(js).size >= hi - lo + 1;
}

function updateMossStage(J, js, p) {
  if (p.wallL + p.wallR > 0) p.stage = 4;
  else if (p.floor.length < 3) p.stage = 1;
  else if (mossFreeNeighbors(J, js, p, mossOccupied(js)).length) p.stage = 2;
  else p.stage = 3;
}

function growMoss(state, J, js, p, g, id) {
  const sp = PLANT_MAP[p.sp];
  p.prog += g;
  while (p.prog >= 0.2) {
    p.prog -= 0.2;
    const occ = mossOccupied(js);
    const free = mossFreeNeighbors(J, js, p, occ);
    if (free.length) {
      const x = pick(free);
      p.floor.push(x);
      js.mold = js.mold.filter(m => m !== x);
    } else if (floorFull(J, js)) {
      p.cp = (p.cp || 0) + 0.2;
      if (p.cp < 0.6) continue;
      p.cp = 0;
      const gr = groundRow(J);
      const [lo, hi] = bounds(J, gr);
      const cap = Math.floor(gr / 2);
      const sides = [];
      if (p.floor.includes(lo) && p.wallL < cap) sides.push('L');
      if (p.floor.includes(hi) && p.wallR < cap) sides.push('R');
      if (!sides.length) continue;
      const side = sides.length === 2 ? (p.wallL <= p.wallR ? 'L' : 'R') : sides[0];
      if (p.wallL + p.wallR === 0) addLog(state, `${josa(sp.name, '이', '가')} 바닥을 다 덮고 유리벽을 타기 시작했습니다. 다듬기가 필요합니다.`, id);
      side === 'L' ? p.wallL++ : p.wallR++;
    }
  }
  const before = p.stage;
  updateMossStage(J, js, p);
  if (p.stage > before && p.stage <= 3) addLog(state, `${josa(sp.name, '이', '가')} ${p.stage}단계로 자랐습니다.`, id);
}

// ---------- 아트형·덩굴형 ----------
function growArt(state, J, js, p, g, id) {
  const sp = PLANT_MAP[p.sp];
  p.prog += g;
  if (p.stage < 3) {
    if (p.prog >= STAGE_DAYS[p.stage - 1]) {
      p.prog = 0; p.stage++;
      addLog(state, `${josa(sp.name, '이', '가')} ${p.stage}단계로 자랐습니다.`, id);
    }
  } else if (sp.kind === 'vine') {
    const max = vineMax(J);
    if (p.extra < max && p.prog >= 1) {
      p.prog = 0; p.extra++;
      if (p.extra === max) addLog(state, `${josa(sp.name, '이', '가')} 천장에 닿았습니다. 다듬기가 필요합니다.`, id);
    } else if (p.extra >= max) p.prog = Math.min(p.prog, 1);
  } else if (sp.kind === 'stem') {
    // 3단계 뒤에는 하루마다 줄기가 한 칸씩 웃자란다 (천장 한 칸 아래까지)
    const max = growMax(J, sp);
    if (p.extra < max && p.prog >= 1) {
      p.prog = 0; p.extra++;
      if (p.extra === STEM_TRIM_AT) addLog(state, `${josa(sp.name, '이', '가')} 웃자라고 있습니다. 다듬으면 한 칸씩 줄어듭니다.`, id);
      if (p.extra === max) addLog(state, `${josa(sp.name, '이', '가')} 천장까지 자랐습니다.`, id);
    } else if (p.extra >= max) p.prog = Math.min(p.prog, 1);
  } else if (p.stage === 3 && p.prog >= STAGE_DAYS[2]) {
    p.stage = 4; p.prog = 0; p.trims = 0;
    addLog(state, `${josa(sp.name, '이', '가')} 무성해져 다듬기가 필요합니다.`, id);
  }
  p.brown = Math.min(p.brown, cellCount(p));
}

function addBrown(state, js, p, id) {
  const sp = PLANT_MAP[p.sp];
  const total = cellCount(p);
  if (p.brown < total) {
    p.brown++;
    if (p.brown === 1) addLog(state, `${sp.name}에 갈변이 생겼습니다.`, id);
  }
  if (p.brown >= total && !p.dead) {
    p.dead = true;
    addLog(state, `${josa(sp.name, '이', '가')} 고사했습니다.`, id);
  }
}

function stepPlant(state, J, js, p, dt, id) {
  if (p.dead) return;
  const sp = PLANT_MAP[p.sp];
  const env = plantEnv(state, J, js, p);

  // 갈변: 심한 건조·과습이면 0.5일마다 한 칸, 과습 주의 식물이 물웅덩이에 닿으면 더 빠르게
  let brownRate = (env.hs === 'vdry' || env.hs === 'vwet') ? 1 / (0.5 * DAY) : 0;
  if (sp.wet && hasPuddle(js)) {
    brownRate = Math.max(brownRate, 1 / (0.25 * DAY));
    p.wetMin = (p.wetMin || 0) + dt;
    if (p.wetMin >= DAY) {
      p.dead = true;
      addLog(state, `${josa(sp.name, '이', '가')} 물웅덩이에 하루 넘게 잠겨 고사했습니다.`, id);
      return;
    }
  } else p.wetMin = 0;
  if (brownRate) {
    p.bp = (p.bp || 0) + brownRate * dt;
    while (p.bp >= 1 && !p.dead) { p.bp -= 1; addBrown(state, js, p, id); }
    if (p.dead) return;
  }

  let rate = env.lr * env.hr * (1 + 0.1 * js.cr.isopod) * (p.bud > 0 ? 1.5 : 1);
  if (sp.id === 'lotus_moss' && !hasPuddle(js)) rate *= 0.3;
  if (sp.id === 'fittonia' && js.cr.moth > 0) rate *= 1.2;
  if (p.bud > 0) p.bud = Math.max(0, p.bud - dt / DAY);
  const g = rate * dt / DAY;
  if (!g) return;
  if (sp.kind === 'spread') growMoss(state, J, js, p, g, id);
  else growArt(state, J, js, p, g, id);
}

// 다듬기 한 번. 결과 메시지 또는 null
function trimPlant(state, J, js, p) {
  const sp = PLANT_MAP[p.sp];
  if (p.dead) return null;
  if (p.brown > 0) { p.brown--; state.org += 1; return `${sp.name}의 갈변 칸을 잘라냈습니다.`; }
  if (sp.kind === 'spread' && p.wallL + p.wallR > 0) {
    if (p.wallL >= p.wallR) p.wallL--; else p.wallR--;
    state.org += 2;
    updateMossStage(J, js, p);
    return p.wallL + p.wallR ? '벽을 타던 이끼 한 칸을 잘라냈습니다.' : `${sp.name} 정리 완료.`;
  }
  if (sp.kind === 'vine' && p.extra > 0) {
    p.extra--; p.bud = 1; state.org += 2;
    return '아이비 끝을 잘라냈습니다. 곁눈이 활성화됩니다.';
  }
  if (sp.kind === 'stem' && p.extra > 0) {
    p.extra--; p.prog = 0; state.org += 2;
    return `${sp.name}의 줄기를 한 칸 잘라냈습니다.${p.extra ? ` (+${p.extra}칸 남음)` : ' 원래 키로 돌아왔습니다.'}`;
  }
  if (sp.kind === 'art' && p.stage === 4) {
    p.trims++; state.org += 2;
    const need = Math.min(3, overCount(sp));
    if (p.trims >= need) {
      p.stage = 3; p.prog = 0; p.trims = 0; p.bud = 1;
      return `${sp.name} 다듬기 완료. 곁눈이 활성화됩니다.`;
    }
    return `${sp.name} 과성장 칸을 잘라냈습니다. (${p.trims}/${need})`;
  }
  return null;
}

// ---------- 분무 ----------
function spray(state, id, auto) {
  const js = state.jars[id];
  js.humid = Math.min(100, js.humid + 20);
  addLog(state, auto ? `자동 분무 · 습도 ${Math.round(js.humid)}%` : `분무했습니다. 습도 ${Math.round(js.humid)}%`, id);
}

// 상점 가격 (유기물 포인트)
const PRICE = { plant: 10, autoMist: 50 };

// 자동분무 목표: 살아 있는 식물들 적정 습도(범위 가운데)의 평균. 식물이 없으면 60%
function autoMistTarget(js) {
  const alive = js.plants.filter(p => !p.dead);
  if (!alive.length) return 60;
  const sum = alive.reduce((s, p) => { const sp = PLANT_MAP[p.sp]; return s + (sp.hmin + sp.hmax) / 2; }, 0);
  return Math.round(sum / alive.length);
}

// 분무 한 번이 +20%이므로, 목표보다 10% 이상 낮아지면 뿌려 목표 ±10% 안에서 유지한다
function autoMist(state, J, js, id) {
  if (!state.autoMist.owned || !state.autoMist.on) return;
  if (js.humid + 20 > 88) return;   // 물웅덩이(90%)가 생기지 않는 선까지만
  if (js.humid <= autoMistTarget(js) - 10) spray(state, id, true);
}

// ---------- 생물 ----------
function stepCreatures(state, J, js, dt, id) {
  const cr = js.cr, L = state.light;
  const log = m => addLog(state, m, id);
  const gr = groundRow(J);

  // 톡토기: 습하면 번식, 거미에게 잡힘, 곰팡이를 먹음
  if (js.humid >= 65 && cr.springtail < CREATURES.springtail.max && chance(2 * DAY, dt)) {
    cr.springtail++;
    if (cr.springtail === 4) log('톡토기가 너무 많아져 한곳에 뭉치고 있습니다.');
  }
  if (cr.spider && cr.springtail > 2 && chance(DAY, dt)) { cr.springtail--; log('거미가 톡토기를 잡아먹었습니다.'); }

  // 곰팡이: 습할수록, 톡토기가 과밀할수록 잘 생김
  if (js.humid >= 80 && chance(DAY / (cr.springtail >= 4 ? 3 : 1), dt)) {
    const occ = mossOccupied(js);
    const [lo, hi] = bounds(J, gr);
    const free = [];
    for (let x = lo; x <= hi; x++) if (!occ.has(x) && !js.mold.includes(x)) free.push(x);
    if (free.length) { js.mold.push(pick(free)); if (js.mold.length === 1) log('바닥에 곰팡이(#)가 피었습니다.'); }
  }
  if (js.mold.length && chance(360 / cr.springtail, dt)) { js.mold.pop(); }

  // 공벌레: 유기물 분해 → 유기물 포인트
  state.org += cr.isopod * dt / 120;
  if (cr.isopod < CREATURES.isopod.max && chance(4 * DAY, dt)) { cr.isopod++; log('공벌레가 한 마리 늘었습니다.'); }

  // 정원 달팽이: 습도 70% 이상 3일
  js.humHighMin = js.humid >= 70 ? js.humHighMin + dt : 0;
  if (!cr.snail && js.humHighMin >= 3 * DAY) { cr.snail = 1; log('정원 달팽이가 나타났습니다.'); }
  if (cr.snail && js.humid < 60) { cr.snail = 0; log('건조해지자 정원 달팽이가 떠났습니다.'); }

  // 반딧불이: 안정도 85% 이상 + 조명 끔
  if (L === 0 && js.stability >= 85) {
    if (cr.firefly < 3 && chance(60, dt)) { if (!cr.firefly) log('어둠 속에 반딧불이가 나타났습니다.'); cr.firefly++; }
  } else if (cr.firefly) { cr.firefly = 0; log('반딧불이가 사라졌습니다.'); }

  // 진딧물: 갈변 3칸 이상
  const totalBrown = js.plants.reduce((s, p) => s + (p.dead ? 0 : p.brown), 0);
  if (totalBrown >= 3) {
    if (cr.aphid < 6 && chance(120, dt)) { if (!cr.aphid) log('갈변한 잎에 진딧물(:::)이 붙었습니다.'); cr.aphid++; }
  } else if (cr.aphid) { cr.aphid = 0; log('갈변 칸이 줄자 진딧물이 사라졌습니다.'); }
  if (cr.aphid && chance(DAY / 2 / cr.aphid, dt)) {
    const alive = js.plants.filter(p => !p.dead);
    if (alive.length) addBrown(state, js, pick(alive), id);
  }

  // 무당벌레: 진딧물이 있으면 와서 잡아먹음
  if (cr.aphid && cr.ladybug < 2 && chance(180, dt)) { if (!cr.ladybug) log('무당벌레가 진딧물을 잡으러 왔습니다.'); cr.ladybug++; }
  if (cr.ladybug && cr.aphid && chance(180 / cr.ladybug, dt)) cr.aphid--;
  if (cr.ladybug && !cr.aphid) { cr.ladybug = 0; log('진딧물을 다 잡은 무당벌레가 떠났습니다.'); }

  // 지렁이: 하단 흙 습도 80% 이상 + 공벌레
  const bottom = rowHumid(J, js.humid, J.h - 1);
  if (bottom >= 80 && cr.isopod >= 1 && cr.worm < 3 && chance(DAY, dt)) { if (!cr.worm) log('흙 속에 지렁이가 자리 잡았습니다.'); cr.worm++; }
  if (cr.worm && bottom < 70) { cr.worm = 0; log('흙이 말라 지렁이가 떠났습니다.'); }

  // 거미: 톡토기 4마리 이상
  if (!cr.spider && cr.springtail >= 4) { cr.spider = 1; log('톡토기가 많아지자 거미가 나타났습니다.'); }
  if (cr.spider && cr.springtail <= 3) { cr.spider = 0; log('거미가 떠났습니다.'); }

  // 나방: 조명 강 + 피토니아 꽃
  const bloom = js.plants.some(p => p.sp === 'fittonia' && !p.dead && p.stage === 3);
  if (L === 80 && bloom) {
    if (cr.moth < 2 && chance(120, dt)) { if (!cr.moth) log('피토니아 꽃을 찾아 나방이 날아왔습니다.'); cr.moth++; }
  } else if (cr.moth) { cr.moth = 0; log('나방이 떠났습니다.'); }
}

// ---------- 안정도 ----------
function stabilityTarget(J, js) {
  let t = 100;
  if (js.humid < 55) t -= (55 - js.humid) * 1.5;
  if (js.humid > 85) t -= (js.humid - 85) * 1.5;
  for (const p of js.plants) {
    if (p.dead) t -= 10;
    else { t -= p.brown * 2; if (needsTrim(J, p)) t -= 5; }
  }
  t -= js.mold.length * 3;
  t -= js.cr.aphid * 2;
  if (js.cr.isopod < 1) t -= 10;
  if (hasPuddle(js)) t -= 8;
  return clamp(t, 0, 100);
}

function jarLabel(js) {
  if (hasPuddle(js) || js.humid > 85) return '과습';
  if (js.humid < 40) return '건조함';
  return '안정됨';
}

// ---------- 한 걸음 ----------
function stepJar(state, id, dt) {
  const J = JARS[id], js = state.jars[id];
  const evap = J.evap * (dt / DAY) * (J.lid && !js.lidOpen ? 1 : 2) * LIGHT_EVAP[state.light];
  const wasPuddle = hasPuddle(js);
  js.humid = clamp(js.humid - evap, 0, 100);
  if (wasPuddle && !hasPuddle(js)) addLog(state, '물웅덩이가 말랐습니다.', id);
  autoMist(state, J, js, id);
  for (const p of js.plants) stepPlant(state, J, js, p, dt, id);
  stepCreatures(state, J, js, dt, id);
  js.stability += (stabilityTarget(J, js) - js.stability) * Math.min(1, dt / 120);
}

function simStep(state, dt) {
  state.minutes += dt;
  for (const id of state.unlocked) stepJar(state, id, dt);
}

function simulate(state, mins) {
  state.acc = (state.acc || 0) + mins;
  while (state.acc >= STEP) { simStep(state, STEP); state.acc -= STEP; }
}

// 오프라인 보정: 7일까지 10분 단위로 정밀하게, 그 뒤(최대 60일)는 1시간 단위 근사
function catchUp(state, mins) {
  const precise = Math.min(mins, 7 * DAY);
  simulate(state, precise);
  let rest = Math.min(mins - precise, 60 * DAY);
  while (rest >= 60) { simStep(state, 60); rest -= 60; }
}
