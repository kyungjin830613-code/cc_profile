// 주유 기록과 연비 계산.
// 연비는 '가득 → 가득' 방식: 가득 채운 주유를 출발점으로 두고, 다음 가득 주유까지 달린 거리 ÷ 그 사이(다음 가득 포함) 넣은 연료.
// 부분 주유는 다음 가득 주유 때 함께 계산한다. 첫 가득 주유 전의 부분 주유는 연비에서 빠진다(비용 합계에는 들어간다).
import { parseNum, roundTo } from './num';

export type Fuel = 'gas' | 'diesel' | 'lpg' | 'ev';
export type QtyUnit = 'L' | 'kWh';
export const FUELS: Fuel[] = ['gas', 'diesel', 'lpg', 'ev'];
export const FUEL_INFO: Record<Fuel, { name: string; unit: QtyUnit }> = {
  gas: { name: '휘발유', unit: 'L' },
  diesel: { name: '경유', unit: 'L' },
  lpg: { name: 'LPG', unit: 'L' },
  ev: { name: '전기', unit: 'kWh' },
};
export const isFuel = (x: unknown): x is Fuel => typeof x === 'string' && (FUELS as string[]).includes(x);
export const unitOf = (f: Fuel): QtyUnit => FUEL_INFO[f].unit;

/** 입력 한도 */
export const LIMITS = { odo: 2_000_000, trip: 5000, qty: 300, cost: 1_000_000, unit: 10_000, memo: 40 } as const;
/** 지난 기록보다 이만큼 넘게 늘면 '맞는지 확인' 안내(저장은 된다) */
export const JUMP_WARN = 2000;

export type Entry = {
  id: string;
  car: string;
  /** 'YYYY-MM-DD' */
  date: string;
  /** 누적 주행거리(km). 지난 주유 후 거리로 넣었으면 null */
  odo: number | null;
  /** 지난 주유 후 달린 거리(km). 누적으로 넣었으면 null */
  trip: number | null;
  /** 주유량(L 또는 kWh) */
  qty: number;
  /** 낸 돈(원) */
  cost: number;
  /** 단가(원/L, 원/kWh) */
  unit: number;
  full: boolean;
  /** 지난 주유를 기록하지 못함(이번 구간 연비는 빼고 계산) */
  missed: boolean;
  fuel: Fuel;
  memo: string;
  /** 만든 순서(같은 날 여러 번일 때 순서) */
  n: number;
};

/**
 * 시간 순서: 날짜 → 같은 날이면 넣은 순서.
 * (같은 날을 주행거리로 줄 세우면 '줄어든 주행거리' 오타가 앞 기록처럼 숨어 버려서, 넣은 순서를 따른다)
 */
export function byTime(a: Entry, b: Entry): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.n - b.n;
}
export const sorted = (list: Entry[]) => [...list].sort(byTime);

export type Issue = 'down' | 'same' | 'jump' | null;
/** start: 첫 출발점 / seg: 연비 나옴 / wait: 부분 주유(다음 가득 때 계산) / before: 첫 가득 전 부분 주유 / broken: 구간에 빠진 값이 있어 연비 빠짐 */
export type Status = 'start' | 'seg' | 'wait' | 'before' | 'broken';
export type Segment = { fromId: string; toId: string; dist: number; qty: number; cost: number; eff: number; unit: QtyUnit; fills: number; endDate: string };
export type Row = { e: Entry; dist: number | null; odo: number | null; issue: Issue; status: Status; seg: Segment | null; why?: 'dist' | 'missed' | 'unit' };
export type Analysis = { rows: Row[]; segs: Segment[]; lastOdo: number | null };

