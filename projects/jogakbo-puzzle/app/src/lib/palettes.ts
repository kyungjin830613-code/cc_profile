// 무늬 모으기: 천 색 묶음(팔레트). 꾸미기만 바뀌고 점수·난이도에는 영향이 없다.
// 해금 조건은 누적 바느질 줄 수, 오늘의 보자기 최고 연속 일수, 끝낸 판 수 중 하나.
// 색 이름은 전통 색 이름을 빌려 왔고, 색 값은 화면 대비를 보고 새로 골랐다.

export type Requirement = { kind: 'start' } | { kind: 'lines'; n: number } | { kind: 'streak'; n: number } | { kind: 'games'; n: number };

export interface Palette {
  id: string;
  name: string;
  desc: string;
  /** 천 색 6개(1~6번) */
  colors: readonly [string, string, string, string, string, string];
  req: Requirement;
}

export const PALETTES: readonly Palette[] = [
  { id: 'spring', name: '봄 마당', desc: '처음 받는 기본 천', colors: ['#d9534f', '#f0a43a', '#5b9a5d', '#3f6fb5', '#9a5fb0', '#e07fa0'], req: { kind: 'start' } },
  { id: 'indigo', name: '쪽빛 바다', desc: '쪽물 들인 푸른 천', colors: ['#1f4e8c', '#3a7cc4', '#6aa9d8', '#2f8f9d', '#7d8fc9', '#a7c4e0'], req: { kind: 'lines', n: 30 } },
  { id: 'maple', name: '단풍 저고리', desc: '가을 산 빛깔', colors: ['#b3412c', '#d9752f', '#e8a93c', '#8c5a3c', '#c45f6b', '#6f7d3a'], req: { kind: 'games', n: 5 } },
  { id: 'lotus', name: '연꽃 연못', desc: '분홍 꽃잎과 연잎', colors: ['#e58fa8', '#c95d86', '#f2c1cf', '#4f9a6f', '#86c29a', '#d3a1c9'], req: { kind: 'lines', n: 100 } },
  { id: 'obang', name: '오방색', desc: '청·적·황·백·흑 다섯 빛', colors: ['#2459a8', '#c8322b', '#e8b425', '#f4efe4', '#2a2a2e', '#3f8d5a'], req: { kind: 'streak', n: 3 } },
  { id: 'ramie', name: '달빛 모시', desc: '은은한 모시 결', colors: ['#b8b2a2', '#8d9aa6', '#c9b994', '#7c8b7a', '#a59bb8', '#d6cfc0'], req: { kind: 'lines', n: 250 } },
  { id: 'saekdong', name: '색동', desc: '줄줄이 고운 색동 소매', colors: ['#e2463f', '#f3a531', '#f5d33c', '#4caf6b', '#3a78c8', '#a45bc0'], req: { kind: 'streak', n: 7 } },
  { id: 'snow', name: '눈꽃 겨울', desc: '하얀 눈과 소나무', colors: ['#e9eef3', '#9fb7cc', '#5f7f99', '#2f5d50', '#8fb39a', '#c9d6e2'], req: { kind: 'lines', n: 500 } },
];

export const DEFAULT_PALETTE = 'spring';

export interface UnlockStats {
  totalLines: number;
  bestStreak: number;
  gamesPlayed: number;
}

export function isUnlocked(p: Palette, s: UnlockStats): boolean {
  switch (p.req.kind) {
    case 'start':
      return true;
    case 'lines':
      return s.totalLines >= p.req.n;
    case 'streak':
      return s.bestStreak >= p.req.n;
    case 'games':
      return s.gamesPlayed >= p.req.n;
  }
}

export function unlockedIds(s: UnlockStats): string[] {
  return PALETTES.filter((p) => isUnlocked(p, s)).map((p) => p.id);
}

/** before → after 사이에 새로 열린 무늬 */
export function newlyUnlocked(before: UnlockStats, after: UnlockStats): Palette[] {
  return PALETTES.filter((p) => !isUnlocked(p, before) && isUnlocked(p, after));
}

export function reqText(r: Requirement): string {
  switch (r.kind) {
    case 'start':
      return '처음부터';
    case 'lines':
      return `바느질 ${r.n}줄`;
    case 'streak':
      return `오늘의 보자기 ${r.n}일 연속`;
    case 'games':
      return `${r.n}판 끝내기`;
  }
}

/** 다음 목표까지 진행도 0~1 */
export function progress(p: Palette, s: UnlockStats): number {
  switch (p.req.kind) {
    case 'start':
      return 1;
    case 'lines':
      return Math.min(1, s.totalLines / p.req.n);
    case 'streak':
      return Math.min(1, s.bestStreak / p.req.n);
    case 'games':
      return Math.min(1, s.gamesPlayed / p.req.n);
  }
}

export function paletteById(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}
