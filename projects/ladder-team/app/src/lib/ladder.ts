// 사다리: 세로줄 n개, 가로줄(rung)은 무작위. 같은 시작값이면 같은 사다리.
// 공정함: 사다리 모양과 상관없이 아래 결과 칸의 순서를 고르게 섞는다(Fisher–Yates).
// 어떤 사다리든 '고르게 섞인 결과 순서'와 합치면 사람마다 모든 결과가 같은 확률이 된다.
import { rng } from './rng';

export const LADDER_MIN = 2;
export const LADDER_MAX = 12;

export type Ladder = {
  n: number;
  rows: number;
  /** rungs[r][g] = r번째 줄에서 g와 g+1 세로줄을 잇는 가로줄이 있는지 */
  rungs: boolean[][];
  /** bottom[k] = k번째 세로줄 아래에 놓인 결과의 번호(입력한 결과 목록의 몇 번째인지) */
  bottom: number[];
};

export const rowsFor = (n: number) => (n <= 4 ? 9 : n <= 8 ? 11 : 13);

export function buildLadder(n: number, seed: number): Ladder {
  const N = Math.max(LADDER_MIN, Math.min(LADDER_MAX, Math.floor(n)));
  const R = rowsFor(N);
  const r = rng(seed, 1);
  const rungs: boolean[][] = [];
  for (let y = 0; y < R; y++) {
    const row: boolean[] = [];
    for (let g = 0; g < N - 1; g++) row.push(!row[g - 1] && r.chance(0.42));
    rungs.push(row);
  }
  // 가로줄이 하나도 없는 칸 사이에는 하나씩 놓는다(끊어진 사다리처럼 보이지 않게). 옆 칸과 붙지 않게.
  for (let g = 0; g < N - 1; g++) {
    if (rungs.some((row) => row[g])) continue;
    const free = [];
    for (let y = 0; y < R; y++) if (!rungs[y][g - 1] && !rungs[y][g + 1]) free.push(y);
    const y = free.length ? free[r.int(free.length)] : r.int(R);
    rungs[y][g] = true;
    if (rungs[y][g - 1] !== undefined) rungs[y][g - 1] = false;
    if (rungs[y][g + 1] !== undefined) rungs[y][g + 1] = false;
  }
  const bottom = rng(seed, 2).shuffle(Array.from({ length: N }, (_, i) => i));
  return { n: N, rows: R, rungs, bottom };
}

/** 세로줄 col에서 출발해 내려가며 지나는 칸. path는 [세로줄, 줄 번호] 꼭짓점 목록 */
export function trace(l: Ladder, col: number): { end: number; path: [number, number][] } {
  let c = col;
  const path: [number, number][] = [[c, -1]];
  for (let y = 0; y < l.rows; y++) {
    if (l.rungs[y][c]) {
      path.push([c, y], [c + 1, y]);
      c += 1;
    } else if (c > 0 && l.rungs[y][c - 1]) {
      path.push([c, y], [c - 1, y]);
      c -= 1;
    }
  }
  path.push([c, l.rows]);
  return { end: c, path };
}

/** 사람 i → 결과 번호 */
export function outcomes(l: Ladder): number[] {
  return Array.from({ length: l.n }, (_, i) => l.bottom[trace(l, i).end]);
}

// ── 결과 칸 ──
export type LadderPreset = 'duty' | 'order' | 'custom';
export type LadderSet = { preset: LadderPreset; duty: number; labels: string[] };
export const LABEL_MAX = 8;
export const PASS = '통과';
export const DUTY = '당번';

/** 사람 수에 맞춘 결과 목록. 빈 칸은 '통과' */
export function labelsFor(set: LadderSet, n: number): string[] {
  if (set.preset === 'order') return Array.from({ length: n }, (_, i) => `${i + 1}번`);
  if (set.preset === 'duty') {
    const k = Math.max(1, Math.min(n - 1, set.duty));
    return Array.from({ length: n }, (_, i) => (i < k ? DUTY : PASS));
  }
  return Array.from({ length: n }, (_, i) => set.labels[i]?.trim() || PASS);
}
