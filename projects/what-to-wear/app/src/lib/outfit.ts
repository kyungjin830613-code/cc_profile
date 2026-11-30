// 체감온도 → 옷차림 규칙. 숫자 경계는 테스트(outfit.test.ts)로 고정한다.
import type { ArtKind } from './art';

export type Body = 'cold' | 'normal' | 'hot';
export const BODIES: { id: Body; label: string; hint: string }[] = [
  { id: 'cold', label: '추위 잘 탐', hint: '3도 더 춥게 계산해요' },
  { id: 'normal', label: '보통', hint: '체감온도 그대로 계산해요' },
  { id: 'hot', label: '더위 잘 탐', hint: '3도 더 덥게 계산해요' },
];
/** 체질 보정(도). 추위를 잘 타면 더 춥게 느끼므로 낮춰서 계산한다 */
export const BODY_OFFSET: Record<Body, number> = { cold: -3, normal: 0, hot: 3 };

export type Feel = 'cold' | 'ok' | 'hot';
export const FEELS: { id: Feel; label: string }[] = [
  { id: 'cold', label: '추웠어요' },
  { id: 'ok', label: '딱 좋아요' },
  { id: 'hot', label: '더웠어요' },
];
export const LEARN_STEP = 0.5;
export const LEARN_MAX = 2;
export const LEARN_RECENT = 10;

/**
 * 학습 보정: 최근 기록 10개에서 '추웠어요'는 -0.5도, '더웠어요'는 +0.5도. 최대 ±2도.
 * '추웠어요'가 쌓이면 더 따뜻한 옷을 추천하게 된다.
 */
export function learnedOffset(log: Record<string, Feel>): number {
  const recent = Object.keys(log)
    .sort()
    .slice(-LEARN_RECENT)
    .map((d) => log[d]);
  const sum = recent.reduce((s, f) => s + (f === 'cold' ? -LEARN_STEP : f === 'hot' ? LEARN_STEP : 0), 0);
  return Math.max(-LEARN_MAX, Math.min(LEARN_MAX, sum));
}

export const totalOffset = (body: Body, log: Record<string, Feel>) => BODY_OFFSET[body] + learnedOffset(log);

/** 보정한 체감온도(정수) */
export const effective = (feel: number, offset: number) => Math.round(feel + offset);

export type Item = { kind: ArtKind; name: string };
export type Level = { min: number; title: string; line: string; outer: Item | null; top: Item; bottom: Item; extra: Item | null };

const I = (kind: ArtKind, name: string): Item => ({ kind, name });

/** 위에서부터 차례로 '보정 체감 ≥ min'인 첫 단계 */
export const LEVELS: Level[] = [
  { min: 28, title: '민소매·반바지', line: '아주 더워요. 민소매에 반바지로 가볍게 입어요', outer: null, top: I('sleeveless', '민소매'), bottom: I('shorts', '반바지'), extra: I('cap', '모자') },
  { min: 23, title: '반팔', line: '반팔 한 장이면 충분해요', outer: null, top: I('tshirt', '반팔 티셔츠'), bottom: I('chino', '면바지'), extra: null },
  { min: 20, title: '얇은 긴팔', line: '얇은 긴팔 한 장이 딱 좋아요', outer: null, top: I('longsleeve', '얇은 긴팔'), bottom: I('chino', '면바지'), extra: null },
  { min: 17, title: '니트·가디건', line: '가디건이나 얇은 니트를 걸쳐요', outer: I('cardigan', '가디건'), top: I('longsleeve', '긴팔 티'), bottom: I('jeans', '청바지'), extra: null },
  { min: 12, title: '자켓·트렌치', line: '자켓이나 트렌치코트가 어울리는 날이에요', outer: I('trench', '트렌치코트'), top: I('knit', '니트'), bottom: I('jeans', '청바지'), extra: null },
  { min: 9, title: '코트', line: '코트를 꺼낼 때예요', outer: I('coat', '코트'), top: I('knit', '니트'), bottom: I('slacks', '슬랙스'), extra: null },
  { min: 5, title: '두꺼운 코트·히트텍', line: '두꺼운 코트에 히트텍을 받쳐 입어요', outer: I('coat', '두꺼운 코트'), top: I('heattech', '히트텍+니트'), bottom: I('warmpants', '기모 바지'), extra: null },
  { min: -Infinity, title: '패딩·목도리·장갑', line: '꽁꽁 싸매요. 패딩에 목도리·장갑까지', outer: I('padding', '패딩'), top: I('heattech', '히트텍+니트'), bottom: I('warmpants', '기모 바지'), extra: I('scarf', '목도리·장갑') },
];

export function levelIndex(eff: number): number {
  return LEVELS.findIndex((l) => eff >= l.min);
}
export const outfitFor = (eff: number): Level => LEVELS[levelIndex(eff)];

export type Carry = { id: 'umbrella' | 'foldUmbrella' | 'gloves' | 'scarf' | 'mask' | 'outer'; label: string; kind: ArtKind };

/** 챙길 것 배지 */
export function carryItems(o: { eff: number; rain: number; wind: number; gap: number | null; pm10: number | null; pm25: number | null }): Carry[] {
  const out: Carry[] = [];
  if (o.rain >= 50) out.push({ id: 'umbrella', label: '우산', kind: 'umbrella' });
  else if (o.rain >= 30) out.push({ id: 'foldUmbrella', label: '접이식 우산', kind: 'umbrella' });
  if (o.eff <= 4 || (o.eff <= 10 && o.wind >= 7)) out.push({ id: 'scarf', label: '목도리', kind: 'scarf' });
  if (o.eff <= 4) out.push({ id: 'gloves', label: '장갑', kind: 'gloves' });
  if ((o.pm10 !== null && o.pm10 > 80) || (o.pm25 !== null && o.pm25 > 35)) out.push({ id: 'mask', label: '마스크', kind: 'mask' });
  if (o.gap !== null && o.gap >= 10 && o.eff > 8) out.push({ id: 'outer', label: '겉옷 챙기기', kind: 'cardigan' });
  return out;
}

export const offsetText = (n: number) => (n === 0 ? '보정 없음' : `${n > 0 ? '+' : ''}${n}도 보정`);
