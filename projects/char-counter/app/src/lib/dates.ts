// 기록 시간 글. 기기 시간대와 상관없이 한국 시간(KST, UTC+9)으로 보여 준다.
const KST = 9 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

const parts = (ms: number) => {
  const d = new Date(ms + KST);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
};

/** 한국 날짜 번호(같은 날인지 비교용) */
export const kstDayNo = (ms: number) => Math.floor((ms + KST) / DAY);

/** '오후 3:05' */
export function clock(ms: number): string {
  const { h, mi } = parts(ms);
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${h12}:${String(mi).padStart(2, '0')}`;
}

/** 오늘이면 '오늘 오후 3:05', 어제면 '어제 …', 올해면 '12월 8일 …', 아니면 '2025년 12월 8일' */
export function whenText(ms: number, now: number): string {
  const gap = kstDayNo(now) - kstDayNo(ms);
  const p = parts(ms);
  if (gap === 0) return `오늘 ${clock(ms)}`;
  if (gap === 1) return `어제 ${clock(ms)}`;
  if (p.y === parts(now).y) return `${p.mo}월 ${p.d}일 ${clock(ms)}`;
  return `${p.y}년 ${p.mo}월 ${p.d}일`;
}
