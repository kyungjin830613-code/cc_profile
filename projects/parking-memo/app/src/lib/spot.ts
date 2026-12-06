// 주차 한 번(Spot), 끝난 기록(Rec), 자주 가는 곳(Preset)과 가족에게 보낼 글.
import { checkFee, estimateFee, type FeeInput, type FeeRule } from './fee';
import { clock, elapsedMin, durationLabel, kstDay, resolveExit, whenLabel, dateLabel } from './time';

export const FLOORS = ['B5', 'B4', 'B3', 'B2', 'B1', '1', '2', '3', '4', '5'] as const;
export const MAX_RECORDS = 20;
export const MAX_PRESETS = 10;
export const LEN = { floor: 8, zone: 12, memo: 40, place: 20 } as const;

export type Spot = {
  id: string;
  parkedAt: number;
  place: string;
  floor: string;
  zone: string;
  memo: string;
  /** 출차 예정 'HH:MM'(KST). 빈 글 = 없음 */
  exit: string;
  /** 요금표 입력칸(빈 칸이면 계산 안 함) */
  fee: FeeInput;
};

export type Rec = Spot & { endedAt: number; minutes: number; feeWon: number | null };

export type Preset = { id: string; place: string; floor: string; fee: FeeInput };

/** 글 다듬기: 앞뒤 공백·줄바꿈 정리, 길이 제한(한글 한 글자 = 1) */
export function clean(text: string, max: number): string {
  return Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}

/** 입력 중에는 끝 공백은 두고 길이만 자른다 */
export function clip(text: string, max: number): string {
  return Array.from(text.replace(/[\r\n]+/g, ' ')).slice(0, max).join('');
}

/** 구역 글: 대문자, 공백 정리 ('c 12' → 'C 12') */
export function cleanZone(text: string): string {
  return clean(text, LEN.zone).toUpperCase();
}

/** 층 표시: 'B3' → 'B3층', '2' → '2층', '옥상' → '옥상', 'B3층' → 'B3층', 'b2' → 'B2층' */
export function floorLabel(floor: string): string {
  const f = clean(floor, LEN.floor);
  if (!f) return '';
  if (/^[bB]?\d+$/.test(f)) return `${f.toUpperCase()}층`;
  return f;
}

/** 직접 입력한 층이 목록에 있는 값과 같으면 그 값으로 ('b3' → 'B3', '지하 2층' → 'B2', '3층' → '3') */
export function normalizeFloor(text: string): string {
  const f = clean(text, LEN.floor).replace(/\s/g, '');
  let m = /^(?:[bB]|지하)(\d)층?$/.exec(f);
  if (m) return `B${m[1]}`;
  m = /^(\d)층?$/.exec(f);
  if (m) return m[1];
  return clean(text, LEN.floor);
}

export function newId(now: number): string {
  return `${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
}

export function newSpot(now: number, preset?: Preset | null): Spot {
  return {
    id: newId(now),
    parkedAt: now,
    place: preset?.place ?? '',
    floor: preset?.floor ?? '',
    zone: '',
    memo: '',
    exit: '',
    fee: preset ? { ...preset.fee } : { freeMin: '', freeMode: 'grace', baseMin: '', baseFee: '', unitMin: '', unitFee: '', dayMax: '' },
  };
}

/** 정리해서 저장할 값 */
export function finalizeSpot(s: Spot): Spot {
  return { ...s, place: clean(s.place, LEN.place), floor: normalizeFloor(s.floor), zone: cleanZone(s.zone), memo: clean(s.memo, LEN.memo) };
}

/** 위치 한 줄: 'B3층 C-12' (아무것도 없으면 '') */
export function spotWhere(s: Pick<Spot, 'floor' | 'zone'>): string {
  return [floorLabel(s.floor), cleanZone(s.zone)].filter(Boolean).join(' ');
}

/** 지금 예상 요금. 요금표가 없거나 잘못됐으면 null */
export function spotFee(s: Spot, now: number): number | null {
  const c = checkFee(s.fee);
  return c.ok ? estimateFee(elapsedMin(s.parkedAt, now), c.rule) : null;
}

export function spotRule(s: Spot): FeeRule | null {
  const c = checkFee(s.fee);
  return c.ok ? c.rule : null;
}

export function exitAt(s: Spot): number | null {
  return s.exit ? resolveExit(s.exit, s.parkedAt) : null;
}

/**
 * 가족에게 보낼 글: '하늘몰 B3층 C-12 (파란 기둥 옆), 14:05 주차'
 * 오늘이 아니면 날짜를 붙인다. 위치를 하나도 안 넣었으면 '주차 위치 메모 없음'.
 */
export function shareLine(s: Spot, now: number): string {
  const where = [clean(s.place, LEN.place), spotWhere(s)].filter(Boolean).join(' ');
  const memo = clean(s.memo, LEN.memo);
  const head = (where || '위치 메모 없음') + (memo ? ` (${memo})` : '');
  return `${head}, ${whenLabel(s.parkedAt, now)} 주차`;
}

export function shareMessage(s: Spot, now: number, link = ''): string {
  return [`내 차 여기 있어요: ${shareLine(s, now)}`, link].filter(Boolean).join('\n');
}

/** 출차 완료: 기록으로 바꾼다 */
export function endSpot(s: Spot, now: number): Rec {
  const end = Math.max(now, s.parkedAt);
  return { ...finalizeSpot(s), endedAt: end, minutes: elapsedMin(s.parkedAt, end), feeWon: spotFee(s, end) };
}

/** 새 기록을 맨 앞에, 최근 20개만 */
export function addRecord(list: Rec[], r: Rec): Rec[] {
  return [r, ...list.filter((x) => x.id !== r.id)].slice(0, MAX_RECORDS);
}

export function removeById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((x) => x.id !== id);
}

/** 기록 한 줄 요약: '12월 6일 (일) 14:05 · 2시간 5분' */
export function recordLine(r: Rec): string {
  return `${dateLabel(r.parkedAt)} ${clock(r.parkedAt)} · ${durationLabel(r.minutes)}`;
}

/** 기록을 날짜별로 묶는다(최근 날짜 먼저) */
export function groupByDay(list: Rec[]): { day: string; label: string; items: Rec[] }[] {
  const out: { day: string; label: string; items: Rec[] }[] = [];
  for (const r of [...list].sort((a, b) => b.parkedAt - a.parkedAt)) {
    const day = kstDay(r.parkedAt);
    const last = out[out.length - 1];
    if (last && last.day === day) last.items.push(r);
    else out.push({ day, label: dateLabel(r.parkedAt), items: [r] });
  }
  return out;
}

const key = (place: string) => clean(place, LEN.place).toLowerCase();

/**
 * 자주 가는 곳 저장: 같은 이름(대소문자·공백 무시)이 있으면 고쳐 쓰고 맨 앞으로, 최대 10곳.
 * 이름이 비었으면 저장하지 않는다(그대로 돌려줌).
 */
export function upsertPreset(list: Preset[], p: Preset): Preset[] {
  const place = clean(p.place, LEN.place);
  if (!place) return list;
  const old = list.find((x) => key(x.place) === key(place));
  const next: Preset = { ...p, id: old?.id ?? p.id, place, floor: normalizeFloor(p.floor) };
  return [next, ...list.filter((x) => key(x.place) !== key(place))].slice(0, MAX_PRESETS);
}

export function findPreset(list: Preset[], place: string): Preset | undefined {
  const k = key(place);
  return k ? list.find((x) => key(x.place) === k) : undefined;
}
