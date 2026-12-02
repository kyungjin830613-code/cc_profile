// 기기 안에만 저장하는 값(서버 없음): 내 생년월일, 친구·가족(별명 + 생년월일, 최대 5명), 운세 확인한 날, 마지막 탭.
import { addDays, isDay } from './dates';
import type { Tab } from './fortune';
import { isValidBirth } from './zodiac';

export const FRIEND_MAX = 5;
export const NAME_MAX = 8;

export type Friend = { id: string; name: string; birth: string };

export type Data = {
  v: 1;
  onboarded: boolean;
  birth: string | null;
  friends: Friend[];
  /** 오늘의 운세를 확인한 날(KST) */
  checks: string[];
  tab: Tab;
};

export const emptyData = (): Data => ({ v: 1, onboarded: false, birth: null, friends: [], checks: [], tab: 'tti' });

const MAX_CHECKS = 800;

/** 별명 다듬기: 줄바꿈·연속 공백 정리, 8자 */
export function cleanName(s: string): string {
  return [...s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trimStart()].slice(0, NAME_MAX).join('');
}

export type AddResult = { data: Data; error?: 'full' | 'name' | 'birth' };

export function addFriend(data: Data, name: string, birth: string, today: string, id = `f${Date.now().toString(36)}`): AddResult {
  if (data.friends.length >= FRIEND_MAX) return { data, error: 'full' };
  const n = cleanName(name).trim();
  if (!n) return { data, error: 'name' };
  if (!isValidBirth(birth, today)) return { data, error: 'birth' };
  return { data: { ...data, friends: [...data.friends, { id, name: n, birth }] } };
}

export const removeFriend = (data: Data, id: string): Data => ({ ...data, friends: data.friends.filter((f) => f.id !== id) });

/** 오늘 확인 도장(이미 있으면 그대로) */
export function markChecked(data: Data, day: string): Data {
  if (data.checks.includes(day)) return data;
  return { ...data, checks: [...data.checks, day].sort().slice(-MAX_CHECKS) };
}

/** 연속 확인 일수: 오늘(없으면 어제)부터 거꾸로 이어진 날 수 */
export function streak(data: Data, today: string): number {
  const set = new Set(data.checks);
  let cur = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(cur)) {
    n++;
    cur = addDays(cur, -1);
  }
  return n;
}

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null, today: string): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return d;
    if (isValidBirth(o.birth, today)) d.birth = o.birth;
    d.onboarded = o.onboarded === true && !!d.birth;
    d.tab = o.tab === 'star' ? 'star' : 'tti';
    if (Array.isArray(o.friends)) {
      const seen = new Set<string>();
      for (const f of o.friends) {
        if (d.friends.length >= FRIEND_MAX) break;
        if (!f || typeof f.id !== 'string' || seen.has(f.id) || typeof f.name !== 'string' || !isValidBirth(f.birth, today)) continue;
        const name = cleanName(f.name).trim();
        if (!name) continue;
        seen.add(f.id);
        d.friends.push({ id: f.id, name, birth: f.birth });
      }
    }
    if (Array.isArray(o.checks)) d.checks = [...new Set(o.checks.filter(isDay) as string[])].filter((c) => c <= today).sort().slice(-MAX_CHECKS);
  } catch {
    return emptyData();
  }
  return d;
}

export const serialize = (data: Data) => JSON.stringify(data);
