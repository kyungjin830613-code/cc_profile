// 경기 규칙 계산(화면과 떨어진 순수 함수). 테스트: score.test.ts, 규칙 근거: docs/RULES.md
// 점수는 세트마다 '누가 땄나(0|1)' 목록으로만 저장하고, 나머지는 모두 다시 계산한다(되돌리기가 항상 정확).
export type Side = 0 | 1;
export type SportId = 'badminton' | 'tabletennis' | 'volleyball' | 'custom';
export type Serve = { kind: 'winner' } | { kind: 'every'; n: number };
export type Rule = {
  sport: SportId;
  target: number;
  finalTarget: number;
  winBy: 1 | 2;
  cap: number | null;
  bestOf: 1 | 3 | 5 | 7;
  serve: Serve;
  /** 다음 세트 첫 서브: 앞 세트 이긴 쪽 / 번갈아 */
  setFirst: 'prevWinner' | 'alternate';
  /** 마지막 세트에서 한쪽이 이 점수가 되면 코트를 바꾼다 */
  midSwap: number | null;
};

export const SPORTS: { id: SportId; name: string; bestOfs: Rule['bestOf'][] }[] = [
  { id: 'badminton', name: '배드민턴', bestOfs: [1, 3] },
  { id: 'tabletennis', name: '탁구', bestOfs: [3, 5, 7] },
  { id: 'volleyball', name: '배구', bestOfs: [3, 5] },
  { id: 'custom', name: '직접 정하기', bestOfs: [1, 3, 5, 7] },
];
export const sportName = (id: SportId): string => SPORTS.find((s) => s.id === id)?.name ?? '경기';

export function preset(sport: SportId): Rule {
  switch (sport) {
    case 'badminton':
      return { sport, target: 21, finalTarget: 21, winBy: 2, cap: 30, bestOf: 3, serve: { kind: 'winner' }, setFirst: 'prevWinner', midSwap: 11 };
    case 'tabletennis':
      return { sport, target: 11, finalTarget: 11, winBy: 2, cap: null, bestOf: 5, serve: { kind: 'every', n: 2 }, setFirst: 'alternate', midSwap: 5 };
    case 'volleyball':
      return { sport, target: 25, finalTarget: 15, winBy: 2, cap: null, bestOf: 5, serve: { kind: 'winner' }, setFirst: 'alternate', midSwap: 8 };
    default:
      return { sport: 'custom', target: 15, finalTarget: 15, winBy: 2, cap: null, bestOf: 3, serve: { kind: 'winner' }, setFirst: 'alternate', midSwap: null };
  }
}
export const TARGET_MIN = 5;
export const TARGET_MAX = 50;
export const NAME_MAX = 10;
export const RECORD_MAX = 30;

/** 이기려면 필요한 세트 수 */
export const setsToWin = (bestOf: number): number => Math.floor(bestOf / 2) + 1;
const other = (s: Side): Side => (s === 0 ? 1 : 0);

/** 세트 승자: 목표 점수 이상 + 정한 점수 차, 또는 최대 점수에 먼저 닿으면 */
export function setWinner(a: number, b: number, target: number, winBy: number, cap: number | null): Side | null {
  if (cap !== null && a >= cap) return 0;
  if (cap !== null && b >= cap) return 1;
  if (a >= target && a - b >= winBy) return 0;
  if (b >= target && b - a >= winBy) return 1;
  return null;
}

/** 세트 i(0부터)가 마지막 세트인지 */
export const isFinalSet = (rule: Rule, i: number): boolean => i === rule.bestOf - 1;
export const targetOf = (rule: Rule, i: number): number => (isFinalSet(rule, i) ? rule.finalTarget : rule.target);
/** 마지막 세트 최대 점수: 배드민턴처럼 최대 점수가 있으면 목표와의 차이를 그대로 둔다 */
const capOf = (rule: Rule, i: number): number | null => (rule.cap === null ? null : rule.cap - rule.target + targetOf(rule, i));

