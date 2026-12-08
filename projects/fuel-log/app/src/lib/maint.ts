// 정비 메모: 무엇을 몇 km에 바꿨는지 적고, 다음 교체 km를 앱 안에서만 보여 준다(알림 없음).
export type Maint = { id: string; car: string; kind: string; km: number; date: string; every: number | null; memo: string };

export const KIND_MAX = 10;
export const MAINT_MAX = 100;
export const EVERY_MAX = 200_000;
/** 자주 쓰는 항목. 주기는 비워 두고 차 설명서 기준으로 직접 넣는다(엔진오일만 흔한 예시 값) */
export const MAINT_PRESETS: { kind: string; every: number | null }[] = [
  { kind: '엔진오일', every: 10000 },
  { kind: '에어컨 필터', every: null },
  { kind: '타이어', every: null },
  { kind: '와이퍼', every: null },
  { kind: '배터리', every: null },
];
/** '곧'으로 보여 줄 남은 거리 */
export const SOON_KM = 1000;

export type Due = { m: Maint; due: number; left: number | null; state: 'over' | 'soon' | 'ok' | 'unknown' };

/** 항목별 가장 최근 기록으로 다음 교체 km를 낸다. 주기가 없는 항목은 뺀다. 급한 것부터 */
export function dues(list: Maint[], curOdo: number | null): Due[] {
  const latest = new Map<string, Maint>();
  for (const m of list) {
    const k = m.kind.trim();
    const was = latest.get(k);
    if (!was || m.km > was.km || (m.km === was.km && m.date > was.date)) latest.set(k, m);
  }
  const out: Due[] = [];
  for (const m of latest.values()) {
    if (!m.every) continue;
    const due = m.km + m.every;
    const left = curOdo === null ? null : due - curOdo;
    out.push({ m, due, left, state: left === null ? 'unknown' : left <= 0 ? 'over' : left <= SOON_KM ? 'soon' : 'ok' });
  }
  const rank = { over: 0, soon: 1, ok: 2, unknown: 3 };
  return out.sort((a, b) => rank[a.state] - rank[b.state] || (a.left ?? a.due) - (b.left ?? b.due));
}

/** '엔진오일 교체까지 1,200km 남았어요' 같은 한 줄 */
export function dueText(d: Due): string {
  const n = (x: number) => `${Math.round(x).toLocaleString('en-US')}km`;
  if (d.state === 'unknown') return `${d.m.kind}: ${n(d.due)}에 교체 예정`;
  if (d.state === 'over') return `${d.m.kind}: 교체 예정 ${n(d.due)}을 ${n(-(d.left ?? 0))} 지났어요`;
  return `${d.m.kind}: 교체까지 ${n(d.left ?? 0)} 남았어요`;
}
