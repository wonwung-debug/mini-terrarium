// 시작과 게임 루프
let state = loadState();
initUI();
refresh();

// 시뮬레이션: 현실 경과 시간 × 배속만큼 생태계 시간을 진행
let lastT = performance.now();
setInterval(() => {
  const now = performance.now();
  const sec = (now - lastT) / 1000;
  lastT = now;
  if (state.speed === 0) return;                      // 시간 정지
  if (sec > 30) catchUp(state, sec * REAL_TO_ECO);   // 탭이 오래 멈춰 있었으면 1배속으로 보정
  else simulate(state, sec * REAL_TO_ECO * state.speed);
}, 250);

// 화면과 생물 움직임
setInterval(() => {
  if (document.hidden) return;   // 안 보일 때는 그리지 않는다 (시간은 계속 흐름)
  UI.tick++;
  animTick(state, state.active, UI.tick);
  refresh();
}, 300);

// 자동 저장
setInterval(() => saveState(state), 10000);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveState(state); });
window.addEventListener('beforeunload', () => saveState(state));
