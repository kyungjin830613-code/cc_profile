import { commas, roundTo } from './num';

// 단위와 단위 종류. 같은 종류끼리만 바꿔 계산한다(g↔kg, ml↔L). 종류가 다르면 비교하지 않는다.

export const UNITS = ['g', 'kg', 'ml', 'L', '개', '매', '롤', 'm'] as const;
export type Unit = (typeof UNITS)[number];

export type Family = 'weight' | 'volume' | 'count' | 'sheet' | 'roll' | 'length';

/** 단위 → 종류와 기본 단위로 바꾸는 배수 */
export const UNIT_INFO: Record<Unit, { family: Family; factor: number; label: string }> = {
  g: { family: 'weight', factor: 1, label: 'g' },
  kg: { family: 'weight', factor: 1000, label: 'kg' },
  ml: { family: 'volume', factor: 1, label: 'ml' },
  L: { family: 'volume', factor: 1000, label: 'L' },
  개: { family: 'count', factor: 1, label: '개' },
  매: { family: 'sheet', factor: 1, label: '매(장)' },
  롤: { family: 'roll', factor: 1, label: '롤' },
  m: { family: 'length', factor: 1, label: 'm' },
};

export const FAMILY_NAME: Record<Family, string> = {
  weight: '무게(g·kg)',
  volume: '부피(ml·L)',
  count: '개수(개)',
  sheet: '장수(매)',
  roll: '롤 수(롤)',
  length: '길이(m)',
};

/** 비교 기준: 기본 단위로 몇만큼인지 + 이름 */
export type Base = { id: string; size: number; label: string };

export const BASES: Record<Family, Base[]> = {
  weight: [
    { id: '1g', size: 1, label: '1g' },
    { id: '10g', size: 10, label: '10g' },
    { id: '100g', size: 100, label: '100g' },
    { id: '1kg', size: 1000, label: '1kg' },
  ],
  volume: [
    { id: '1ml', size: 1, label: '1ml' },
    { id: '10ml', size: 10, label: '10ml' },
    { id: '100ml', size: 100, label: '100ml' },
    { id: '1L', size: 1000, label: '1L' },
  ],
  count: [
    { id: '1개', size: 1, label: '1개' },
    { id: '10개', size: 10, label: '10개' },
  ],
  sheet: [
    { id: '1매', size: 1, label: '1매' },
    { id: '10매', size: 10, label: '10매' },
    { id: '100매', size: 100, label: '100매' },
  ],
  roll: [{ id: '1롤', size: 1, label: '1롤' }],
  length: [
    { id: '1m', size: 1, label: '1m' },
    { id: '10m', size: 10, label: '10m' },
    { id: '100m', size: 100, label: '100m' },
  ],
};

export const DEFAULT_BASE: Record<Family, string> = { weight: '100g', volume: '100ml', count: '1개', sheet: '1매', roll: '1롤', length: '1m' };

export const isUnit = (x: unknown): x is Unit => typeof x === 'string' && (UNITS as readonly string[]).includes(x);
export const isFamily = (x: unknown): x is Family => typeof x === 'string' && x in BASES;

/** 종류의 기준을 id로 찾는다(없으면 기본) */
export function baseOf(family: Family, id?: string): Base {
  const list = BASES[family];
  return list.find((b) => b.id === id) ?? list.find((b) => b.id === DEFAULT_BASE[family])!;
}

/** 기본 단위 양을 보기 좋게: 1000g 이상은 kg, 1000ml 이상은 L */
export function qtyText(qty: number, family: Family): string {
  const r = (n: number) => commas(roundTo(n, 2));
  switch (family) {
    case 'weight':
      return qty >= 1000 ? `${r(qty / 1000)}kg` : `${r(qty)}g`;
    case 'volume':
      return qty >= 1000 ? `${r(qty / 1000)}L` : `${r(qty)}ml`;
    case 'count':
      return `${r(qty)}개`;
    case 'sheet':
      return `${r(qty)}매`;
    case 'roll':
      return `${r(qty)}롤`;
    case 'length':
      return `${r(qty)}m`;
  }
}