export type Match = {
  rule: Rule;
  names: [string, string];
  /** 첫 세트 첫 서브 */
  first: Side;
  /** 세트마다 득점한 쪽 목록 */
  points: Side[][];
  startedAt: number;
};

export type SetResult = { a: number; b: number; winner: Side };
export type State = {
  /** 끝난 세트 */
  done: SetResult[];
  /** 지금 세트 번호(0부터) */
  setNo: number;
  cur: [number, number];
  won: [number, number];
  server: Side;
  /** 지금 세트가 끝났나(다음 세트 누르기 전) */
  setOver: Side | null;
  matchOver: Side | null;
  /** 듀스·세트 포인트·매치 포인트 */
  status: { kind: 'deuce' } | { kind: 'set' | 'match'; side: Side } | null;
};

/** 세트 안에서 서브 차례 */
function serverIn(rule: Rule, i: number, firstOfSet: Side, pts: Side[]): Side {
  if (rule.serve.kind === 'winner') return pts.length ? pts[pts.length - 1] : firstOfSet;
  const n = Math.max(1, rule.serve.n);
  const t = pts.length;
  let a = 0;
  let b = 0;
  for (const p of pts) {
    if (p === 0) a++;
    else b++;
  }
  const tg = targetOf(rule, i);
  // 둘 다 목표-1 이상(10:10 같은 듀스 구간)이면 1점마다 교대
  if (rule.winBy === 2 && a >= tg - 1 && b >= tg - 1) {
    const t0 = 2 * (tg - 1);
    const base = Math.floor(t0 / n) % 2 === 0 ? firstOfSet : other(firstOfSet);
    return (t - t0) % 2 === 0 ? base : other(base);
  }
  return Math.floor(t / n) % 2 === 0 ? firstOfSet : other(firstOfSet);
}

export function compute(m: Match): State {
  const { rule } = m;
  const done: SetResult[] = [];
  const won: [number, number] = [0, 0];
  let firstOfSet: Side = m.first;
  let prevFirst: Side = m.first;
  let st: State | null = null;
  const sets = m.points.length ? m.points : [[]];
  for (let i = 0; i < sets.length; i++) {
    if (i > 0) {
      const prev = done[i - 1];
      firstOfSet = rule.setFirst === 'prevWinner' && prev ? prev.winner : other(prevFirst);
      prevFirst = firstOfSet;
    }
    const pts = sets[i];
    let a = 0;
    let b = 0;
    let w: Side | null = null;
    for (const p of pts) {
      if (w !== null) break; // 끝난 세트 뒤의 점수는 무시
      if (p === 0) a++;
      else b++;
      w = setWinner(a, b, targetOf(rule, i), rule.winBy, capOf(rule, i));
    }
    const last = i === sets.length - 1;
    if (w !== null) {
      won[w]++;
      if (!last) {
        done.push({ a, b, winner: w });
        continue;
      }
    }
    const matchOver = won[0] >= setsToWin(rule.bestOf) ? 0 : won[1] >= setsToWin(rule.bestOf) ? 1 : null;
    st = { done, setNo: i, cur: [a, b], won, server: serverIn(rule, i, firstOfSet, pts.slice(0, a + b)), setOver: w, matchOver, status: null };
    if (w === null) st.status = statusOf(rule, i, a, b, won);
    break;
  }
  return st!;
}

function statusOf(rule: Rule, i: number, a: number, b: number, won: [number, number]): State['status'] {
  const tg = targetOf(rule, i);
  const cap = capOf(rule, i);
  for (const s of [0, 1] as Side[]) {
    const na = s === 0 ? a + 1 : a;
    const nb = s === 1 ? b + 1 : b;
    if (setWinner(na, nb, tg, rule.winBy, cap) === s) return { kind: won[s] + 1 >= setsToWin(rule.bestOf) ? 'match' : 'set', side: s };
  }
  if (rule.winBy === 2 && a === b && a >= tg - 1) return { kind: 'deuce' };
  return null;
}

