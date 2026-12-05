// 식물 18종. stages = [1단계, 2단계, 3단계(최종), 4단계(과성장)] 각 줄 배열.
// 공백은 투명. 4단계의 x { } ; ~ 는 과성장 칸(갈색)이며 다듬기로 한 칸씩 잘라낸다.
// kind: art(아트 단계형) / stem(줄기 식물: 3단계 뒤 줄기가 계속 자람) / spread(이끼, 바닥에 번짐) / vine(아이비, 계속 자람)
const OVER_CHARS = 'x{};~';

const PLANTS = [
  { id: 'moon_bamboo', name: '달빛 대나무', cat: 'plant', kind: 'stem', stem: [' = ', ' | '], light: 'shade', hmin: 50, hmax: 70,
    color: '#86efac', glow: { chars: '=', color: '#bfdbfe' },
    stages: [['^'], ['|', '=', '|'],
      ['\\|/', ' | ', ' = ', ' | ', ' = ', ' | '],
      ['~}~', '{x{', '\\|/', ' | ', ' = ', ' | ']] },

  { id: 'silk_moss', name: '비단 이끼', cat: 'moss', kind: 'spread', light: 'shade', hmin: 70, hmax: 90,
    color: '#34d399', small: '.,.', mid: ',;,.', pattern: 'wWw,mMm,', overAt: [3, 7], over: '}{' },

  { id: 'red_mushroom', name: '붉은 갱버섯', cat: 'moss', kind: 'art', light: 'shade', hmin: 80, hmax: 100,
    color: '#f87171', glow: { all: true, color: '#60a5fa' },
    stages: [['.'], ['(o)', ' | '],
      ['.-----.', '(  o  )', '   |   ', '   |   '],
      ['x-----x', '(  x  )', '   |   ', '   |   ']] },

  { id: 'boston_fern', name: '보스턴 고사리', cat: 'plant', kind: 'art', light: 'shade', hmin: 70, hmax: 90,
    color: '#a3e635',
    stages: [[','], ['\\ | /', ' \\|/ ', '  |  '],
      [' \\ \\ | / /', '  \\ \\|/ /', '-----|-----', '     |'],
      [' x \\ | / x', '  ~ \\|/ ~', '-----|-----', '     |']] },

  { id: 'fittonia', name: '피토니아', cat: 'plant', kind: 'art', light: 'shade', hmin: 70, hmax: 90,
    color: '#22c55e', accent: { chars: '*', color: '#fb7185' },
    stages: [['v', '|'], ['\\Y/', ' | '],
      [' * ', '\\Y/', ' | ', ' | '],
      ['~Y~', ' ; ', ' | ']] },

  { id: 'ivy', name: '아이비', cat: 'plant', kind: 'vine', light: 'shade', hmin: 50, hmax: 80,
    color: '#15803d',
    stages: [['.'], ['~. ', '~v~'], ['~v~ ', ' ~v~', '~v~ ']] },

  { id: 'parlor_palm', name: '테이블 야자', cat: 'plant', kind: 'stem', stem: ['    |    '], light: 'shade', hmin: 50, hmax: 70,
    color: '#10b981', brownColor: '#b45309',
    stages: [['|', '|'], ['|/', '| ', '| '],
      ['  .-^-.  ', ' / /|\\ \\ ', '    |    ', '    |    '],
      [' ~.-^-.~ ', 'x  /|\\  x', '    |    ', '   ;|    ', '    |;   ']] },

  { id: 'babys_tears', name: '아기눈물풀', cat: 'plant', kind: 'art', light: 'sun', hmin: 60, hmax: 80,
    color: '#4ade80', brownColor: '#78350f', accent: { chars: '*', color: '#f0fdf4' },
    stages: [['.o.'], [' oo ', 'oo*o'],
      [' o* ', ' oo ', 'oooo'],
      [' ;x  ', ' ;x; ', ';x;oo']] },

  { id: 'lotus_moss', name: '연꽃이끼', cat: 'moss', kind: 'spread', light: 'sun', hmin: 80, hmax: 100,
    color: '#a3e635', brownColor: '#713f12', small: '~o~', mid: 'oo~', pattern: 'oOooOooOo', overAt: [0, 4], over: 'xX' },

  { id: 'blue_star', name: '블루 스타 고사리', cat: 'plant', kind: 'art', light: 'shade', hmin: 60, hmax: 80, wet: true,
    color: '#2dd4bf',
    stages: [[','], ['(  |  )', "`--|--'"],
      ['~  (  )  ~', ' \\  ||  / ', "   `-/-'  "],
      ['x  (  )  x', ' ;  ||  ; ', "   `~/~'  "]] },

  { id: 'jewel_orchid', name: '엔제링 티어스', cat: 'plant', kind: 'art', light: 'sun', hmin: 50, hmax: 70, wet: true,
    color: '#15803d', accent: { chars: '*.', color: '#facc15' },
    stages: [['.v.'], ['  */ ', '--v--'],
      [' .*. ', '  */ ', '--Y--'],
      [' ;x; ', '  ;/ ', '-~Y~-']] },

  { id: 'mini_rosette', name: '바위솔', cat: 'plant', kind: 'art', light: 'sun', hmin: 30, hmax: 50, wet: true,
    color: '#84cc16', accent: { chars: '*', color: '#f472b6' },
    stages: [['o'], ['(o)'],
      [' .*. ', ' (o) '],
      [' ;x; ', '{xox}']] },

  { id: 'ficus', name: '미니 고무나무', cat: 'plant', kind: 'stem', stem: ['   |   '], light: 'sun', hmin: 40, hmax: 60, wet: true,
    color: '#22c55e', accent: { chars: '|', color: '#a16207' },
    stages: [['v', '|'], ['.o.', ' | ', ' | '],
      [' .oOo. ', '(oOoOo)', '   |   ', '   |   ', '   |   '],
      [' ~xOx~ ', '{oOoOo}', '   |   ', '  ;|   ', '   |;  ']] },

  { id: 'asparagus_fern', name: '아스파라거스 고사리', cat: 'plant', kind: 'art', light: 'shade', hmin: 50, hmax: 70,
    color: '#86efac', brownColor: '#854d0e',
    stages: [['|'], ['. | .', '  |  '],
      ['. , | , .', '  . |/ . ', '    |    '],
      ['x ; | ; x', '  ~ |/ ~ ', '    |    ']] },

  { id: 'norfolk_pine', name: '테이블 소나무', cat: 'plant', kind: 'stem', stem: ['    |   '], light: 'sun', hmin: 40, hmax: 60, wet: true,
    color: '#059669',
    stages: [['^', '|'], ['/|', '/|', ' |'],
      ['   /|   ', '  //|\\  ', ' ///|\\  ', '    |   '],
      ['   ~|~  ', ' x//|\\x ', ';///|\\; ', '    |   ']] },

  // 건조에 강한 바닥 이끼 3종 (습도 30~60% 식물과 함께 키우기용)
  { id: 'haircap_moss', name: '솔이끼', cat: 'moss', kind: 'spread', light: 'sun', hmin: 40, hmax: 60, isNew: true,
    color: '#65a30d', small: ".'.", mid: "i'i,", pattern: "iIi'iIi,", overAt: [3, 7], over: '}{' },

  { id: 'silver_moss', name: '은이끼', cat: 'moss', kind: 'spread', light: 'sun', hmin: 30, hmax: 50, isNew: true,
    color: '#a3b18a', small: '.^.', mid: "^'^,", pattern: "^^'^^,", overAt: [2, 5], over: 'xX' },

  { id: 'feather_moss', name: '깃털이끼', cat: 'moss', kind: 'spread', light: 'shade', hmin: 40, hmax: 60, isNew: true,
    color: '#4d7c0f', small: '.~.', mid: '~,~;', pattern: '~v~;~v~,', overAt: [3, 7], over: '}{' },

  // 신규 3종 (특징·아트는 임시안)
  { id: 'moon_fern', name: '달빛 고사리', cat: 'plant', kind: 'art', light: 'shade', hmin: 60, hmax: 85, isNew: true,
    color: '#a5b4fc', glow: { chars: '\\/)(', color: '#e0e7ff' },
    stages: [[','], ['\\|/', ' | '],
      [')\\ | /(', '  \\|/  ', '   |   '],
      ['x\\ | /x', '  ~|~  ', '   |   ']] },

  { id: 'glass_tree', name: '유리 가지 나무', cat: 'plant', kind: 'stem', stem: ['  |  '], light: 'sun', hmin: 40, hmax: 60, isNew: true,
    color: '#a5f3fc', accent: { chars: '<>', color: '#f0f9ff' },
    stages: [["'"], ['\\ /', ' Y ', ' | '],
      ['<> <>', ' \\ / ', '  Y  ', '  |  '],
      ['x> <x', ' \\ / ', '  Y  ', '  ;  ']] },

  { id: 'silver_palm', name: '은잎 종려', cat: 'plant', kind: 'stem', stem: ['   |   '], light: 'sun', hmin: 50, hmax: 70, isNew: true,
    color: '#cbd5e1',
    stages: [['|'], ['\\|/', ' | '],
      ['--\\|/--', '  /|\\  ', '   |   ', '   |   '],
      ['~-\\|/-~', '  x|x  ', '   |   ', '   ;   ']] },
];

const PLANT_MAP = Object.fromEntries(PLANTS.map(p => [p.id, p]));
