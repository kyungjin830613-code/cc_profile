// 고를 수 있는 생활 소모품 목록과 '보통 권장 주기'.
// 주기는 흔히 안내되는 값일 뿐이라 화면에 늘 "보통 권장 주기 · 제품 설명서 기준으로 바꾸세요"를 함께 보여 주고, 사용자가 바꿀 수 있다.
// 건강·위생 효과를 말하지 않는다(문구 검사 테스트).

export type Unit = 'day' | 'week' | 'month';
export type Zone = 'kitchen' | 'bath' | 'living' | 'bed' | 'etc';
export type IconKey =
  | 'purifier'
  | 'air'
  | 'aircon'
  | 'humidifier'
  | 'toothbrush'
  | 'sponge'
  | 'shower'
  | 'boiler'
  | 'smoke'
  | 'fridge'
  | 'bedding'
  | 'mattress'
  | 'washer'
  | 'glasses'
  | 'hood'
  | 'vacuum'
  | 'towel'
  | 'drain'
  | 'board'
  | 'pillow'
  | 'box';

export const ZONES: { id: Zone; label: string }[] = [
  { id: 'kitchen', label: '주방' },
  { id: 'bath', label: '욕실' },
  { id: 'living', label: '거실' },
  { id: 'bed', label: '침실' },
  { id: 'etc', label: '기타' },
];
export const zoneLabel = (z: Zone) => ZONES.find((x) => x.id === z)!.label;
export const isZone = (z: unknown): z is Zone => ZONES.some((x) => x.id === z);

export const ICONS: IconKey[] = ['purifier', 'air', 'aircon', 'humidifier', 'toothbrush', 'sponge', 'shower', 'boiler', 'smoke', 'fridge', 'bedding', 'mattress', 'washer', 'glasses', 'hood', 'vacuum', 'towel', 'drain', 'board', 'pillow', 'box'];
export const isIcon = (x: unknown): x is IconKey => ICONS.includes(x as IconKey);

export type CatalogItem = { id: string; name: string; icon: IconKey; zone: Zone; every: number; unit: Unit; popular?: boolean };

/** 화면에 같이 보여 줄 안내(정확한 값이 아니라는 표시) */
export const CYCLE_NOTE = '보통 권장 주기 · 제품 설명서 기준으로 바꾸세요';

export const CATALOG: CatalogItem[] = [
  { id: 'water-filter', name: '정수기 필터', icon: 'purifier', zone: 'kitchen', every: 6, unit: 'month', popular: true },
  { id: 'scrubber', name: '수세미', icon: 'sponge', zone: 'kitchen', every: 1, unit: 'month', popular: true },
  { id: 'fridge-deo', name: '냉장고 탈취제', icon: 'fridge', zone: 'kitchen', every: 3, unit: 'month', popular: true },
  { id: 'hood-filter', name: '주방 후드 필터 청소', icon: 'hood', zone: 'kitchen', every: 3, unit: 'month' },
  { id: 'cutting-board', name: '도마 교체', icon: 'board', zone: 'kitchen', every: 12, unit: 'month' },
  { id: 'toothbrush', name: '칫솔', icon: 'toothbrush', zone: 'bath', every: 3, unit: 'month', popular: true },
  { id: 'shower-filter', name: '샤워기 필터', icon: 'shower', zone: 'bath', every: 1, unit: 'month', popular: true },
  { id: 'drain', name: '욕실 배수구 청소', icon: 'drain', zone: 'bath', every: 2, unit: 'week' },
  { id: 'towel', name: '수건 바꾸기', icon: 'towel', zone: 'bath', every: 12, unit: 'month' },
  { id: 'air-filter', name: '공기청정기 필터', icon: 'air', zone: 'living', every: 6, unit: 'month', popular: true },
  { id: 'aircon-filter', name: '에어컨 필터 청소', icon: 'aircon', zone: 'living', every: 2, unit: 'week', popular: true },
  { id: 'humidifier', name: '가습기 세척', icon: 'humidifier', zone: 'living', every: 1, unit: 'week', popular: true },
  { id: 'vacuum-filter', name: '청소기 필터 청소', icon: 'vacuum', zone: 'living', every: 1, unit: 'month' },
  { id: 'bedding', name: '침구 세탁', icon: 'bedding', zone: 'bed', every: 2, unit: 'week', popular: true },
  { id: 'pillow-cover', name: '베개 커버 세탁', icon: 'pillow', zone: 'bed', every: 1, unit: 'week' },
  { id: 'mattress', name: '매트리스 뒤집기', icon: 'mattress', zone: 'bed', every: 3, unit: 'month', popular: true },
  { id: 'washer-tub', name: '세탁조 청소', icon: 'washer', zone: 'etc', every: 1, unit: 'month', popular: true },
  { id: 'boiler', name: '보일러 점검', icon: 'boiler', zone: 'etc', every: 12, unit: 'month', popular: true },
  { id: 'smoke-detector', name: '화재감지기 배터리 점검', icon: 'smoke', zone: 'etc', every: 12, unit: 'month', popular: true },
  { id: 'glasses', name: '안경·렌즈 케이스 세척', icon: 'glasses', zone: 'etc', every: 1, unit: 'week' },
];

export const catalogById = (id: string) => CATALOG.find((c) => c.id === id);