/** 한 차의 기록을 시간 순서로 훑어 구간(가득→가득)별 연비를 낸다 */
export function analyze(list: Entry[]): Analysis {
  const rows: Row[] = [];
  const segs: Segment[] = [];
  let prevOdo: number | null = null;
  let anchor: Entry | null = null;
  let anchorUnit: QtyUnit = 'L';
  let dist = 0;
  let qty = 0;
  let cost = 0;
  let fills = 0;
  let broken: Row['why'] | null = null;
  for (const e of sorted(list)) {
    let d: number | null = null;
    let odo: number | null = null;
    let issue: Issue = null;
    if (e.odo !== null) {
      odo = e.odo;
      if (prevOdo !== null) {
        d = e.odo - prevOdo;
        if (d < 0) issue = 'down';
        else if (d === 0) issue = 'same';
      }
    } else if (e.trip !== null) {
      d = e.trip;
      odo = prevOdo !== null ? prevOdo + e.trip : null;
      if (d === 0) issue = 'same';
    }
    if (d !== null && d > LIMITS.trip && !e.missed) issue = 'jump';
    if (issue) d = null;
    // 주행거리가 줄었으면 새 값을 믿고 이어 간다(앞 기록이 잘못됐을 수도 있어 둘 다 '확인' 표시)
    if (odo !== null) prevOdo = odo;

    const row: Row = { e, dist: d, odo, issue, status: 'wait', seg: null };
    if (anchor) {
      if (d === null) broken = broken ?? 'dist';
      if (e.missed) broken = broken ?? 'missed';
      if (unitOf(e.fuel) !== anchorUnit) broken = broken ?? 'unit';
      dist += d ?? 0;
      qty += e.qty;
      cost += e.cost;
      fills++;
    }
    if (e.full) {
      if (!anchor) row.status = 'start';
      else if (broken || dist <= 0 || qty <= 0) {
        row.status = 'broken';
        row.why = broken ?? 'dist';
      } else {
        const seg: Segment = { fromId: anchor.id, toId: e.id, dist, qty, cost, eff: dist / qty, unit: anchorUnit, fills, endDate: e.date };
        segs.push(seg);
        row.status = 'seg';
        row.seg = seg;
      }
      anchor = e;
      anchorUnit = unitOf(e.fuel);
      dist = qty = cost = fills = 0;
      broken = null;
    } else {
      row.status = anchor ? 'wait' : 'before';
      if (anchor && broken) row.why = broken;
    }
    rows.push(row);
  }
  return { rows, segs, lastOdo: prevOdo };
}

export type Stats = { recent: Segment | null; avg: number | null; perKm: number | null; dist: number; count: number };

/** 연비 요약: 평균은 구간 연비의 평균이 아니라 '전체 거리 ÷ 전체 연료'(가중 평균) */
export function stats(segs: Segment[], unit: QtyUnit): Stats {
  const s = segs.filter((x) => x.unit === unit);
  if (!s.length) return { recent: null, avg: null, perKm: null, dist: 0, count: 0 };
  const dist = s.reduce((a, x) => a + x.dist, 0);
  const qty = s.reduce((a, x) => a + x.qty, 0);
  const cost = s.reduce((a, x) => a + x.cost, 0);
  return { recent: s[s.length - 1], avg: dist / qty, perKm: cost / dist, dist, count: s.length };
}

export type Month = { key: string; cost: number; qty: number; fills: number };

