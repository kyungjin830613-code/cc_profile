import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PX_PER_MM,
  PX_PER_MM_MAX,
  PX_PER_MM_MIN,
  REFS,
  SEG_MAX,
  addSegment,
  calibrate,
  clampPpm,
  emptyData,
  formatLength,
  formatSub,
  maxPpmFor,
  mmToPx,
  nudgePpm,
  pxToMm,
  refOf,
  restore,
  serialize,
  snapMm,
  ticks,
  totalMm,
} from './ruler';

describe('픽셀 ↔ 길이', () => {
  it('서로 되돌리면 같은 값', () => {
    expect(pxToMm(mmToPx(42, 6.3), 6.3)).toBeCloseTo(42, 9);
  });
  it('0.5mm 단위로 맞추고 음수는 0', () => {
    expect(snapMm(12.26)).toBe(12.5);
    expect(snapMm(12.24)).toBe(12);
    expect(snapMm(-3)).toBe(0);
  });
});

describe('맞추기(보정)', () => {
  it('화면에 그린 크기 ÷ 실제 크기', () => {
    expect(calibrate(340, 53.98)).toBeCloseTo(6.2986, 3);
    expect(calibrate(159, 26.5)).toBeCloseTo(6, 6);
  });
  it('이상한 값이면 기본값', () => {
    expect(calibrate(0, 26.5)).toBe(DEFAULT_PX_PER_MM);
    expect(calibrate(100, 0)).toBe(DEFAULT_PX_PER_MM);
    expect(calibrate(Number.NaN, 10)).toBe(DEFAULT_PX_PER_MM);
  });
  it('범위 밖은 잘라 낸다', () => {
    expect(calibrate(1, 26.5)).toBe(PX_PER_MM_MIN);
    expect(calibrate(10000, 26.5)).toBe(PX_PER_MM_MAX);
    expect(clampPpm(Number.POSITIVE_INFINITY)).toBe(DEFAULT_PX_PER_MM);
  });
  it('기준 물건 크기(표준값)', () => {
    expect(refOf('card').mm).toBe(53.98);
    expect(refOf('coin500').mm).toBe(26.5);
    expect(refOf('coin100').mm).toBe(24);
    expect(REFS).toHaveLength(3);
  });
  it('그림이 화면 폭을 넘지 않는 최대값', () => {
    expect(maxPpmFor(53.98, 340)).toBeCloseTo(6.2986, 3);
    expect(mmToPx(53.98, maxPpmFor(53.98, 300))).toBeLessThanOrEqual(300.0001);
  });
  it('조절 한 번은 0.5%, 상한을 넘지 않는다', () => {
    expect(nudgePpm(6, 1)).toBeCloseTo(6.03, 6);
    expect(nudgePpm(6, -1)).toBeCloseTo(5.97, 6);
    expect(nudgePpm(6.2, 1, 6.21)).toBe(6.21);
    expect(nudgePpm(PX_PER_MM_MIN, -1)).toBe(PX_PER_MM_MIN);
  });
});

describe('길이 글자', () => {
  it('cm는 소수 한 자리', () => {
    expect(formatLength(47, 'cm')).toBe('4.7 cm');
    expect(formatLength(0, 'cm')).toBe('0.0 cm');
  });
  it('inch는 소수 두 자리', () => {
    expect(formatLength(25.4, 'in')).toBe('1.00 in');
    expect(formatLength(50.8, 'in')).toBe('2.00 in');
  });
  it('작은 글자는 다른 단위', () => {
    expect(formatSub(47, 'cm')).toBe('47 mm · 1.85 in');
    expect(formatSub(12.5, 'cm')).toBe('12.5 mm · 0.49 in');
    expect(formatSub(25.4, 'in')).toBe('2.5 cm');
  });
  it('반올림은 반 올림(2.15cm → 2.2cm)', () => {
    expect(formatLength(21.5, 'cm')).toBe('2.2 cm');
    expect(formatLength(31.5, 'cm')).toBe('3.2 cm');
  });
  it('음수는 0으로', () => {
    expect(formatLength(-5, 'cm')).toBe('0.0 cm');
  });
});

describe('눈금', () => {
  it('cm: 1mm마다, 10mm마다 숫자', () => {
    const t = ticks(6 * 30, 6, 'cm');
    expect(t).toHaveLength(31);
    expect(t.filter((x) => x.kind === 'major').map((x) => x.label)).toEqual(['0', '1', '2', '3']);
    expect(t[5].kind).toBe('mid');
    expect(t[1].kind).toBe('minor');
    expect(t[10].pos).toBe(60);
  });
  it('inch: 1/8마다, 1인치마다 숫자', () => {
    const ppm = 6;
    const t = ticks(25.4 * 2 * ppm, ppm, 'in');
    expect(t).toHaveLength(17);
    expect(t.filter((x) => x.kind === 'major').map((x) => x.label)).toEqual(['0', '1', '2']);
    expect(t[4].kind).toBe('mid');
    expect(t[8].pos).toBeCloseTo(25.4 * ppm, 6);
  });
  it('길이가 0이면 눈금 없음', () => {
    expect(ticks(0, 6, 'cm')).toEqual([]);
    expect(ticks(100, 0, 'cm')).toEqual([]);
  });
});

describe('이어 재기', () => {
  it('조각을 더하고 지금 길이까지 합친다', () => {
    let s: number[] = [];
    s = addSegment(s, 80.2);
    s = addSegment(s, 75);
    expect(s).toEqual([80, 75]);
    expect(totalMm(s, 12.5)).toBe(167.5);
  });
  it('0은 더하지 않는다', () => {
    expect(addSegment([10], 0)).toEqual([10]);
  });
  it(`조각은 최대 ${SEG_MAX}개`, () => {
    let s: number[] = [];
    for (let i = 0; i < SEG_MAX + 5; i++) s = addSegment(s, 10);
    expect(s).toHaveLength(SEG_MAX);
  });
});

describe('저장·복원', () => {
  it('저장한 그대로 돌아온다', () => {
    const d = { ...emptyData(), ppm: 6.12, calibrated: true, unit: 'in' as const, ref: 'coin500' as const };
    expect(restore(serialize(d))).toEqual({ data: d, broken: false });
  });
  it('처음이면 기본값, 깨지지 않음', () => {
    expect(restore(null)).toEqual({ data: emptyData(), broken: false });
  });
  it('깨진 글은 버린다', () => {
    expect(restore('{oops').broken).toBe(true);
    expect(restore('{"v":2}').broken).toBe(true);
  });
  it('이상한 칸은 기본값으로', () => {
    const r = restore(JSON.stringify({ v: 1, ppm: 999, calibrated: 'yes', unit: 'm', ref: 'coin10' }));
    expect(r.broken).toBe(false);
    expect(r.data).toEqual({ v: 1, ppm: PX_PER_MM_MAX, calibrated: false, unit: 'cm', ref: 'card' });
  });
});
