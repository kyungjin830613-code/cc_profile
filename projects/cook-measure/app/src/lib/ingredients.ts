// 계량 단위와 재료별 대략 밀도(1ml가 몇 g인지). 이 앱의 모든 기준값은 이 파일 한 곳에만 있다.
//
// 출처·기준(모두 '대략' 값이라 앱 화면에도 그렇게 표시한다):
// - 단위 부피: 한국 요리책·조리 교재에서 쓰는 표준 계량 — 1컵 = 200ml, 1큰술(Ts) = 15ml, 1작은술(ts) = 5ml.
//   (미국식 1cup = 약 240ml와 다르다. 이 앱은 한국 기준 200ml를 쓴다.)
// - 종이컵: 일회용 자판기 종이컵 가득 약 180ml(흔히 인용되는 값, 제품마다 다름).
// - 밥숟가락: 집에서 쓰는 밥숟가락 한 술 약 10ml(계량 큰술 15ml보다 작다고 흔히 안내하는 값, 숟가락마다 다름).
// - 재료 밀도: 요리책·식품 계량표·USDA FoodData Central 가정용 계량(household measure) 무게 등에서
//   널리 인용되는 값의 범위 안에서 보수적으로(가운데 값, 반올림) 골랐다. 가루는 체 치지 않고 살살 떠서 깎은 상태,
//   장류는 꾹 눌러 담지 않은 상태 기준이다. 담는 방법·습도·제품에 따라 10~20% 달라질 수 있다.
// 값을 고칠 때는 app/src/lib/cook.test.ts의 기대값(설탕 1컵 170g 등)도 같이 고친다.

export type UnitKind = 'volume' | 'weight';
export type UnitId = 'cup' | 'paper' | 'tbsp' | 'tsp' | 'spoon' | 'ml' | 'l' | 'g' | 'kg';

export type Unit = {
  id: UnitId;
  label: string;
  kind: UnitKind;
  /** volume이면 ml, weight이면 g */
  size: number;
  /** 숟가락·컵처럼 분수(1/2 등)로 보여 주는 단위 */
  fraction: boolean;
  /** 사람·도구마다 차이가 커서 '대략'을 꼭 붙이는 단위 */
  rough?: boolean;
  desc: string;
};

export const UNITS: Unit[] = [
  { id: 'cup', label: '컵', kind: 'volume', size: 200, fraction: true, desc: '계량컵 1컵 = 200ml (한국 기준)' },
  { id: 'paper', label: '종이컵', kind: 'volume', size: 180, fraction: true, rough: true, desc: '종이컵 가득 약 180ml' },
  { id: 'tbsp', label: '큰술', kind: 'volume', size: 15, fraction: true, desc: '계량 큰술 1 = 15ml' },
  { id: 'tsp', label: '작은술', kind: 'volume', size: 5, fraction: true, desc: '계량 작은술 1 = 5ml' },
  { id: 'spoon', label: '밥숟가락', kind: 'volume', size: 10, fraction: true, rough: true, desc: '밥숟가락 한 술 약 10ml' },
  { id: 'ml', label: 'ml', kind: 'volume', size: 1, fraction: false, desc: '밀리리터' },
  { id: 'l', label: 'L', kind: 'volume', size: 1000, fraction: false, desc: '1L = 1,000ml' },
  { id: 'g', label: 'g', kind: 'weight', size: 1, fraction: false, desc: '그램' },
  { id: 'kg', label: 'kg', kind: 'weight', size: 1000, fraction: false, desc: '1kg = 1,000g' },
];

export const UNIT: Record<UnitId, Unit> = Object.fromEntries(UNITS.map((u) => [u.id, u])) as Record<UnitId, Unit>;

/** 첫 화면 단위 버튼(8개, 4칸 x 2줄). L은 결과 표에만 */
export const PICK_UNITS: UnitId[] = ['cup', 'paper', 'tbsp', 'tsp', 'spoon', 'ml', 'g', 'kg'];

export type Group = '기본' | '가루' | '장·양념' | '기름·액체' | '곡물';

export type Ingredient = {
  id: string;
  name: string;
  /** 1ml의 무게(g). 대략 값 */
  density: number;
  group: Group;
  /** 담는 상태 안내 */
  note?: string;
};

export const INGREDIENTS: Ingredient[] = [
  { id: 'water', name: '물', density: 1.0, group: '기본' },
  { id: 'sugar', name: '설탕', density: 0.85, group: '기본', note: '백설탕, 살살 떠서 깎은 상태' },
  { id: 'salt', name: '소금', density: 1.2, group: '기본', note: '고운 소금(꽃소금). 굵은 천일염은 더 가벼워요' },
  { id: 'flour', name: '밀가루', density: 0.53, group: '가루', note: '중력분, 체 치지 않고 살살 떠서 깎은 상태' },
  { id: 'starch', name: '전분', density: 0.6, group: '가루', note: '감자·옥수수 전분' },
  { id: 'chili', name: '고춧가루', density: 0.45, group: '가루', note: '고운 고춧가루, 눌러 담지 않은 상태' },
  { id: 'soy', name: '간장', density: 1.15, group: '장·양념' },
  { id: 'gochujang', name: '고추장', density: 1.25, group: '장·양념', note: '꾹 눌러 담지 않은 상태' },
  { id: 'doenjang', name: '된장', density: 1.2, group: '장·양념', note: '꾹 눌러 담지 않은 상태' },
  { id: 'syrup', name: '올리고당·물엿', density: 1.35, group: '장·양념' },
  { id: 'honey', name: '꿀', density: 1.4, group: '장·양념' },
  { id: 'vinegar', name: '식초', density: 1.0, group: '장·양념' },
  { id: 'oil', name: '식용유', density: 0.92, group: '기름·액체' },
  { id: 'sesame', name: '참기름', density: 0.92, group: '기름·액체' },
  { id: 'milk', name: '우유', density: 1.03, group: '기름·액체' },
  { id: 'rice', name: '쌀', density: 0.8, group: '곡물', note: '씻기 전 백미' },
];

export const INGREDIENT: Record<string, Ingredient> = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

export const GROUPS: Group[] = ['기본', '가루', '장·양념', '기름·액체', '곡물'];

export const ROUGH_NOTICE = '모든 값은 대략이에요. 담는 방법·재료 상태·도구에 따라 10~20% 달라질 수 있어요.';
