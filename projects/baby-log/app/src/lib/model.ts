// 기록의 모양과 계산(오늘 합계·7일·마지막 수유). 판단·평가 없이 '몇 번·몇 ml·몇 시간'만 센다.
import { DAY, addDays, dayStart, overlap } from './time';

export type Kind = 'breast' | 'formula' | 'pumped' | 'diaper' | 'sleep' | 'food' | 'bath' | 'memo';
export const KINDS: Kind[] = ['breast', 'formula', 'pumped', 'diaper', 'sleep', 'food', 'bath', 'memo'];
export const KIND_NAME: Record<Kind, string> = {
  breast: '모유',
  formula: '분유',
  pumped: '유축 수유',
  diaper: '기저귀',
  sleep: '수면',
  food: '이유식',
  bath: '목욕',
  memo: '메모',
};
export const isKind = (x: unknown): x is Kind => typeof x === 'string' && (KINDS as string[]).includes(x);
export const FEEDS: Kind[] = ['breast', 'formula', 'pumped'];
export const isFeed = (k: Kind) => FEEDS.includes(k);

export type Side = 'L' | 'R';
export const SIDE_NAME: Record<Side, string> = { L: '왼쪽', R: '오른쪽' };
export type Diaper = 'pee' | 'poo' | 'both';
export const DIAPERS: Diaper[] = ['pee', 'poo', 'both'];
export const DIAPER_NAME: Record<Diaper, string> = { pee: '소변', poo: '대변', both: '둘 다' };

export type Entry = {
  id: string;
  baby: string;
  kind: Kind;
  /** 시작(또는 그 일이 있었던) 시각 */
  at: number;
  /** 끝 시각(수면·모유) */
  end?: number;
  /** 모유: 쪽별 시간(ms)과 마지막 쪽 */
  l?: number;
  r?: number;
  side?: Side;
  /** 분유·유축 수유 ml */
  ml?: number;
  diaper?: Diaper;
  note?: string;
};

/** 모유 타이머: 쪽마다 쌓인 시간 + 지금 재는 쪽 */
export type BreastRun = { start: number; cur: Side | null; curStart: number | null; l: number; r: number; last: Side };
export type SleepRun = { start: number };
export type Runs = { breast?: BreastRun; sleep?: SleepRun };

export const ML_MAX = 999;
export const SIDE_MAX_MIN = 180;
export const SLEEP_MAX = DAY;
export const NOTE_MAX = 60;

// ── 모유 타이머 ──
export function breastStart(side: Side, now: number): BreastRun {
  return { start: now, cur: side, curStart: now, l: 0, r: 0, last: side };
}

/** 쪽 누르기: 그 쪽을 재고 있으면 멈춤, 아니면 그 쪽으로 바꿔 잼 */
export function breastTap(run: BreastRun, side: Side, now: number): BreastRun {
  const t = settle(run, now);
  if (run.cur === side) return { ...t, cur: null, curStart: null };
  return { ...t, cur: side, curStart: now, last: side };
}

/** 지금까지 잰 시간을 쪽별 합에 넣는다(재는 중이면 지금부터 다시 잼) */
function settle(run: BreastRun, now: number): BreastRun {
  if (!run.cur || run.curStart === null) return run;
  const add = Math.max(0, now - run.curStart);
  return { ...run, l: run.l + (run.cur === 'L' ? add : 0), r: run.r + (run.cur === 'R' ? add : 0), curStart: now };
}

/** 쪽별 시간(재는 중인 것 포함) */
export function breastTimes(run: BreastRun, now: number): { l: number; r: number; total: number } {
  const t = settle(run, now);
  return { l: t.l, r: t.r, total: t.l + t.r };
}

/** 모유 타이머 끝 → 기록 하나 */
export function breastFinish(run: BreastRun, now: number, id: string, baby: string): Entry {
  const { l, r } = breastTimes(run, now);
  return { id, baby, kind: 'breast', at: run.start, end: Math.max(run.start, now), l, r, side: run.last };
}

export function sleepFinish(run: SleepRun, now: number, id: string, baby: string): Entry {
  return { id, baby, kind: 'sleep', at: run.start, end: Math.max(run.start, Math.min(now, run.start + SLEEP_MAX)) };
}

// ── 합계 ──
export type Stats = {
  feeds: number;
  breast: number;
  formula: number;
  pumped: number;
  ml: number;
  breastMs: number;
  diapers: number;
  pee: number;
  poo: number;
  both: number;
  sleepMs: number;
  sleeps: number;
  food: number;
  bath: number;
};

const zero = (): Stats => ({ feeds: 0, breast: 0, formula: 0, pumped: 0, ml: 0, breastMs: 0, diapers: 0, pee: 0, poo: 0, both: 0, sleepMs: 0, sleeps: 0, food: 0, bath: 0 });

