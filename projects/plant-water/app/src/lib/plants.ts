// 식물·물 준 기록 계산. 화면과 떨어뜨려 테스트한다(plants.test.ts).
import { addDays, diffDays, isDay, prettyDay } from './dates';
import { ICONS, type IconId } from './art';

export const NAME_MAX = 12;
export const PLANT_MAX = 30;
export const EVERY_MIN = 1;
export const EVERY_MAX = 60;
/** 식물 하나에 남기는 물 준 날 수(약 3년치 매일) */
const LOG_MAX = 1000;

export type Plant = {
  id: string;
  name: string;
  icon: IconId;
  /** 며칠마다 물을 주는지 */
  every: number;
  /** 물 준 날(KST 'YYYY-MM-DD', 오름차순, 중복 없음) */
  log: string[];
  /** 처음 등록한 날 */
  since: string;
};

export type Data = { v: 1; onboarded: boolean; plants: Plant[] };
export const emptyData = (): Data => ({ v: 1, onboarded: false, plants: [] });

export const clampEvery = (n: number) => Math.min(EVERY_MAX, Math.max(EVERY_MIN, Math.round(Number.isFinite(n) ? n : 7)));

/** 이름 다듬기: 줄바꿈·연속 공백 정리, 앞뒤 공백 빼고 12자 */
export function cleanName(s: string): string {
  return [...s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trimStart()].slice(0, NAME_MAX).join('');
}

export const lastWatered = (p: Plant): string | null => (p.log.length ? p.log[p.log.length - 1] : null);

/** 다음에 물 줄 날. 기록이 없으면 등록한 날(바로 줄 차례) */
export function nextDue(p: Plant): string {
  const last = lastWatered(p);
  return last ? addDays(last, p.every) : p.since;
}

/** 다음 물 줄 날까지 남은 날. 0 = 오늘, 음수 = 지난 날 수 */
export const daysLeft = (p: Plant, today: string) => diffDays(today, nextDue(p));

export type Status = 'late' | 'today' | 'soon' | 'ok';
export function statusOf(p: Plant, today: string): Status {
  const left = daysLeft(p, today);
  if (left < 0) return 'late';
  if (left === 0) return 'today';
  if (left === 1) return 'soon';
  return 'ok';
}

/** 상태 짧은 말: '오늘', '내일', '3일 뒤', '2일 지남' */
export function dueLabel(p: Plant, today: string): string {
  const left = daysLeft(p, today);
  if (left === 0) return '오늘';
  if (left === 1) return '내일';
  if (left > 1) return `${left}일 뒤`;
  return `${-left}일 지남`;
}

export const wateredOn = (p: Plant, day: string) => p.log.includes(day);

/** 오늘 물 줄 식물: 오늘이거나 지난 것 + 오늘 이미 준 것. 오래 지난 순, 이미 준 것은 맨 뒤 */
export function todayList(plants: Plant[], today: string): Plant[] {
  const due = plants.filter((p) => daysLeft(p, today) <= 0 && !wateredOn(p, today));
  const done = plants.filter((p) => wateredOn(p, today) && wasDueBefore(p, today));
  due.sort((a, b) => daysLeft(a, today) - daysLeft(b, today) || a.name.localeCompare(b.name, 'ko'));
  return [...due, ...done];
}

/** 오늘 준 물이 '줄 차례였던' 물이었는지(오늘 물 주기 전 기준 다음 날짜가 오늘 이전·당일) */
function wasDueBefore(p: Plant, today: string): boolean {
  const before = { ...p, log: p.log.filter((d) => d < today) };
  return daysLeft(before, today) <= 0;
}

/** 전체 목록 순서: 물 줄 날이 가까운 순 */
export function sortByDue(plants: Plant[], today: string): Plant[] {
  return [...plants].sort((a, b) => daysLeft(a, today) - daysLeft(b, today) || a.name.localeCompare(b.name, 'ko'));
}

/** 물 준 날 넣기(미래 날짜는 넣지 않는다) */
export function water(p: Plant, day: string, today: string): Plant {
  if (!isDay(day) || day > today || p.log.includes(day)) return p;
  return { ...p, log: [...p.log, day].sort().slice(-LOG_MAX) };
}

export function unwater(p: Plant, day: string): Plant {
  return p.log.includes(day) ? { ...p, log: p.log.filter((d) => d !== day) } : p;
}

export const toggleWater = (p: Plant, day: string, today: string) => (wateredOn(p, day) ? unwater(p, day) : water(p, day, today));

/** 제때 준 물인지: 앞 기록과의 간격이 주기 + 하루 여유 이내 */
const onTime = (gap: number, every: number) => gap <= every + 1;

/**
 * 제때 물 주기 연속 횟수. 가장 최근 기록부터 거꾸로, 간격이 주기+1일 이내인 동안 센다.
 * 지금 이미 이틀 넘게 늦었다면 0(끊김). 첫 기록은 1로 센다.
 */
