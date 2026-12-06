// 시각은 모두 한국 표준시(KST)로 보여 준다. 기기 시간대가 달라도 같은 글이 나오게 한다.
// 시간 계산은 UTC ms끼리 빼기만 하므로 시간대와 상관없다.
export const KST_OFFSET_MS = 9 * 3600_000;
export const MIN_MS = 60_000;
export const DAY_MIN = 1440;

const pad = (n: number) => String(n).padStart(2, '0');
const kst = (ms: number) => new Date(ms + KST_OFFSET_MS);
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 그 순간의 KST 날짜 'YYYY-MM-DD' */
export function kstDay(ms: number): string {
  const t = kst(ms);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** KST 'HH:MM' */
export function clock(ms: number): string {
  const t = kst(ms);
  return `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}

/** '12월 6일 (일)' */
export function dateLabel(ms: number): string {
  const t = kst(ms);
  return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 (${WEEK[t.getUTCDay()]})`;
}

/** 주차 시각 글: 오늘이면 '14:05', 아니면 '12월 5일 14:05' */
export function whenLabel(ms: number, now: number): string {
  if (kstDay(ms) === kstDay(now)) return clock(ms);
  const t = kst(ms);
  return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${clock(ms)}`;
}

/** 지난 분(내림). 시계가 뒤로 가 있으면 0 */
export function elapsedMin(start: number, now: number): number {
  if (!Number.isFinite(start) || !Number.isFinite(now) || now <= start) return 0;
  return Math.floor((now - start) / MIN_MS);
}

/** 분 → '방금' · '5분' · '1시간' · '2시간 5분' · '1일 3시간 2분' */
export function durationLabel(min: number): string {
  const m = Math.max(0, Math.floor(min));
  if (m === 0) return '방금';
  const d = Math.floor(m / DAY_MIN);
  const h = Math.floor((m % DAY_MIN) / 60);
  const r = m % 60;
  const out: string[] = [];
  if (d) out.push(`${d}일`);
  if (h) out.push(`${h}시간`);
  if (r) out.push(`${r}분`);
  return out.join(' ');
}

/** 'HH:MM' 글이 맞는 시각인지(00:00~23:59) */
export function parseHHMM(text: string): { h: number; m: number } | null {
  const mt = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!mt) return null;
  const h = Number(mt[1]);
  const m = Number(mt[2]);
  if (h > 23 || m > 59) return null;
  return { h, m };
}

/**
 * 출차 예정 시각('HH:MM', KST)을 실제 순간으로 바꾼다.
 * 주차한 뒤 처음 오는 그 시각: 23:00에 주차하고 01:30을 고르면 다음 날 01:30(자정 넘김).
 * 주차 시각과 같은 분이면 하루 뒤.
 */
export function resolveExit(hhmm: string, parkedAt: number): number | null {
  const p = parseHHMM(hhmm);
  if (!p) return null;
  const [y, mo, d] = kstDay(parkedAt).split('-').map(Number);
  let at = Date.UTC(y, mo - 1, d, p.h, p.m) - KST_OFFSET_MS;
  if (at <= parkedAt) at += DAY_MIN * MIN_MS;
  return at;
}

/**
 * 주차 시각을 고칠 때: 고른 'HH:MM'(KST)의 가장 최근 지난 순간.
 * 00:10에 '23:50'을 고르면 어제 23:50. 지금보다 미래가 되지 않는다.
 */
export function resolvePast(hhmm: string, now: number): number | null {
  const p = parseHHMM(hhmm);
  if (!p) return null;
  const [y, mo, d] = kstDay(now).split('-').map(Number);
  let at = Date.UTC(y, mo - 1, d, p.h, p.m) - KST_OFFSET_MS;
  if (at > now) at -= DAY_MIN * MIN_MS;
  return at;
}

/** 출차 예정까지 남은 분(양수) 또는 지난 분(음수). 분 단위 올림/내림 없이 남은 쪽은 올림 */
export function minutesUntil(target: number, now: number): number {
  const diff = target - now;
  return diff >= 0 ? Math.ceil(diff / MIN_MS) : -Math.floor(-diff / MIN_MS);
}

/** 출차 예정 안내 글 */
export function exitLine(target: number, now: number): string {
  const left = minutesUntil(target, now);
  if (left > 0) return `${clock(target)} 출차 예정 · ${durationLabel(left)} 남았어요`;
  if (left === 0) return `${clock(target)} 출차 예정 · 지금이에요`;
  return `${clock(target)} 출차 예정 · ${durationLabel(-left)} 지났어요`;
}

/** 지금 시각에서 n분 뒤의 'HH:MM'(KST). 빠른 선택(+1시간 등)에 쓴다 */
export function addClock(now: number, min: number): string {
  return clock(now + min * MIN_MS);
}
