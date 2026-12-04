// 생물 정보. 개체 수는 시뮬레이션이, 위치·움직임은 화면(actors)이 관리한다.
const CREATURES = {
  springtail: { name: '톡토기',   color: '#fef08a', required: true, min: 2, max: 5, doing: '뛰어다님' },
  isopod:     { name: '공벌레',   color: '#94a3b8', required: true, min: 1, max: 2, doing: '순찰 중' },
  snail:      { name: '정원 달팽이', color: '#fde68a', max: 1, doing: '천천히 기어다님' },
  firefly:    { name: '반딧불이', color: '#facc15', max: 3, doing: '어둠 속에서 빛남' },
  aphid:      { name: '진딧물',   color: '#d9f99d', max: 6, doing: '새순을 갉아먹음', bad: true },
  ladybug:    { name: '무당벌레', color: '#ef4444', max: 2, doing: '진딧물 사냥 중' },
  worm:       { name: '지렁이',   color: '#b08968', max: 3, doing: '흙을 일굼' },
  spider:     { name: '거미',     color: '#cbd5e1', max: 1, doing: '거미줄을 침' },
  moth:       { name: '나방',     color: '#e2e8f0', max: 2, doing: '빛에 모여듦' },
};
const CREATURE_ORDER = Object.keys(CREATURES);
