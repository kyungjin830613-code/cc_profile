// 기기 안에만 저장하는 값(서버 없음): 지금 명단, 모드별 설정, 마지막 결과(결과 코드), 저장한 명단(10개).
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
import { LABEL_MAX, LADDER_MAX, type LadderPreset, type LadderSet } from './ladder';
import { NAMES_MAX, cleanName } from './names';
import { SEED_MAX } from './rng';
import { PAIR_MAX, TEAM_MAX, TEAM_MIN, livePairs, type Pair, type TeamSet } from './teams';

export const STORE_KEY = 'sadari-team.v1';
export const BACKUP_KEY = 'sadari-team.backup';
export const VERSION = 1;
export const LISTS_MAX = 10;
export const LIST_TITLE_MAX = 10;
export const LIST_PRESETS = ['회사 팀', '가족', '친구 모임', '스터디', '운동 모임'];

export type Mode = 'ladder' | 'team' | 'order';
export const MODES: Mode[] = ['ladder', 'team', 'order'];
export type Run = { seed: number; sig: string };
export type SavedList = { id: string; title: string; names: string[] };
export type Data = {
  v: 1;
  mode: Mode;
  names: string[];
  ladder: LadderSet;
  team: TeamSet;
  runs: Partial<Record<Mode, Run>>;
  lists: SavedList[];
};

export const emptyData = (): Data => ({
  v: 1,
  mode: 'ladder',
  names: [],
  ladder: { preset: 'duty', duty: 1, labels: [] },
  team: { by: 'count', count: 2, size: 3, pairs: [] },
  runs: {},
  lists: [],
});

type O = Record<string, unknown>;
const obj = (x: unknown): O | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : null);
const ID = /^[a-z][a-z0-9]{0,19}$/i;
const int = (x: unknown, lo: number, hi: number, d: number) => (typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi ? x : d);
const str = (x: unknown, max: number) => (typeof x === 'string' ? Array.from(x).slice(0, max).join('') : '');

export function cleanNames(x: unknown, max = NAMES_MAX): string[] {
  if (!Array.isArray(x)) return [];
  const out: string[] = [];
  for (const v of x) {
    if (typeof v !== 'string') continue;
    const nm = cleanName(v);
    if (nm && !out.includes(nm)) out.push(nm);
    if (out.length >= max) break;
  }
  return out;
}

function cleanLadder(x: unknown): LadderSet {
  const o = obj(x);
  const d = emptyData().ladder;
  if (!o) return d;
  const preset = (['duty', 'order', 'custom'] as LadderPreset[]).includes(o.preset as LadderPreset) ? (o.preset as LadderPreset) : d.preset;
  const labels = Array.isArray(o.labels) ? o.labels.slice(0, LADDER_MAX).map((v) => str(v, LABEL_MAX)) : [];
  return { preset, duty: int(o.duty, 1, LADDER_MAX - 1, 1), labels };
}

function cleanPairs(x: unknown): Pair[] {
  if (!Array.isArray(x)) return [];
  const out: Pair[] = [];
  for (const raw of x) {
    const o = obj(raw);
    if (!o || (o.kind !== 'apart' && o.kind !== 'together')) continue;
    const a = cleanName(str(o.a, 40));
    const b = cleanName(str(o.b, 40));
    if (!a || !b || a === b) continue;
    out.push({ a, b, kind: o.kind });
    if (out.length >= PAIR_MAX) break;
  }
  return out;
}

function cleanTeam(x: unknown): TeamSet {
  const o = obj(x);
  const d = emptyData().team;
  if (!o) return d;
  return { by: o.by === 'size' ? 'size' : 'count', count: int(o.count, TEAM_MIN, TEAM_MAX, d.count), size: int(o.size, 1, 15, d.size), pairs: cleanPairs(o.pairs) };
}

function cleanRuns(x: unknown): Partial<Record<Mode, Run>> {
  const o = obj(x);
  const out: Partial<Record<Mode, Run>> = {};
  if (!o) return out;
  for (const m of MODES) {
    const r = obj(o[m]);
    if (r && typeof r.sig === 'string' && r.sig.length < 4000) {
      const seed = int(r.seed, 0, SEED_MAX - 1, -1);
      if (seed >= 0) out[m] = { seed, sig: r.sig };
    }
  }
  return out;
}

function cleanLists(x: unknown): SavedList[] {
  if (!Array.isArray(x)) return [];
  const out: SavedList[] = [];
  const seen = new Set<string>();
  for (const raw of x) {
    const o = obj(raw);
    if (!o || typeof o.id !== 'string' || !ID.test(o.id) || seen.has(o.id)) continue;
    const names = cleanNames(o.names);
    if (!names.length) continue;
    seen.add(o.id);
    out.push({ id: o.id, title: str(o.title, LIST_TITLE_MAX).trim() || '내 명단', names });
    if (out.length >= LISTS_MAX) break;
  }
  return out;
}

export type Restored = { data: Data; keep: string | null };

export function restore(raw: string | null): Restored {
  if (!raw) return { data: emptyData(), keep: null };
  let o: O | null;
  try {
    o = obj(JSON.parse(raw));
  } catch {
    return { data: emptyData(), keep: raw };
  }
  if (!o || o.v !== VERSION) return { data: emptyData(), keep: raw };
  return {
    data: {
      v: 1,
      mode: MODES.includes(o.mode as Mode) ? (o.mode as Mode) : 'ladder',
      names: cleanNames(o.names),
      ladder: cleanLadder(o.ladder),
      team: cleanTeam(o.team),
      runs: cleanRuns(o.runs),
      lists: cleanLists(o.lists),
    },
    keep: null,
  };
}

export const serialize = (d: Data) => JSON.stringify(d);

/** 새 id: 쓰지 않은 가장 작은 번호 */
export function newId(prefix: string, used: Iterable<string>): string {
  const set = new Set(used);
  for (let k = 1; ; k++) if (!set.has(`${prefix}${k}`)) return `${prefix}${k}`;
}

/** 명단 저장: 같은 이름의 명단이 있으면 바꿔 넣고, 10개가 넘으면 오래된 것(맨 뒤)을 뺀다 */
export function saveList(d: Data, title: string, names: string[]): { data: Data; replaced: boolean } {
  const t = Array.from(title.trim()).slice(0, LIST_TITLE_MAX).join('') || '내 명단';
  const same = d.lists.find((l) => l.title === t);
  if (same) return { data: { ...d, lists: [{ ...same, names: [...names] }, ...d.lists.filter((l) => l.id !== same.id)] }, replaced: true };
  const rec = { id: newId('l', d.lists.map((l) => l.id)), title: t, names: [...names] };
  return { data: { ...d, lists: [rec, ...d.lists].slice(0, LISTS_MAX) }, replaced: false };
}

/** 결과가 지금 입력과 맞는지 보는 열쇠: 모드마다 결과에 영향을 주는 값만 */
export function sigOf(d: Pick<Data, 'names' | 'ladder' | 'team'>, mode: Mode, labels?: string[]): string {
  if (mode === 'ladder') return JSON.stringify(['L', d.names.slice(0, LADDER_MAX), labels ?? []]);
  if (mode === 'team') return JSON.stringify(['T', d.names, d.team.by, d.team.by === 'count' ? d.team.count : d.team.size, livePairs(d.names, d.team.pairs).map((p) => [p.a, p.b, p.kind])]);
  return JSON.stringify(['O', d.names]);
}
