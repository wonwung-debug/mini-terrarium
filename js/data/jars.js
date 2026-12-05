// 병 정의. insets[r] = 내부 r행에서 유리벽이 안쪽으로 들어온 칸 수 (위 → 아래)
// 아래 3행은 흙, 그 위 1행은 이끼가 번지는 바닥.
const fill = (n, v) => Array(n).fill(v);

const JARS = {
  mason: {
    id: 'mason', name: '메이슨', sizeText: '24×22', w: 24,
    lid: true, shoulder: true, evap: 12, unlock: 0,
    insets: [2, 1, ...fill(20, 0)],
  },
  bowl: {
    id: 'bowl', name: '라운드 볼', sizeText: '22×20', w: 22,
    lid: true, shoulder: true, evap: 10, unlock: 30,
    insets: [5, 3, 2, 1, ...fill(13, 0), 1, 2, 3],
  },
  flask: {
    id: 'flask', name: '플라스크', sizeText: '목 8 → 22×28', w: 22,
    lid: false, shoulder: false, evap: 4, unlock: 80,
    insets: [...fill(10, 7), 6, 5, 4, 3, 2, 1, 0, ...fill(11, 0)],
  },
  greenhouse: {
    id: 'greenhouse', name: '미니 온실', sizeText: '24×32', w: 24,
    lid: true, shoulder: false, roof: true, head: 6, evap: 8, unlock: 150,
    insets: fill(32, 0),
  },
};
for (const j of Object.values(JARS)) j.h = j.insets.length;
const JAR_ORDER = ['mason', 'bowl', 'flask', 'greenhouse'];