/** 한 점 더하기(세트·경기가 끝났으면 그대로) */
export function addPoint(m: Match, side: Side): Match {
  const s = compute(m);
  if (s.setOver !== null || s.matchOver !== null) return m;
  const points = m.points.length ? m.points.map((p) => [...p]) : [[]];
  points[points.length - 1].push(side);
  return { ...m, points };
}
/** 다음 세트 시작 */
export function nextSet(m: Match): Match {
  const s = compute(m);
  if (s.setOver === null || s.matchOver !== null) return m;
  return { ...m, points: [...m.points, []] };
}
/** 되돌리기: 빈 새 세트면 세트를 닫기 전으로, 아니면 마지막 점수 빼기 */
export function undo(m: Match): Match {
  const points = m.points.map((p) => [...p]);
  if (!points.length) return m;
  const last = points[points.length - 1];
  if (last.length === 0) {
    if (points.length === 1) return m;
    points.pop();
  } else last.pop();
  return { ...m, points };
}
export const canUndo = (m: Match): boolean => m.points.some((p) => p.length > 0);

/** 마지막 세트 중간 코트 바꾸기: 이번 점수로 한쪽이 처음 midSwap에 닿았나 */
export function midSwapNow(before: State, after: State, rule: Rule): boolean {
  if (rule.midSwap === null || !isFinalSet(rule, after.setNo) || before.setNo !== after.setNo) return false;
  const mb = Math.max(...before.cur);
  const ma = Math.max(...after.cur);
  return mb < rule.midSwap && ma >= rule.midSwap;
}

// ───── 기록 ─────
export type Rec = { id: string; sport: SportId; names: [string, string]; sets: [number, number][]; winner: Side | null; at: number };
let seq = 0;
export const newId = (now: number): string => `r${now.toString(36)}${(seq++).toString(36)}`;
export function toRecord(m: Match, now: number): Rec {
  const s = compute(m);
  const sets: [number, number][] = s.done.map((d) => [d.a, d.b]);
  if (s.cur[0] + s.cur[1] > 0) sets.push([s.cur[0], s.cur[1]]);
  return { id: newId(now), sport: m.rule.sport, names: m.names, sets, winner: s.matchOver, at: now };
}

export function cleanName(s: string): string {
  return Array.from(s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trimStart()).slice(0, NAME_MAX).join('');
}

