// 시간 계산. 하루의 경계(자정)는 휴대폰의 지금 시간대를 따른다(여행 중에도 아기의 '오늘'은 지금 있는 곳 기준).
// 서머타임이 있는 곳에서도 하루가 23·25시간일 수 있으므로 하루 시작은 항상 날짜(연·월·일)로 다시 만든다.
export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** 그날 0시(지금 시간대) */
export function dayStart(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** ms가 속한 날에서 n일 뒤(앞)의 0시 */
export function addDays(ms: number, n: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}

/** 'YYYY-MM-DD' (지금 시간대) */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 두 시각 사이가 며칠 차이인지(날짜 기준, 오늘=0, 어제=1) */
export function dayDiff(now: number, ms: number): number {
  return Math.round((dayStart(now) - dayStart(ms)) / DAY);
}

/** '오후 3:05' */
export function clock(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours();
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${h12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 'HH:MM' (time 입력칸 값) */
export function hhmm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** '12월 8일 (월)' */
export function dateText(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
}

/** 짧은 요일 '월' */
export const weekday = (ms: number) => WEEK[new Date(ms).getDay()];

/** '오늘', '어제', '그제', 아니면 '12월 6일 (토)' */
export function dayLabel(ms: number, now: number): string {
  const g = dayDiff(now, ms);
  if (g === 0) return '오늘';
  if (g === 1) return '어제';
  if (g === 2) return '그제';
  return dateText(ms);
}

/** 그 날의 hh:mm 시각. 'HH:MM'이 아니면 null */
export function atTime(day: number, t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi).getTime();
}

/** 길이 글: '45초', '12분', '1시간 5분', '25시간' */
export function durText(ms: number, withSec = false): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (withSec && s < 60) return `${s}초`;
  const totalMin = Math.floor(s / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

/** 타이머 글 '12:05' 또는 '1:02:05' */
export function stopwatch(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}

/** 지난 시간 글: '방금 전', '5분 전', '2시간 10분 전', '1일 3시간 전' */
export function agoText(ms: number, now: number): string {
  const gap = now - ms;
  if (gap < MIN) return '방금 전';
  const totalMin = Math.floor(gap / MIN);
  if (totalMin < 60) return `${totalMin}분 전`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h < 24) return m ? `${h}시간 ${m}분 전` : `${h}시간 전`;
  const d = Math.floor(h / 24);
  const hh = h % 24;
  return hh ? `${d}일 ${hh}시간 전` : `${d}일 전`;
}

/** 두 구간이 겹치는 길이 */
export const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
