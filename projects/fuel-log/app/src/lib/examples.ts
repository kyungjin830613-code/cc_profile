// 둘러보기 예시: 일반 이름('예시 차')과 계산을 보여 주기 위한 값만. 가게·상표 이름 없음.
// 오늘 기준으로 지난 넉 달쯤의 주유 기록을 만든다(부분 주유 1번, 정비 메모 1개 포함).
import { addDays } from './dates';
import type { Entry } from './fuel';
import type { Maint } from './maint';

type Row = [daysAgo: number, odo: number, qty: number, unit: number, full: boolean];
const ROWS: Row[] = [
  [118, 41200, 45.0, 1712, true],
  [104, 41790, 44.1, 1698, true],
  [90, 42380, 46.2, 1684, true],
  [74, 42960, 25.0, 1690, false],
  [66, 43420, 54.5, 1676, true],
  [51, 44010, 44.8, 1659, true],
  [37, 44620, 46.0, 1648, true],
  [24, 45190, 43.6, 1662, true],
  [11, 45800, 47.1, 1671, true],
  [2, 46350, 42.3, 1665, true],
];

export function exampleEntries(car: string, today: string, startN: number): Entry[] {
  return ROWS.map(([ago, odo, qty, unit, full], i) => ({
    id: `e${startN + i}`,
    car,
    date: addDays(today, -ago),
    odo,
    trip: null,
    qty,
    cost: Math.round(qty * unit),
    unit,
    full,
    missed: false,
    fuel: 'gas',
    memo: i === 3 ? '조금만 넣음' : '',
    n: startN + i,
  }));
}

export function exampleMaint(car: string, today: string, id: string): Maint {
  return { id, car, kind: '엔진오일', km: 36900, date: addDays(today, -160), every: 10000, memo: '' };
}
