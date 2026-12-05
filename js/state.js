// 게임 상태와 localStorage 저장
const SAVE_KEY = 'mini-terrarium';
const SAVE_VER = 1;

function newJarState(id) {
  return {
    id, lidOpen: false, humid: 70, stability: 90, humHighMin: 0,
    plants: [], mold: [],
    cr: { springtail: 2, isopod: 1, snail: 0, firefly: 0, aphid: 0, ladybug: 0, worm: 0, spider: 0, moth: 0 },
  };
}

function newState() {
  const s = {
    ver: SAVE_VER, minutes: 8 * 60, acc: 0, speed: 1, light: 40,
    org: 0, cashSpent: 0,
    owned: ['silk_moss', 'fittonia'],
    autoMist: { owned: false, on: false },
    active: 'mason', unlocked: ['mason'], jars: { mason: newJarState('mason') },
    uid: 1, log: [], savedAt: Date.now(),
  };
  addLog(s, '메이슨 병이 준비되었습니다. [ 씨앗 ]을 눌러 식물을 심어 보세요.');
  return s;
}

function saveState(s) {
  s.savedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* 저장 공간 없음 */ }
}

function fmtDuration(mins) {
  const d = Math.floor(mins / DAY), h = Math.floor((mins % DAY) / 60);
  return d ? `${d}일 ${h}시간` : `${h}시간 ${Math.floor(mins % 60)}분`;
}

function loadState() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { s = null; }
  if (!s || s.ver !== SAVE_VER) return newState();
  // 줄기 식물로 바뀐 종: 예전 저장의 4단계(과성장)는 3단계로 되돌린다
  for (const js of Object.values(s.jars)) for (const p of js.plants) {
    if (PLANT_MAP[p.sp] && PLANT_MAP[p.sp].kind === 'stem' && p.stage === 4) { p.stage = 3; p.trims = 0; p.extra = p.extra || 0; }
  }
  const mins = (Date.now() - s.savedAt) / 1000 * REAL_TO_ECO;   // 자리 비운 동안은 1배속
  if (s.speed === 0) {
    addLog(s, '시간이 정지된 상태입니다. 자리를 비운 동안 아무것도 변하지 않았습니다.');
  } else if (mins >= 60) {
    const before = s.minutes;
    catchUp(s, mins);
    addLog(s, `자리를 비운 동안 생태계 시간 ${fmtDuration(s.minutes - before)}이 흘렀습니다.`);
  }
  return s;
}