// ───── 날짜(한국 시간) ─────
const KST = 9 * 3600 * 1000;
export function whenText(ms: number, now: number): string {
  const d = new Date(ms + KST);
  const n = new Date(now + KST);
  const day = Math.floor((ms + KST) / 86400000);
  const today = Math.floor((now + KST) / 86400000);
  const hm = `${d.getUTCHours() < 12 ? '오전' : '오후'} ${d.getUTCHours() % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  if (day === today) return `오늘 ${hm}`;
  if (day === today - 1) return `어제 ${hm}`;
  if (d.getUTCFullYear() === n.getUTCFullYear()) return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

// ───── 저장 복원 ─────
export type Setup = { sport: SportId; names: [string, string]; bestOf: Rule['bestOf']; first: Side; rule: Rule };
export type Data = { v: 1; match: Match | null; records: Rec[]; setup: Setup | null };
export const emptyData = (): Data => ({ v: 1, match: null, records: [], setup: null });

const SPORT_IDS: SportId[] = ['badminton', 'tabletennis', 'volleyball', 'custom'];
const int = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const side = (v: unknown): Side | null => (v === 0 || v === 1 ? v : null);
const names = (v: unknown): [string, string] | null => {
  if (!Array.isArray(v) || v.length !== 2 || v.some((x) => typeof x !== 'string')) return null;
  return [cleanName(v[0]).trim() || 'A팀', cleanName(v[1]).trim() || 'B팀'];
};
export function cleanRule(o: unknown): Rule | null {
  if (!o || typeof o !== 'object') return null;
  const x = o as Record<string, unknown>;
  const sport = SPORT_IDS.includes(x.sport as SportId) ? (x.sport as SportId) : null;
  if (!sport) return null;
  const base = preset(sport);
  const target = int(x.target, TARGET_MIN, TARGET_MAX) ?? base.target;
  const finalTarget = int(x.finalTarget, TARGET_MIN, TARGET_MAX) ?? target;
  const winBy = x.winBy === 1 ? 1 : 2;
  const capRaw = x.cap === null ? null : int(x.cap, target + 1, 99);
  const cap = x.cap === null ? null : (capRaw ?? base.cap);
  const bestOf = ([1, 3, 5, 7] as const).find((n) => n === x.bestOf) ?? base.bestOf;
  const sv = x.serve as Record<string, unknown> | undefined;
  const serve: Serve = sv && sv.kind === 'every' ? { kind: 'every', n: int(sv.n, 1, 10) ?? 2 } : { kind: 'winner' };
  const setFirst = x.setFirst === 'prevWinner' ? 'prevWinner' : 'alternate';
  const midSwap = x.midSwap === null ? null : (int(x.midSwap, 1, TARGET_MAX) ?? base.midSwap);
  return { sport, target, finalTarget, winBy, cap, bestOf, serve, setFirst, midSwap };
}
function cleanMatch(o: unknown): Match | null {
  if (!o || typeof o !== 'object') return null;
  const x = o as Record<string, unknown>;
  const rule = cleanRule(x.rule);
  const nm = names(x.names);
  const first = side(x.first);
  if (!rule || !nm || first === null || !Array.isArray(x.points)) return null;
  const points: Side[][] = [];
  for (const set of x.points.slice(0, rule.bestOf)) {
    if (!Array.isArray(set)) return null;
    points.push(set.filter((p): p is Side => p === 0 || p === 1).slice(0, 400));
  }
  const startedAt = typeof x.startedAt === 'number' && x.startedAt > 0 ? x.startedAt : Date.now();
  const m: Match = { rule, names: nm, first, points: points.length ? points : [[]], startedAt };
  // 다시 계산해 남는 점수(끝난 세트 뒤 점수 등)를 정리
  const s = compute(m);
  const tidy = m.points.slice(0, s.setNo + 1);
  tidy[s.setNo] = tidy[s.setNo].slice(0, s.cur[0] + s.cur[1]);
  for (let i = 0; i < s.setNo; i++) tidy[i] = tidy[i].slice(0, s.done[i].a + s.done[i].b);
  return { ...m, points: tidy };
}
function cleanRec(o: unknown): Rec | null {
  if (!o || typeof o !== 'object') return null;
  const x = o as Record<string, unknown>;
  const sport = SPORT_IDS.includes(x.sport as SportId) ? (x.sport as SportId) : null;
  const nm = names(x.names);
  if (typeof x.id !== 'string' || !sport || !nm || !Array.isArray(x.sets) || typeof x.at !== 'number') return null;
  const sets = x.sets.filter((s): s is [number, number] => Array.isArray(s) && s.length === 2 && s.every((n) => int(n, 0, 999) !== null)).slice(0, 7);
  return { id: x.id, sport, names: nm, sets, winner: side(x.winner), at: x.at };
}
export type Restored = { data: Data; broken: boolean };
export function restore(raw: string | null): Restored {
  const d = emptyData();
  if (!raw) return { data: d, broken: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) return { data: d, broken: true };
    d.match = cleanMatch(o.match);
    if (Array.isArray(o.records)) {
      const seen = new Set<string>();
      for (const r of o.records) {
        const c = cleanRec(r);
        if (!c || seen.has(c.id)) continue;
        seen.add(c.id);
        d.records.push(c);
        if (d.records.length >= RECORD_MAX) break;
      }
    }
    if (o.setup && typeof o.setup === 'object') {
      const s = o.setup as Record<string, unknown>;
      const rule = cleanRule(s.rule);
      const nm = names(s.names);
      const first = side(s.first);
      if (rule && nm && first !== null) d.setup = { sport: rule.sport, names: nm, bestOf: rule.bestOf, first, rule };
    }
    return { data: d, broken: false };
  } catch {
    return { data: d, broken: true };
  }
}
export const serialize = (d: Data): string => JSON.stringify(d);