/**
 * 하루(day0~day1) 합계. 횟수는 그날 '시작한' 것만 센다.
 * 수면은 그날과 겹친 만큼 더한다(밤 11시~새벽 5시면 어제 1시간 + 오늘 5시간). 켜져 있는 타이머도 지금까지 넣는다.
 */
export function statsFor(entries: Entry[], baby: string, day0: number, day1: number, now: number, runs?: Runs): Stats {
  const s = zero();
  for (const e of entries) {
    if (e.baby !== baby) continue;
    const inDay = e.at >= day0 && e.at < day1;
    if (e.kind === 'sleep') {
      const end = e.end ?? e.at;
      const o = overlap(e.at, end, day0, day1);
      s.sleepMs += o;
      if (inDay) s.sleeps++;
      continue;
    }
    if (!inDay) continue;
    switch (e.kind) {
      case 'breast':
        s.feeds++;
        s.breast++;
        s.breastMs += (e.l ?? 0) + (e.r ?? 0);
        break;
      case 'formula':
      case 'pumped':
        s.feeds++;
        s[e.kind]++;
        s.ml += e.ml ?? 0;
        break;
      case 'diaper':
        s.diapers++;
        if (e.diaper) s[e.diaper]++;
        break;
      case 'food':
        s.food++;
        break;
      case 'bath':
        s.bath++;
        break;
      default:
        break;
    }
  }
  if (runs?.sleep) {
    s.sleepMs += overlap(runs.sleep.start, now, day0, day1);
    if (runs.sleep.start >= day0 && runs.sleep.start < day1) s.sleeps++;
  }
  if (runs?.breast && runs.breast.start >= day0 && runs.breast.start < day1) {
    s.feeds++;
    s.breast++;
    s.breastMs += breastTimes(runs.breast, now).total;
  }
  return s;
}

/** 오늘 합계 */
export const todayStats = (entries: Entry[], baby: string, now: number, runs?: Runs) => statsFor(entries, baby, dayStart(now), addDays(now, 1), now, runs);

export type DayStat = { day: number; stats: Stats };
/** 오늘까지 n일(오래된 날부터) */
export function lastDays(entries: Entry[], baby: string, now: number, n = 7, runs?: Runs): DayStat[] {
  const out: DayStat[] = [];
  for (let k = n - 1; k >= 0; k--) {
    const d0 = addDays(now, -k);
    out.push({ day: d0, stats: statsFor(entries, baby, d0, addDays(d0, 1), now, runs) });
  }
  return out;
}

/** 아기 기록(최근 것부터) */
export const babyEntries = (entries: Entry[], baby: string) => entries.filter((e) => e.baby === baby).sort((a, b) => b.at - a.at);

/** 마지막 수유·기저귀·수면 */
export function lastOf(entries: Entry[], baby: string, pred: (e: Entry) => boolean): Entry | null {
  let best: Entry | null = null;
  for (const e of entries) if (e.baby === baby && pred(e) && (!best || e.at > best.at)) best = e;
  return best;
}

/** 그날과 겹치는 기록(그날 시작했거나, 수면처럼 그날까지 이어진 것), 최근 것부터 */
export function dayEntries(entries: Entry[], baby: string, day0: number, day1: number): Entry[] {
  return entries
    .filter((e) => e.baby === baby && ((e.at >= day0 && e.at < day1) || (e.end !== undefined && e.at < day0 && e.end > day0)))
    .sort((a, b) => b.at - a.at);
}

/** 기록 한 줄 요약(시간 빼고) */
export function entryText(e: Entry): string {
  const mins = (ms: number | undefined) => Math.round((ms ?? 0) / 60000);
  switch (e.kind) {
    case 'breast': {
      const parts: string[] = [];
      if (mins(e.l)) parts.push(`왼쪽 ${mins(e.l)}분`);
      if (mins(e.r)) parts.push(`오른쪽 ${mins(e.r)}분`);
      if (!parts.length) parts.push('1분 미만');
      return `모유 ${parts.join(' · ')}`;
    }
    case 'formula':
    case 'pumped':
      return `${KIND_NAME[e.kind]} ${e.ml ?? 0}ml`;
    case 'diaper':
      return `기저귀 ${e.diaper ? DIAPER_NAME[e.diaper] : ''}`.trim();
    case 'sleep':
      return '수면';
    case 'memo':
      return e.note || '메모';
    default:
      return KIND_NAME[e.kind];
  }
}

/** 고른 아기의 같은 종류 기록이 방금(2초 안) 있었는지: 연타로 두 번 들어가는 것을 막는다 */
export function justAdded(entries: Entry[], e: Pick<Entry, 'baby' | 'kind' | 'diaper' | 'at'>, ms = 2000): boolean {
  return entries.some((x) => x.baby === e.baby && x.kind === e.kind && x.diaper === e.diaper && Math.abs(x.at - e.at) < ms);
}