/** 달별 주유비(끝 달 포함 n달, 오래된 달부터) */
export function monthly(list: Entry[], endKey: string, n: number): Month[] {
  const out: Month[] = [];
  const [y, m] = endKey.split('-').map(Number);
  for (let i = n - 1; i >= 0; i--) {
    const k = y * 12 + (m - 1) - i;
    const key = `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
    const es = list.filter((e) => e.date.startsWith(key));
    out.push({ key, cost: es.reduce((a, e) => a + e.cost, 0), qty: es.reduce((a, e) => a + e.qty, 0), fills: es.length });
  }
  return out;
}

/** 단가 흐름: 최근 n번(같은 단위, 단가 0 초과) */
export function priceTrend(list: Entry[], unit: QtyUnit, n = 10): { id: string; date: string; unit: number }[] {
  return sorted(list)
    .filter((e) => unitOf(e.fuel) === unit && e.unit > 0)
    .slice(-n)
    .map((e) => ({ id: e.id, date: e.date, unit: e.unit }));
}

/** 앞으로 달릴 거리의 예상 연료·비용(내 평균 연비 기준) */
export function forecast(distKm: number, avgEff: number, unitPrice: number): { qty: number; cost: number } | null {
  if (!(distKm > 0) || !(avgEff > 0) || !(unitPrice >= 0)) return null;
  const q = distKm / avgEff;
  return { qty: q, cost: q * unitPrice };
}

// ── 입력 ──

export type Trio = { qty: number | null; cost: number | null; unit: number | null; auto: 'qty' | 'cost' | 'unit' | null; errors: Partial<Record<'qty' | 'cost' | 'unit' | 'trio', string>> };

const range = (v: number | null, min: number, max: number, minOk: boolean, label: string, unit: string): string | undefined => {
  if (v === null) return undefined;
  if (minOk ? v < min : v <= min) return minOk ? `${label}은 0 이상이에요` : `${label}은 0보다 커야 해요`;
  if (v > max) return `${label}은 ${max.toLocaleString('en-US')}${unit}까지 넣을 수 있어요`;
  return undefined;
};

/** 주유량·금액·단가 중 둘을 넣으면 나머지 하나를 계산한다. 셋 다 넣었는데 서로 안 맞으면 알려 준다 */
export function solveTrio(qtyS: string, costS: string, unitS: string, qUnit: QtyUnit): Trio {
  const raw = { qty: qtyS.trim(), cost: costS.trim(), unit: unitS.trim() };
  const p = { qty: raw.qty ? parseNum(raw.qty) : null, cost: raw.cost ? parseNum(raw.cost) : null, unit: raw.unit ? parseNum(raw.unit) : null };
  const errors: Trio['errors'] = {};
  if (raw.qty && p.qty === null) errors.qty = '숫자로 넣어 주세요';
  if (raw.cost && p.cost === null) errors.cost = '숫자로 넣어 주세요';
  if (raw.unit && p.unit === null) errors.unit = '숫자로 넣어 주세요';
  errors.qty ??= range(p.qty, 0, LIMITS.qty, false, '주유량', qUnit);
  errors.cost ??= range(p.cost, 0, LIMITS.cost, true, '금액', '원');
  errors.unit ??= range(p.unit, 0, LIMITS.unit, true, '단가', '원');
  const ok = (k: 'qty' | 'cost' | 'unit') => p[k] !== null && !errors[k];
  let { qty, cost, unit } = { qty: ok('qty') ? p.qty : null, cost: ok('cost') ? p.cost : null, unit: ok('unit') ? p.unit : null };
  let auto: Trio['auto'] = null;
  const filled = [qty, cost, unit].filter((x) => x !== null).length;
  if (errors.qty || errors.cost || errors.unit) return { qty, cost, unit, auto, errors };
  if (filled === 3) {
    const expect = qty! * unit!;
    if (Math.abs(expect - cost!) > Math.max(100, cost! * 0.02)) errors.trio = `주유량 × 단가(${Math.round(expect).toLocaleString('en-US')}원)가 금액과 달라요. 셋 중 하나를 비우면 계산해 드려요`;
  } else if (filled === 2) {
    if (cost === null) {
      cost = Math.round(qty! * unit!);
      auto = 'cost';
      if (cost > LIMITS.cost) errors.trio = '금액이 너무 커요. 값을 확인해 주세요';
    } else if (qty === null) {
      if (unit === 0) errors.trio = '단가가 0원이면 주유량을 넣어 주세요';
      else {
        qty = roundTo(cost / unit!, 2);
        auto = 'qty';
        if (qty <= 0) errors.trio = '주유량이 0이 돼요. 값을 확인해 주세요';
        else if (qty > LIMITS.qty) errors.trio = `주유량이 ${LIMITS.qty}${qUnit}를 넘어요. 값을 확인해 주세요`;
      }
    } else {
      unit = roundTo(cost / qty, 1);
      auto = 'unit';
      if (unit > LIMITS.unit) errors.trio = '단가가 너무 커요. 값을 확인해 주세요';
    }
  }
  return { qty, cost, unit, auto, errors };
}

export type Form = { date: string; mode: 'odo' | 'trip'; odo: string; trip: string; qty: string; cost: string; unit: string; full: boolean; missed: boolean; fuel: Fuel; memo: string };
export type Checked = {
  entry: Entry | null;
  trio: Trio;
  errors: Partial<Record<'date' | 'dist' | 'trio' | 'need', string>>;
  warns: string[];
  /** 이 기록 앞(시간 순)의 주행거리 */
  prevOdo: number | null;
};

/** 메모 다듬기: 줄바꿈 없애고 40자까지 */
export const cleanMemo = (s: string) => Array.from(s.replace(/[\r\n\t]+/g, ' ')).slice(0, LIMITS.memo).join('');

/**
 * 입력 확인. others는 같은 차의 다른 기록(고치는 중이면 그 기록은 뺀 것).
 * 누적 주행거리는 앞뒤 기록 사이에 있어야 하고(줄면 저장 안 됨), 크게 늘면 안내만 한다.
 */
export function check(f: Form, others: Entry[], ctx: { id: string; car: string; n: number; today: string }): Checked {
  const errors: Checked['errors'] = {};
  const warns: string[] = [];
  const qUnit = unitOf(f.fuel);
  const trio = solveTrio(f.qty, f.cost, f.unit, qUnit);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !isRealDate(f.date)) errors.date = '날짜를 골라 주세요';
  else if (f.date > ctx.today) errors.date = '앞으로 올 날짜는 넣을 수 없어요';

  let odo: number | null = null;
  let trip: number | null = null;
  const distRaw = (f.mode === 'odo' ? f.odo : f.trip).trim();
  const dv = distRaw ? parseNum(distRaw) : null;
  if (!distRaw) errors.dist = f.mode === 'odo' ? '계기판의 누적 주행거리를 넣어 주세요' : '지난 주유 후 달린 거리를 넣어 주세요';
  else if (dv === null) errors.dist = '숫자로 넣어 주세요';
  else if (f.mode === 'odo') {
    if (dv <= 0) errors.dist = '0보다 커야 해요';
    else if (dv > LIMITS.odo) errors.dist = '주행거리가 너무 커요';
    else odo = Math.round(dv * 10) / 10;
  } else {
    if (dv <= 0) errors.dist = '0보다 커야 해요';
    else if (dv > LIMITS.trip) errors.dist = `한 번에 ${LIMITS.trip.toLocaleString('en-US')}km까지 넣을 수 있어요`;
    else trip = Math.round(dv * 10) / 10;
  }

  if (trio.errors.trio) errors.trio = trio.errors.trio;
  const missing = [trio.qty, trio.cost, trio.unit].filter((x) => x === null).length;
  if (!errors.trio && !trio.errors.qty && !trio.errors.cost && !trio.errors.unit && missing > 0) errors.need = '주유량·금액·단가 중 두 가지를 넣어 주세요';

  // 앞뒤 기록과 주행거리 비교
  let prevOdo: number | null = null;
  const before = analyze(others);
  const cand: Entry = { id: ctx.id, car: ctx.car, date: errors.date ? ctx.today : f.date, odo, trip, qty: trio.qty ?? 0, cost: trio.cost ?? 0, unit: trio.unit ?? 0, full: f.full, missed: f.missed, fuel: f.fuel, memo: cleanMemo(f.memo), n: ctx.n };
  const after = analyze([...others, cand]);
  const idx = after.rows.findIndex((r) => r.e.id === ctx.id);
  for (let i = idx - 1; i >= 0; i--) {
    if (after.rows[i].odo !== null) {
      prevOdo = after.rows[i].odo;
      break;
    }
  }
  if (!errors.dist && (odo !== null || trip !== null)) {
    const me = after.rows[idx];
    if (odo !== null && me.issue === 'down') errors.dist = `앞 기록(${fmtKm(prevOdo!)})보다 커야 해요`;
    else if (odo !== null && me.issue === 'same') errors.dist = `앞 기록과 같아요. 숫자를 확인해 주세요`;
    else if (me.issue === 'jump') errors.dist = `앞 기록보다 ${LIMITS.trip.toLocaleString('en-US')}km 넘게 늘었어요. 그사이 주유를 기록하지 못했다면 아래 '지난 주유를 기록하지 못했어요'를 켜 주세요`;
    else if (!f.missed && me.dist !== null && me.dist > JUMP_WARN) warns.push(`앞 기록보다 ${fmtKm(me.dist)} 늘었어요. 맞는지 한 번 더 봐 주세요`);
    // 뒤 기록이 새로 '줄었어요'가 되면 막는다
    const next = after.rows[idx + 1];
    if (!errors.dist && odo !== null && next && next.issue && next.issue !== 'jump') {
      const was = before.rows.find((r) => r.e.id === next.e.id);
      if (!was || was.issue !== next.issue) errors.dist = `뒤 기록(${dateShort(next.e.date)} ${fmtKm(next.odo ?? 0)})보다 작아야 해요`;
    }
  }
  if (f.mode === 'trip' && !before.rows.length && f.full) warns.push('첫 가득 주유는 출발점이에요. 다음 가득 주유부터 연비가 나와요');
  const ok = !errors.date && !errors.dist && !errors.trio && !errors.need && !trio.errors.qty && !trio.errors.cost && !trio.errors.unit;
  return { entry: ok ? cand : null, trio, errors, warns, prevOdo };
}

const fmtKm = (n: number) => `${Math.round(n).toLocaleString('en-US')}km`;
const dateShort = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
function isRealDate(s: string): boolean {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 1990 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 빈 입력(차의 연료로) */
export const blankForm = (fuel: Fuel, today: string): Form => ({ date: today, mode: 'odo', odo: '', trip: '', qty: '', cost: '', unit: '', full: true, missed: false, fuel, memo: '' });

/** 기록 → 입력(고치기) */
export function toForm(e: Entry): Form {
  const s = (n: number) => String(roundTo(n, 2));
  return {
    date: e.date,
    mode: e.odo !== null ? 'odo' : 'trip',
    odo: e.odo !== null ? s(e.odo) : '',
    trip: e.trip !== null ? s(e.trip) : '',
    qty: s(e.qty),
    cost: s(e.cost),
    unit: '',
    full: e.full,
    missed: e.missed,
    fuel: e.fuel,
    memo: e.memo,
  };
}
