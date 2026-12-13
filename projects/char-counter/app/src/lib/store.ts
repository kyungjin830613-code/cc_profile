// 기기 안에만 저장하는 값(서버 없음). 문항마다 글·제한·기준을 따로 둔다.
import { BASES, type Basis, type NewlineRule } from './count';

export const STORE_KEY = 'char-counter.v1';
export const BACKUP_KEY = 'char-counter.backup';
export const MAX_DRAFTS = 50;
export const TITLE_MAX = 40;
/** 한 문항 글 최대 길이(UTF-16 칸). 자소서 문항은 보통 3,000자 안쪽이라 넉넉하게 */
export const TEXT_MAX = 30000;
export const LIMIT_MAX = 100000;
export const PRESETS = [300, 500, 700, 1000, 1500, 2000];

export type Draft = {
  id: string;
  title: string;
  text: string;
  /** 글자 수 제한. null이면 제한 없음 */
  limit: number | null;
  basis: Basis;
  updated: number;
};

export type Data = {
  v: 1;
  drafts: Draft[];
  /** 마지막으로 연 문항 */
  cur: string | null;
  nl: NewlineRule;
};

export const emptyData = (): Data => ({ v: 1, drafts: [], cur: null, nl: 1 });

let seq = 0;
export const newId = (now: number = Date.now()): string => `d${now.toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** 문항 이름 다듬기: 줄바꿈·연속 공백 정리, 40자 */
export function cleanTitle(s: string): string {
  return Array.from(s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trimStart()).slice(0, TITLE_MAX).join('');
}

/** 새 문항 이름: 문항이 n개면 '문항 n+1'. 이미 있는 이름이면 다음 번호 */
export function nextTitle(drafts: Draft[]): string {
  const used = new Set(drafts.map((d) => d.title));
  for (let i = drafts.length + 1; ; i++) if (!used.has(`문항 ${i}`)) return `문항 ${i}`;
}

export function newDraft(drafts: Draft[], now: number, base?: Partial<Pick<Draft, 'limit' | 'basis'>>): Draft {
  return { id: newId(now), title: nextTitle(drafts), text: '', limit: base?.limit ?? 500, basis: base?.basis ?? 'with', updated: now };
}

/** 제한 칸 값 읽기: 숫자만(쉼표·'자' 허용), 1~100,000. 못 읽으면 null */
export function parseLimit(s: string): number | null {
  const t = s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,\s]|자$|바이트$/g, '');
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= LIMIT_MAX ? n : null;
}

/** 최근에 고친 순서 */
export const sortedDrafts = (drafts: Draft[]): Draft[] => [...drafts].sort((a, b) => b.updated - a.updated);

function cleanDraft(o: unknown, now: number): Draft | null {
  if (!o || typeof o !== 'object') return null;
  const x = o as Record<string, unknown>;
  if (typeof x.id !== 'string' || !x.id || x.id.length > 40) return null;
  const text = typeof x.text === 'string' ? x.text.slice(0, TEXT_MAX) : '';
  const title = typeof x.title === 'string' ? cleanTitle(x.title).trim() : '';
  const limit = typeof x.limit === 'number' && Number.isInteger(x.limit) && x.limit >= 1 && x.limit <= LIMIT_MAX ? x.limit : null;
  const basis = BASES.includes(x.basis as Basis) ? (x.basis as Basis) : 'with';
  const updated = typeof x.updated === 'number' && Number.isFinite(x.updated) && x.updated > 0 ? Math.min(x.updated, now + 60_000) : now;
  return { id: x.id, title: title || '이름 없는 문항', text, limit, basis, updated };
}

export type Restored = { data: Data; broken: boolean };

/** 저장된 값 복원. 깨졌으면 broken=true(원본은 BACKUP_KEY로 따로 남긴다) */
export function restore(raw: string | null, now: number = Date.now()): Restored {
  const d = emptyData();
  if (!raw) return { data: d, broken: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.drafts)) return { data: d, broken: true };
    const seen = new Set<string>();
    for (const x of o.drafts) {
      const c = cleanDraft(x, now);
      if (!c || seen.has(c.id)) continue;
      seen.add(c.id);
      d.drafts.push(c);
      if (d.drafts.length >= MAX_DRAFTS) break;
    }
    d.cur = typeof o.cur === 'string' && seen.has(o.cur) ? o.cur : null;
    d.nl = o.nl === 2 ? 2 : 1;
    return { data: d, broken: false };
  } catch {
    return { data: d, broken: true };
  }
}

export const serialize = (data: Data): string => JSON.stringify(data);
