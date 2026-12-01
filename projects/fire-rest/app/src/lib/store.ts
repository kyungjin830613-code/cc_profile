// 기기 안에만 저장하는 값. 걱정 글은 어떤 경우에도 여기에 들어오지 않는다(개수만, 그것도 원할 때만).
// 기록은 남기되 내용은 남기지 않는다: 날짜별 장작 수·태운 걱정 수·불멍 분, 고른 배경, 소리 취향.
import { addDays, isDay, mondayOf } from './dates';
import { isThemeId, isUnlocked, type ThemeId } from './themes';

export type DayLog = { logs: number; worries: number; minutes: number };
export type SoundPrefs = { wind: boolean; crickets: boolean; volume: number };

export type Data = {
  v: 1;
  onboarded: boolean;
  /** 불 피운 날별 기록(장작·걱정·타이머 중 하나라도 한 날) */
  days: Record<string, DayLog>;
  theme: ThemeId;
  /** 태운 걱정 '개수'를 셀지. 글 자체는 세지 않아도·세어도 저장하지 않는다 */
  countWorries: boolean;
  /** 소리 취향. 소리 자체는 앱을 열 때마다 꺼진 채로 시작한다(기본 꺼짐) */
  sound: SoundPrefs;
};

export const DEFAULT_SOUND: SoundPrefs = { wind: false, crickets: false, volume: 0.6 };
export const emptyData = (): Data => ({ v: 1, onboarded: false, days: {}, theme: 'night', countWorries: true, sound: { ...DEFAULT_SOUND } });
const emptyDay = (): DayLog => ({ logs: 0, worries: 0, minutes: 0 });
const MAX_PER_DAY = 9999;
const MAX_DAYS = 3660;

function bump(data: Data, day: string, f: (d: DayLog) => DayLog): Data {
  const cur = data.days[day] ?? emptyDay();
  return { ...data, days: { ...data.days, [day]: f(cur) } };
}

export const addLog = (data: Data, day: string): Data => bump(data, day, (d) => ({ ...d, logs: Math.min(MAX_PER_DAY, d.logs + 1) }));

/**
 * 걱정 하나를 태웠다. 글은 받지 않는다(받을 자리조차 없다).
 * 개수 세기를 꺼 두었으면 그날 불을 피웠다는 표시만 남긴다.
 */
export const addBurn = (data: Data, day: string): Data =>
  bump(data, day, (d) => ({ ...d, worries: data.countWorries ? Math.min(MAX_PER_DAY, d.worries + 1) : d.worries }));

export const addMinutes = (data: Data, day: string, minutes: number): Data => bump(data, day, (d) => ({ ...d, minutes: Math.min(MAX_PER_DAY, d.minutes + minutes) }));

export const dayLog = (data: Data, day: string): DayLog => data.days[day] ?? emptyDay();
export const isLit = (data: Data, day: string) => !!data.days[day];
export const litDayCount = (data: Data) => Object.keys(data.days).length;

export function totals(data: Data) {
  let logs = 0;
  let worries = 0;
  let minutes = 0;
  for (const d of Object.values(data.days)) {
    logs += d.logs;
    worries += d.worries;
    minutes += d.minutes;
  }
  return { logs, worries, minutes, days: litDayCount(data) };
}

/** 연속 일수: 오늘(아직 안 피웠으면 어제)부터 거꾸로, 불 피운 날이 끊기지 않은 날 수 */
export function streak(data: Data, today: string): number {
  let cur = isLit(data, today) ? today : addDays(today, -1);
  let n = 0;
  while (isLit(data, cur) && n < MAX_DAYS) {
    n++;
    cur = addDays(cur, -1);
  }
  return n;
}

export type Stamp = { day: string; lit: boolean; isToday: boolean; future: boolean };
/** 이번 주(월요일 시작) 도장 7칸 */
export function weekStamps(data: Data, today: string): Stamp[] {
  const mon = mondayOf(today);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(mon, i);
    return { day, lit: isLit(data, day), isToday: day === today, future: day > today };
  });
}

/** 고른 배경이 아직 안 열렸으면 기본 배경 */
export function activeTheme(data: Data): ThemeId {
  return isUnlocked(data.theme, litDayCount(data)) ? data.theme : 'night';
}

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(MAX_PER_DAY, Math.floor(x)) : 0);

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다(모르는 칸에 글이 섞여 있어도 가져오지 않는다) */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return d;
    d.onboarded = o.onboarded === true;
    if (o.days && typeof o.days === 'object' && !Array.isArray(o.days)) {
      const keys = Object.keys(o.days).filter(isDay).sort().slice(-MAX_DAYS);
      for (const k of keys) {
        const v = o.days[k];
        if (!v || typeof v !== 'object') continue;
        d.days[k] = { logs: num(v.logs), worries: num(v.worries), minutes: num(v.minutes) };
      }
    }
    if (isThemeId(o.theme)) d.theme = o.theme;
    if (typeof o.countWorries === 'boolean') d.countWorries = o.countWorries;
    if (o.sound && typeof o.sound === 'object') {
      d.sound = {
        wind: o.sound.wind === true,
        crickets: o.sound.crickets === true,
        volume: typeof o.sound.volume === 'number' && o.sound.volume >= 0 && o.sound.volume <= 1 ? o.sound.volume : DEFAULT_SOUND.volume,
      };
    }
  } catch {
    return emptyData();
  }
  return d;
}

export const serialize = (data: Data) => JSON.stringify(data);
