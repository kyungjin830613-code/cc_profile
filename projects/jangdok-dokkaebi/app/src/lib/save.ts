// 기기 안에 남기는 기록: 최고 웨이브, 오늘의 최고, 연속으로 지킨 날, 소리 설정, 따라 하기 끝냄.
// 서버로 보내지 않는다. 토스 안에서는 Storage, 밖에서는 localStorage(platform.ts).
import { hashSeed } from './rng';
import { SKILLS, type SkillId } from './skills';

export const SAVE_KEY = 'jangdok.v1';

export interface Save {
  version: 1;
  bestWave: number;
  bestKills: number;
  runs: number;
  /** 오늘(서울 날짜) 최고 웨이브 */
  daily: { day: string; best: number };
  /** 연속으로 들어온 날 */
  streak: number;
  lastDay: string;
  sound: boolean;
  tutorialDone: boolean;
}

export function emptySave(): Save {
  return { version: 1, bestWave: 0, bestKills: 0, runs: 0, daily: { day: '', best: 0 }, streak: 0, lastDay: '', sound: true, tutorialDone: false };
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** 망가지거나 예전 모양의 저장값도 안전하게 읽는다 */
export function parseSave(raw: string | null): Save {
  const s = emptySave();
  if (!raw) return s;
  try {
    const o = JSON.parse(raw) as Partial<Save>;
    if (!o || typeof o !== 'object') return s;
    s.bestWave = num(o.bestWave);
    s.bestKills = num(o.bestKills);
    s.runs = num(o.runs);
    s.daily = { day: str(o.daily?.day), best: num(o.daily?.best) };
    s.streak = num(o.streak);
    s.lastDay = str(o.lastDay);
    s.sound = o.sound !== false;
    s.tutorialDone = o.tutorialDone === true;
  } catch {
    /* 처음부터 */
  }
  return s;
}

/** 서울 날짜 'YYYY-MM-DD' */
export function seoulDay(now: number): string {
  return new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

/** 앱을 연 날을 센다: 어제 왔으면 +1, 하루 넘게 비면 1부터. 같은 날은 그대로. newDay=true면 오늘 처음 */
export function checkIn(s: Save, now: number): { save: Save; newDay: boolean } {
  const today = seoulDay(now);
  if (s.lastDay === today) return { save: s, newDay: false };
  const gap = s.lastDay ? dayDiff(s.lastDay, today) : 99;
  const streak = gap === 1 ? s.streak + 1 : 1;
  const daily = s.daily.day === today ? s.daily : { day: today, best: 0 };
  return { save: { ...s, streak, lastDay: today, daily }, newDay: true };
}

/** 판이 끝났을 때 기록을 반영한다 */
export function recordRun(s: Save, wave: number, kills: number, now: number): { save: Save; newBest: boolean; newDaily: boolean } {
  const today = seoulDay(now);
  const dailyBest = s.daily.day === today ? s.daily.best : 0;
  const newBest = wave > s.bestWave;
  const newDaily = wave > dailyBest;
  return {
    save: {
      ...s,
      bestWave: Math.max(s.bestWave, wave),
      bestKills: Math.max(s.bestKills, kills),
      runs: s.runs + 1,
      daily: { day: today, best: Math.max(dailyBest, wave) },
    },
    newBest,
    newDaily,
  };
}

/** 오늘의 밤: 날짜마다 정해진 축복(처음부터 1단계로 들고 시작하는 힘). 구슬은 빼고 7가지가 돌아간다 */
export function blessingFor(day: string): SkillId {
  const pool = SKILLS.map((s) => s.id).filter((id) => id !== 'orb');
  const i = Math.abs(hashSeed('jangdok:' + day)) % pool.length;
  return pool[i];
}