export function streak(p: Plant, today: string): number {
  if (!p.log.length) return 0;
  if (daysLeft(p, today) < -1) return 0;
  let n = 1;
  for (let i = p.log.length - 1; i > 0; i--) {
    if (!onTime(diffDays(p.log[i - 1], p.log[i]), p.every)) break;
    n++;
  }
  return n;
}

/** 최근 기록 간격 평균(일). 기록 2개 미만이면 null */
export function avgGap(p: Plant, take = 6): number | null {
  const log = p.log.slice(-(take + 1));
  if (log.length < 2) return null;
  return diffDays(log[0], log[log.length - 1]) / (log.length - 1);
}

export type Health = { level: 'good' | 'thirsty' | 'dry' | 'often' | 'new'; title: string; tip: string };

/** 돌봄 한마디. 의학·전문 진단이 아닌 기록 기반 안내 */
export function healthOf(p: Plant, today: string): Health {
  const left = daysLeft(p, today);
  if (!p.log.length) return { level: 'new', title: '첫 물을 기다려요', tip: '물을 주면 그날부터 다음 날짜를 세어 드려요.' };
  if (left <= -3) return { level: 'dry', title: '많이 목말라 보여요', tip: '흙을 손가락 한 마디쯤 만져 보고, 말랐으면 흠뻑 주세요.' };
  if (left < 0) return { level: 'thirsty', title: '물 줄 날이 지났어요', tip: left === -1 ? '오늘 주면 제때 기록이 이어져요.' : '오늘 물을 주고 새로 시작해 봐요.' };
  const gap = avgGap(p);
  if (gap !== null && p.log.length >= 3 && gap < p.every * 0.5) return { level: 'often', title: '물을 자주 주고 있어요', tip: '겉흙이 마른 뒤에 주면 뿌리가 숨 쉬기 좋아요. 주기를 다시 맞춰 보세요.' };
  return { level: 'good', title: '잘 자라고 있어요', tip: left === 0 ? '오늘이 물 줄 날이에요.' : `${prettyDay(addDays(today, left), false)}에 물 주면 돼요.` };
}

/** 이번 달(그 날짜가 속한 달) 물 준 횟수, 모든 식물 합 */
export function monthCount(plants: Plant[], day: string): number {
  const prefix = day.slice(0, 8);
  return plants.reduce((s, p) => s + p.log.filter((d) => d.startsWith(prefix)).length, 0);
}

/** 달력에 표시할 '물 줄 예정일'(오늘 이후, 그 달 안) */
export function plannedDays(p: Plant, today: string, monthPrefix: string): string[] {
  const out: string[] = [];
  let d = nextDue(p);
  if (d < today) d = today;
  for (let i = 0; i < 62 && d.slice(0, 8) <= monthPrefix; i++, d = addDays(d, p.every)) {
    if (d.startsWith(monthPrefix)) out.push(d);
  }
  return out;
}

let seq = 0;
export function newId(now: number): string {
  seq = (seq + 1) % 1000;
  return `p${now.toString(36)}${seq.toString(36)}`;
}

/** 새 식물. lastAgo = 마지막으로 물 준 날이 며칠 전인지(null = 기억 안 남 → 오늘 줄 차례) */
export function makePlant(input: { name: string; icon: IconId; every: number; lastAgo: number | null }, today: string, now: number): Plant {
  const every = clampEvery(input.every);
  const log = input.lastAgo === null ? [] : [addDays(today, -Math.max(0, Math.min(365, Math.round(input.lastAgo))))];
  return { id: newId(now), name: cleanName(input.name).trim() || '내 식물', icon: input.icon, every, log, since: today };
}

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return d;
    d.onboarded = o.onboarded === true;
    if (Array.isArray(o.plants)) {
      const ids = new Set<string>();
      for (const x of o.plants) {
        if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || ids.has(x.id)) continue;
        if (typeof x.name !== 'string' || !isDay(x.since)) continue;
        ids.add(x.id);
        d.plants.push({
          id: x.id,
          name: cleanName(x.name).trim() || '내 식물',
          icon: ICONS.some((i) => i.id === x.icon) ? x.icon : ICONS[0].id,
          every: clampEvery(Number(x.every)),
          log: Array.isArray(x.log) ? [...new Set(x.log.filter(isDay) as string[])].sort().slice(-LOG_MAX) : [],
          since: x.since,
        });
        if (d.plants.length >= PLANT_MAX) break;
      }
    }
  } catch {
    return emptyData();
  }
  return d;
}

export const serialize = (data: Data) => JSON.stringify(data);

/** 받침에 맞는 조사: josa('몬스테라', '을', '를') → '몬스테라를'. 한글이 아니면 '을(를)' 꼴 */
export function josa(word: string, withBatchim: string, without: string): string {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${word}${withBatchim}(${without})`;
  return word + (code % 28 ? withBatchim : without);
}
