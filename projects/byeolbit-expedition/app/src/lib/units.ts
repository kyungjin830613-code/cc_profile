// 별 요정 12단계와 먹구름 이름·색. 모두 이 게임을 위해 새로 지은 것이다.

export interface UnitInfo {
  tier: number;
  name: string;
  color: string;
  /** 테두리·그림자용 진한 색 */
  deep: string;
  line: string;
}

export const UNITS: UnitInfo[] = [
  { tier: 1, name: '티끌별', color: '#ffe9a3', deep: '#e7c25a', line: '부르면 제일 먼저 오는 작은 별' },
  { tier: 2, name: '콩알별', color: '#ffd27a', deep: '#e0a43a', line: '콩알만 해도 반짝임은 진심' },
  { tier: 3, name: '꼬마별', color: '#ffb59b', deep: '#e07f5f', line: '볼이 발그레한 막내' },
  { tier: 4, name: '초롱별', color: '#ff9fc0', deep: '#d9668f', line: '초롱불처럼 길을 밝혀요' },
  { tier: 5, name: '방울별', color: '#d3a8ff', deep: '#9a68dc', line: '움직일 때마다 딸랑' },
  { tier: 6, name: '샛별', color: '#9cc3ff', deep: '#5d8fe0', line: '새벽을 제일 먼저 알려요' },
  { tier: 7, name: '달무리별', color: '#86e6d6', deep: '#3fb3a0', line: '달 둘레를 도는 고리를 가졌어요' },
  { tier: 8, name: '꽃별', color: '#b4ec86', deep: '#73b845', line: '지나간 자리에 꽃이 피어요' },
  { tier: 9, name: '금별', color: '#ffd84d', deep: '#d19f00', line: '원정대의 든든한 맏언니' },
  { tier: 10, name: '혜성별', color: '#ff9a7a', deep: '#de5f3c', line: '꼬리를 휘날리며 날아요' },
  { tier: 11, name: '은하별', color: '#c19bff', deep: '#8458e0', line: '작은 은하를 품고 다녀요' },
  { tier: 12, name: '새벽왕별', color: '#fff6d8', deep: '#f0b429', line: '밤하늘의 먹구름을 모두 걷어 내는 별' },
];

export function unitInfo(tier: number): UnitInfo {
  return UNITS[Math.min(Math.max(1, Math.floor(tier)), UNITS.length) - 1];
}

export interface EnemyInfo {
  name: string;
  body: string;
  shade: string;
}

const ENEMIES: EnemyInfo[] = [
  { name: '안개뭉치', body: '#a9b1c9', shade: '#7f88a6' },
  { name: '먹구름', body: '#7d86a3', shade: '#59617f' },
  { name: '비구름', body: '#6f8fb0', shade: '#4d6b8c' },
  { name: '눈구름', body: '#b8c6dc', shade: '#8798b4' },
  { name: '천둥구름', body: '#6b6890', shade: '#4a4770' },
];

/** 10스테이지마다 다른 구름. 보스는 '큰' + 이름 */
export function enemyInfo(stage: number): EnemyInfo {
  return ENEMIES[Math.floor((Math.max(1, stage) - 1) / 10) % ENEMIES.length];
}
