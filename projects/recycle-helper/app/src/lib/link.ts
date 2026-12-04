// 가족에게 보내는 "우리 집 배출표" 링크. 요일 설정만 담는다(주소·이름·기록 같은 개인정보 없음).
// 형식: 1.<시작시>.<끝시>.<묶음 8개 × 2글자> — 묶음 값 = 요일 비트(0~127) + 격주 128 + 짝/홀 256, 36진수 2자리
import { GROUP_IDS, cleanSettings, hasAnyDay, type Settings } from './schedule';

export const PARAM = 's';

export function encodeSettings(s: Settings): string {
  const groups = GROUP_IDS.map((g) => {
    const r = s.rules[g];
    let v = r.days.reduce((a, d) => a | (1 << d), 0);
    if (r.biweekly) v += 128 + (r.parity ? 256 : 0);
    return v.toString(36).padStart(2, '0');
  }).join('');
  return `1.${s.start}.${s.end}.${groups}`;
}

/** 깨진 값이면 null */
export function decodeSettings(code: string): Settings | null {
  const m = /^1\.(\d{1,2})\.(\d{1,2})\.([0-9a-z]{16})$/.exec(code.trim());
  if (!m) return null;
  const rules: Record<string, { days: number[]; biweekly: boolean; parity: number }> = {};
  for (let i = 0; i < GROUP_IDS.length; i++) {
    const v = parseInt(m[3].slice(i * 2, i * 2 + 2), 36);
    if (!(v >= 0 && v < 512)) return null;
    const bi = v >= 128;
    if (v >= 256 && v < 384) return null; // 짝/홀 값(256)은 격주(128)와 함께만 쓴다
    rules[GROUP_IDS[i]] = { days: [0, 1, 2, 3, 4, 5, 6].filter((d) => v & (1 << d)), biweekly: bi, parity: v >= 256 ? 1 : 0 };
  }
  const s = cleanSettings({ rules, start: Number(m[1]), end: Number(m[2]) });
  if (!s || s.start !== Number(m[1]) || s.end !== Number(m[2])) return null;
  // 요일이 하나도 없는 배출표는 가져올 것이 없다(받은 사람 설정을 빈 값으로 덮지 않게)
  if (!hasAnyDay(s)) return null;
  return s;
}

/** 주소의 ?s=… 에서 배출표를 꺼낸다 */
export function settingsFromSearch(search: string): Settings | null {
  try {
    const v = new URLSearchParams(search).get(PARAM);
    return v ? decodeSettings(v) : null;
  } catch {
    return null;
  }
}
