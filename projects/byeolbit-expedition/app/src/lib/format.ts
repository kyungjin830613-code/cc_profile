// 큰 숫자를 한국식 단위로 짧게: 1,234 / 1.2만 / 3.4억 / 5.6조 / 7.8경 / 9.1해, 그 위는 지수.
const UNITS: [number, string][] = [
  [1e20, '해'],
  [1e16, '경'],
  [1e12, '조'],
  [1e8, '억'],
  [1e4, '만'],
];

export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const neg = n < 0;
  const v = Math.floor(Math.abs(n));
  let out: string;
  if (v >= 1e24) out = v.toExponential(2).replace('e+', 'e');
  else {
    const u = UNITS.find(([d]) => v >= d);
    if (!u) out = v.toLocaleString('ko-KR');
    else {
      const x = v / u[0];
      const s = x >= 100 ? Math.floor(x).toString() : (Math.floor(x * 10) / 10).toString();
      out = s + u[1];
    }
  }
  return neg ? `-${out}` : out;
}

/** 초 → "3시간 5분", "12분", "45초" */
export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
  if (m > 0) return `${m}분`;
  return `${s}초`;
}
