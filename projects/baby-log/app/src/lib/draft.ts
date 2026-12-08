// 기록 고치기·지난 시간으로 넣기 화면의 입력값 ↔ 기록. 입력이 이상하면 이유를 한 문장으로 돌려준다.
import { ML_MAX, SIDE_MAX_MIN, SLEEP_MAX, type Diaper, type Entry, type Kind, type Side } from './model';
import { cleanNote } from './store';
import { MIN, addDays, atTime, dayStart, hhmm } from './time';

export type Draft = {
  id: string;
  kind: Kind;
  /** 그날 0시 */
  day: number;
  time: string;
  /** 수면: 깬 시각 */
  endTime: string;
  lMin: string;
  rMin: string;
  side: Side;
  ml: string;
  diaper: Diaper;
  note: string;
  /** 고치기 전 기록(분이 그대로면 초 단위 값을 지킨다) */
  orig?: Entry;
  /** 시각을 그대로 두면 쓸 정확한 값(초까지). 같은 분에 넣은 기록의 순서가 바뀌지 않게 */
  exact?: number;
  exactEnd?: number;
};

/** 같은 분이면 정확한 값을 쓴다 */
function keep(ms: number | null, exact: number | undefined): number | null {
  if (ms === null || exact === undefined) return ms;
  const f = new Date(exact);
  f.setSeconds(0, 0);
  return f.getTime() === ms ? exact : ms;
}

const mins = (ms: number | undefined) => String(Math.round((ms ?? 0) / MIN));

export function newDraft(kind: Kind, id: string, now: number, ml = 100): Draft {
  // 수면은 '1시간 전 ~ 지금'으로 시작(자정 직후면 잠든 날은 어제)
  const start = kind === 'sleep' ? now - 60 * MIN : now;
  return {
    id,
    kind,
    day: dayStart(start),
    time: hhmm(start),
    endTime: hhmm(now),
    lMin: '0',
    rMin: '0',
    side: 'L',
    ml: String(ml),
    diaper: 'pee',
    note: '',
    exact: start,
    exactEnd: now,
  };
}

export function draftOf(e: Entry): Draft {
  return {
    id: e.id,
    kind: e.kind,
    day: dayStart(e.at),
    time: hhmm(e.at),
    endTime: hhmm(e.end ?? e.at),
    lMin: mins(e.l),
    rMin: mins(e.r),
    side: e.side ?? 'L',
    ml: String(e.ml ?? 100),
    diaper: e.diaper ?? 'pee',
    note: e.note ?? '',
    orig: e,
    exact: e.at,
    exactEnd: e.end,
  };
}

/** 0 이상 정수만(전각 숫자도 읽음). 못 읽으면 null */
export function intOf(s: string): number | null {
  const t = s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[\s,]/g, '');
  if (!/^\d{1,5}$/.test(t)) return null;
  return Number(t);
}

export type Built = { ok: true; entry: Entry } | { ok: false; error: string };

/** 입력값으로 기록 만들기. now보다 1분 넘게 뒤(미래)는 받지 않는다 */
export function buildEntry(d: Draft, baby: string, now: number): Built {
  const at = keep(atTime(d.day, d.time), d.exact);
  if (at === null) return { ok: false, error: '시각을 넣어 주세요' };
  if (at > now + MIN) return { ok: false, error: '아직 오지 않은 시각이에요. 날짜나 시각을 확인해 주세요' };
  const note = cleanNote(d.note);
  const e: Entry = { id: d.id, baby, kind: d.kind, at };
  if (note) e.note = note;
  switch (d.kind) {
    case 'breast': {
      const l = intOf(d.lMin);
      const r = intOf(d.rMin);
      if (l === null || r === null) return { ok: false, error: '분은 숫자로 넣어 주세요' };
      if (l > SIDE_MAX_MIN || r > SIDE_MAX_MIN) return { ok: false, error: `한쪽은 ${SIDE_MAX_MIN}분까지 넣을 수 있어요` };
      if (l === 0 && r === 0) return { ok: false, error: '왼쪽이나 오른쪽 시간을 넣어 주세요' };
      // 분이 그대로면 원래 값(초 단위)을 지킨다
      const o = d.orig;
      e.l = o && o.kind === 'breast' && mins(o.l) === String(l) ? (o.l ?? 0) : l * MIN;
      e.r = o && o.kind === 'breast' && mins(o.r) === String(r) ? (o.r ?? 0) : r * MIN;
      e.side = l === 0 ? 'R' : r === 0 ? 'L' : d.side;
      e.end = o && o.kind === 'breast' && o.at === at && e.l === o.l && e.r === o.r && o.end ? o.end : at + e.l + e.r;
      break;
    }
    case 'formula':
    case 'pumped': {
      const ml = intOf(d.ml);
      if (ml === null || ml < 1 || ml > ML_MAX) return { ok: false, error: `1~${ML_MAX}ml 사이로 넣어 주세요` };
      e.ml = ml;
      break;
    }
    case 'diaper':
      e.diaper = d.diaper;
      break;
    case 'sleep': {
      let end = atTime(d.day, d.endTime);
      if (end === null) return { ok: false, error: '깬 시각을 넣어 주세요' };
      // 깬 시각이 잠든 시각보다 앞이면 다음 날로 본다(밤 11시 → 새벽 5시)
      if (end <= at) end = atTime(addDays(d.day, 1), d.endTime) ?? end;
      end = keep(end, d.exactEnd) ?? end;
      if (end - at > SLEEP_MAX) return { ok: false, error: '수면은 24시간까지 넣을 수 있어요' };
      if (end > now + MIN) return { ok: false, error: '깬 시각이 아직 오지 않았어요. 자는 중이면 "잠들었어요" 타이머를 써 주세요' };
      e.end = end;
      break;
    }
    case 'memo':
      if (!note) return { ok: false, error: '메모를 적어 주세요' };
      break;
    default:
      break;
  }
  return { ok: true, entry: e };
}
