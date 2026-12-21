// 화면 자 계산 규칙: 화면 픽셀 ↔ 실제 길이(mm), 눈금, 맞추기(보정), 이어 재기, 저장.
// 화면의 실제 크기는 휴대폰마다 달라서, 표준 크기 물건(카드·동전)으로 '1mm = 몇 픽셀'을 한 번 맞춘다.

export type Unit = 'cm' | 'in';
export const MM_PER_IN = 25.4;

/** 맞추기 전 기본값: 요즘 휴대폰 화면은 대개 1mm ≈ 6~6.5 CSS 픽셀 */
export const DEFAULT_PX_PER_MM = 6.3;
export const PX_PER_MM_MIN = 3;
export const PX_PER_MM_MAX = 12;

/** 맞추기에 쓰는 표준 크기 물건(밀리미터) */
export type RefId = 'card' | 'coin500' | 'coin100';
export const REFS: { id: RefId; name: string; mm: number; shape: 'card' | 'coin'; how: string }[] = [
  { id: 'card', name: '카드', mm: 53.98, shape: 'card', how: '교통카드·멤버십 카드처럼 표준 크기(85.6×54mm) 카드의 짧은 변' },
  { id: 'coin500', name: '500원 동전', mm: 26.5, shape: 'coin', how: '500원 동전의 지름' },
  { id: 'coin100', name: '100원 동전', mm: 24, shape: 'coin', how: '100원 동전의 지름' },
];
export const refOf = (id: RefId) => REFS.find((r) => r.id === id) ?? REFS[0];

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const clampPpm = (v: number) => clamp(Number.isFinite(v) ? v : DEFAULT_PX_PER_MM, PX_PER_MM_MIN, PX_PER_MM_MAX);

export const pxToMm = (px: number, ppm: number) => px / ppm;
export const mmToPx = (mm: number, ppm: number) => mm * ppm;

/** 화면에 그린 물건 크기(px)와 실제 크기(mm)로 1mm당 픽셀을 구한다 */
export function calibrate(shownPx: number, refMm: number): number {
  if (!(shownPx > 0) || !(refMm > 0)) return DEFAULT_PX_PER_MM;
  return clampPpm(shownPx / refMm);
}

/** 길이를 0.5mm 단위로 맞춘다(손가락으로 재는 정밀도) */
export const snapMm = (mm: number) => Math.max(0, Math.round(mm * 2) / 2);

/** 보기 좋은 길이 글자: cm는 소수 한 자리, inch는 소수 두 자리 */
export function formatLength(mm: number, unit: Unit): string {
  const v = Math.max(0, mm);
  if (unit === 'in') return `${(Math.round((v / MM_PER_IN) * 100) / 100).toFixed(2)} in`;
  return `${(Math.round(v) / 10).toFixed(1)} cm`;
}
/** 다른 단위로 함께 보여 줄 작은 글자 */
export function formatSub(mm: number, unit: Unit): string {
  const v = Math.max(0, mm);
  if (unit === 'in') return `${(Math.round(v) / 10).toFixed(1)} cm`;
  return `${Number.isInteger(v) ? v : v.toFixed(1)} mm · ${(Math.round((v / MM_PER_IN) * 100) / 100).toFixed(2)} in`;
}

export type Tick = { pos: number; kind: 'major' | 'mid' | 'minor'; label?: string };
/** 자 눈금: cm는 1mm마다(5mm 중간, 10mm 큰 눈금+숫자), inch는 1/8마다(1/2 중간, 1인치 큰 눈금+숫자) */
export function ticks(lengthPx: number, ppm: number, unit: Unit): Tick[] {
  const out: Tick[] = [];
  if (!(lengthPx > 0) || !(ppm > 0)) return out;
  if (unit === 'cm') {
    const n = Math.floor(lengthPx / ppm);
    for (let i = 0; i <= n; i++) {
      const kind = i % 10 === 0 ? 'major' : i % 5 === 0 ? 'mid' : 'minor';
      out.push({ pos: i * ppm, kind, ...(kind === 'major' ? { label: String(i / 10) } : {}) });
    }
    return out;
  }
  const step = (MM_PER_IN / 8) * ppm;
  const n = Math.floor(lengthPx / step + 1e-9);
  for (let i = 0; i <= n; i++) {
    const kind = i % 8 === 0 ? 'major' : i % 4 === 0 ? 'mid' : 'minor';
    out.push({ pos: i * step, kind, ...(kind === 'major' ? { label: String(i / 8) } : {}) });
  }
  return out;
}

/** 이어 재기: 지금까지 더한 조각 + 지금 재는 길이 */
export const SEG_MAX = 20;
export const addSegment = (segs: number[], mm: number) => (mm > 0 ? [...segs, snapMm(mm)].slice(-SEG_MAX) : segs);
export const totalMm = (segs: number[], current = 0) => snapMm(segs.reduce((a, b) => a + b, 0) + Math.max(0, current));

export type Data = { v: 1; ppm: number; calibrated: boolean; unit: Unit; ref: RefId };
export const emptyData = (): Data => ({ v: 1, ppm: DEFAULT_PX_PER_MM, calibrated: false, unit: 'cm', ref: 'card' });
export const serialize = (d: Data) => JSON.stringify(d);

/** 저장값 복원: 깨진 값은 버리고 처음 설정으로 */
export function restore(raw: string | null): { data: Data; broken: boolean } {
  if (raw == null || raw === '') return { data: emptyData(), broken: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) throw new Error('bad');
    const base = emptyData();
    const ppm = typeof o.ppm === 'number' && Number.isFinite(o.ppm) ? clampPpm(o.ppm) : base.ppm;
    return {
      data: {
        v: 1,
        ppm,
        calibrated: o.calibrated === true,
        unit: o.unit === 'in' ? 'in' : 'cm',
        ref: REFS.some((r) => r.id === o.ref) ? o.ref : 'card',
      },
      broken: false,
    };
  } catch {
    return { data: emptyData(), broken: true };
  }
}

/** 맞추기 화면에서 물건 그림이 화면 폭(availPx)을 넘지 않는 가장 큰 1mm당 픽셀 */
export const maxPpmFor = (refMm: number, availPx: number) => clampPpm(availPx / refMm);
/** 맞추기 조절 한 번(±0.5%) */
export const nudgePpm = (ppm: number, dir: 1 | -1, cap = PX_PER_MM_MAX) => Math.min(cap, clampPpm(Math.round(ppm * (1 + dir * 0.005) * 1000) / 1000));
