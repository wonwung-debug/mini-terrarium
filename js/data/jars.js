// 병 정의. insets[r] = 내부 r행에서 유리벽이 안쪽으로 들어온 칸 수 (위 → 아래)
// 아래 3행은 흙, 그 위 1행은 이끼가 번지는 바닥.
const fill = (n, v) => Array(n).fill(v);

const JARS = {
  mason: {
    id: 'mason', name: '메이슨', sizeText: '24×22', w: 24,
    lid: true, shoulder: true, evap: 12, unlock: 0,
    insets: [2, 1, ...fill(20, 0)],
  },
  // 가로로 넓은 둥근 어항: 입구가 좁고 가운데가 불룩, 바닥으로 갈수록 다시 좁아짐
  bowl: {
    id: 'bowl', name: '라운드 볼', sizeText: '32×16', w: 32,
    lid: true, shoulder: true, evap: 10, unlock: 30,
    insets: [6, 4, 2, 1, ...fill(8, 0), 1, 2, 3, 4],
  },
  // 삼각 플라스크: 짧은 목 → 한 줄에 한 칸씩 고르게 넓어지는 원뿔 → 평평한 바닥
  flask: {
    id: 'flask', name: '플라스크', sizeText: '목 8 → 26×22', w: 26,
    lid: false, shoulder: false, evap: 4, unlock: 80,
    insets: [...fill(5, 9), 8, 7, 6, 5, 4, 3, 2, 1, 0, ...fill(8, 0)],
  },
  greenhouse: {
    id: 'greenhouse', name: '미니 온실', sizeText: '24×16', w: 24,
    lid: true, shoulder: false, roof: true, head: 6, evap: 8, unlock: 150,
    insets: fill(16, 0),
  },
};
for (const j of Object.values(JARS)) j.h = j.insets.length;
const JAR_ORDER = ['mason', 'bowl', 'flask', 'greenhouse'];
