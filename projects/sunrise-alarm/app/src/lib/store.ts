// 기기 안에만 저장하는 값(서버 없음). 소원은 사용자가 "기억하기"를 켤 때만 저장한다.
import { addDays, isDay, parts } from './dates';
import { placeById } from './places';
import { spotById } from './spots';

export const WISH_MAX = 30;

export type Data = {
  v: 1;
  onboarded: boolean;
  /** 내 동네(places.ts id) */
  placeId: string | null;
  /** 해맞이 명소(spots.ts id). 없으면 내 동네에서 맞이 */
  spotId: string | null;
  /** 소원 한 줄(keepWish일 때만 채워짐) */
  wish: string;
  keepWish: boolean;
  /** 공유 카드에 소원 넣기(기본 꺼짐) */
  wishOnCard: boolean;
  /** 일출 본 날 도장(KST 날짜) */
  seen: string[];
  /** 새해 첫 해를 본 해(연도) */
  newYears: number[];
};

export const emptyData = (): Data => ({ v: 1, onboarded: false, placeId: null, spotId: null, wish: '', keepWish: false, wishOnCard: false, seen: [], newYears: [] });

const MAX_SEEN = 3660;

/** 소원 다듬기: 줄바꿈·연속 공백 정리, 30자 */
export function cleanWish(s: string): string {
  return [...s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trimStart()].slice(0, WISH_MAX).join('');
}

/** 일출 도장 찍기/지우기 */
export function toggleSeen(data: Data, day: string): Data {
  const has = data.seen.includes(day);
  return { ...data, seen: has ? data.seen.filter((d) => d !== day) : [...data.seen, day].sort().slice(-MAX_SEEN) };
}

/** 새해 첫 해 봤어요 체크/지우기. 1월 1일 도장도 함께 */
export function toggleNewYear(data: Data, year: number): Data {
  const has = data.newYears.includes(year);
  const day = `${year}-01-01`;
  const newYears = has ? data.newYears.filter((y) => y !== year) : [...data.newYears, year].sort((a, b) => a - b);
  const seen = has ? data.seen.filter((d) => d !== day) : data.seen.includes(day) ? data.seen : [...data.seen, day].sort();
  return { ...data, newYears, seen };
}

export const seenCount = (data: Data) => data.seen.length;

/** 이번 달 도장 수 */
export function seenInMonth(data: Data, day: string): number {
  const { y, m } = parts(day);
  const prefix = `${y}-${String(m).padStart(2, '0')}-`;
  return data.seen.filter((d) => d.startsWith(prefix)).length;
}

/** 최근 7일(오늘 포함) 도장 */
export function lastWeek(data: Data, today: string): { day: string; seen: boolean }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, seen: data.seen.includes(day) };
  });
}

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return d;
    d.onboarded = o.onboarded === true;
    if (placeById(o.placeId)) d.placeId = o.placeId;
    if (spotById(o.spotId)) d.spotId = o.spotId;
    d.keepWish = o.keepWish === true;
    d.wishOnCard = o.wishOnCard === true;
    if (d.keepWish && typeof o.wish === 'string') d.wish = cleanWish(o.wish).trim();
    if (Array.isArray(o.seen)) d.seen = [...new Set(o.seen.filter(isDay) as string[])].sort().slice(-MAX_SEEN);
    if (Array.isArray(o.newYears)) d.newYears = [...new Set(o.newYears.filter((y: unknown) => Number.isInteger(y) && (y as number) >= 2000 && (y as number) <= 2200) as number[])].sort((a, b) => a - b);
    // 동네 없이 안내만 끝난 상태는 다시 동네 고르기부터
    if (!d.placeId) d.onboarded = false;
  } catch {
    return emptyData();
  }
  return d;
}

/** 저장할 때 소원은 '기억하기'를 켰을 때만 남긴다 */
export const serialize = (data: Data) => JSON.stringify({ ...data, wish: data.keepWish ? data.wish : '' });
