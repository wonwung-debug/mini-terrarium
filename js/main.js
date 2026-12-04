// 0단계: 빈 메이슨 병(내부 24×22)을 ASCII 그리드로 그린다.

const JAR = { name: '메이슨', w: 24, h: 22, soilRows: 3 };

// 그리드 한 칸 = { ch, cls }
function makeGrid(w, h) {
  return Array.from({ length: h }, () =>
    Array.from({ length: w }, () => ({ ch: ' ', cls: '' })));
}

function put(grid, x, y, text, cls) {
  for (let i = 0; i < text.length; i++) {
    const row = grid[y];
    if (row && row[x + i]) row[x + i] = { ch: text[i], cls };
  }
}

function buildMasonJar(jar) {
  const W = jar.w + 2;            // 양쪽 유리벽
  const SH = 2;                   // 어깨(둥근 상단) 줄 수
  const H = jar.h + 3;            // 뚜껑 + 목 + 바닥
  const g = makeGrid(W, H);

  // 뚜껑: 목보다 양쪽 한 칸씩 좁게
  put(g, SH + 2, 0, '.' + '='.repeat(W - 2 * SH - 6) + '.', 'lid');
  // 목
  put(g, SH + 1, 1, '.' + '-'.repeat(W - 2 * SH - 4) + '.', 'glass');

  // 어깨 → 몸통
  const top = 2;
  for (let r = 0; r < jar.h; r++) {
    const inset = Math.max(0, SH - r);       // 위쪽일수록 안으로
    const [l, rr] = inset > 0 ? ['/', '\\'] : ['|', '|'];
    put(g, inset, top + r, l, 'glass');
    put(g, W - 1 - inset, top + r, rr, 'glass');
  }

  // 흙 3층 (아래에서부터 #, ;, :)
  const soil = [[':', 'soil1'], [';', 'soil2'], ['#', 'soil3']];
  soil.forEach(([ch, cls], i) => {
    const y = top + jar.h - jar.soilRows + i;
    put(g, 1, y, ch.repeat(jar.w), cls);
  });

  // 바닥
  put(g, 1, H - 1, "'" + '-'.repeat(W - 4) + "'", 'glass');
  return g;
}

function esc(c) {
  return c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c;
}

function renderGrid(grid) {
  return grid.map(row => {
    let html = '', cur = null, buf = '';
    const flush = () => {
      if (!buf) return;
      html += cur ? `<span class="${cur}">${buf}</span>` : buf;
      buf = '';
    };
    for (const cell of row) {
      if (cell.cls !== cur) { flush(); cur = cell.cls; }
      buf += esc(cell.ch);
    }
    flush();
    return html;
  }).join('\n');
}

function log(msg) {
  const li = document.createElement('li');
  li.textContent = `[00:00] ${msg}`;
  document.getElementById('log').prepend(li);
}

document.getElementById('jar').innerHTML = renderGrid(buildMasonJar(JAR));
log(`${JAR.name} 병이 준비되었습니다.`);
