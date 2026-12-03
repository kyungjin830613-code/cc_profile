// 저장·불러오기. 버전 번호(v)를 붙여 저장하고, 옛 형식은 고쳐서(이주) 읽는다. 깨진 값은 안전한 값으로 바꾼다.
import { CELLS, MAX_TIER, UPGRADES, enemyHp } from './balance';
import { SAVE_VERSION, emptyQuests, newGame, type GameState } from './game';

export const SAVE_KEY = 'byeolbit-wonjeongdae.save';

/**
 * v1 = 첫 시제품 형식(2026-12-03 내부 시험판에서만 사용).
 * { version: 1, gold, rows: number[][] (3줄×5칸), stage, best, atkLv, coinLv, lastSeen }
 */
interface SaveV1 {
  version: 1;
  gold?: unknown;
  rows?: unknown;
  stage?: unknown;
  best?: unknown;
  atkLv?: unknown;
  coinLv?: unknown;
  lastSeen?: unknown;
}

const num = (v: unknown, def: number, min = 0, max = Number.MAX_VALUE): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
const int = (v: unknown, def: number, min = 0, max = Number.MAX_SAFE_INTEGER): number => Math.floor(num(v, def, min, max));
const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function cleanGrid(v: unknown): number[] {
  const g = Array<number>(CELLS).fill(0);
  if (!Array.isArray(v)) return g;
  for (let i = 0; i < CELLS; i++) g[i] = int(v[i], 0, 0, MAX_TIER);
  return g;
}

function migrateV1(o: SaveV1, now: number, day: string): Record<string, unknown> {
  const flat = Array.isArray(o.rows) ? (o.rows as unknown[]).flatMap((r) => (Array.isArray(r) ? r : [])) : [];
  return {
    v: 2,
    coins: o.gold,
    grid: flat,
    stage: o.stage,
    runBest: o.best,
    bestStage: o.best,
    upg: { atk: o.atkLv, coin: o.coinLv, summon: 0 },
    lastSeen: typeof o.lastSeen === 'number' ? o.lastSeen : now,
    introSeen: true,
    quests: emptyQuests(day),
  };
}

/** 저장 문자열 → 상태. 없거나 깨졌으면 새 게임. 앞으로 나올 더 높은 버전도 아는 칸만 읽는다 */
export function parseSave(raw: string | null, now: number, day: string): { state: GameState; migrated: boolean; fresh: boolean } {
  const base = newGame(now, day);
  if (!raw) return { state: base, migrated: false, fresh: true };
  let o: Record<string, unknown>;
  try {
    const p: unknown = JSON.parse(raw);
    if (!p || typeof p !== 'object' || Array.isArray(p)) return { state: base, migrated: false, fresh: true };
    o = p as Record<string, unknown>;
  } catch {
    return { state: base, migrated: false, fresh: true };
  }
  let migrated = false;
  if (o.version === 1) {
    o = migrateV1(o as unknown as SaveV1, now, day);
    migrated = true;
  } else if (typeof o.v !== 'number') {
    return { state: base, migrated: false, fresh: true };
  }
  const upgIn = (o.upg && typeof o.upg === 'object' ? o.upg : {}) as Record<string, unknown>;
  const upg = { ...base.upg };
  for (const u of UPGRADES) upg[u.id] = int(upgIn[u.id], 0, 0, u.max);
  const stage = int(o.stage, 1, 1, 1_000_000);
  const runBest = Math.max(stage, int(o.runBest, stage, 1, 1_000_000));
  const att = (o.attendance && typeof o.attendance === 'object' ? o.attendance : {}) as Record<string, unknown>;
  const q = (o.quests && typeof o.quests === 'object' ? o.quests : {}) as Record<string, unknown>;
  const qDay = isDay(q.day) ? q.day : day;
  const claimedIn = Array.isArray(q.claimed) ? q.claimed : [];
  const tot = (o.totals && typeof o.totals === 'object' ? o.totals : {}) as Record<string, unknown>;
  const set = (o.settings && typeof o.settings === 'object' ? o.settings : {}) as Record<string, unknown>;
  const eh = num(o.enemyHp, enemyHp(stage), 0, enemyHp(stage));
  const state: GameState = {
    v: SAVE_VERSION,
    coins: num(o.coins, base.coins),
    dust: int(o.dust, 0),
    grid: cleanGrid(o.grid),
    stage,
    runBest,
    bestStage: Math.max(runBest, int(o.bestStage, runBest, 1, 1_000_000)),
    killsInStage: int(o.killsInStage, 0, 0, 100),
    enemyHp: eh > 0 ? eh : enemyHp(stage),
    bossLeft: num(o.bossLeft, 0, 0, 60),
    spawnWait: num(o.spawnWait, 0, 0, 5),
    farming: bool(o.farming, false),
    summonCount: int(o.summonCount, 0),
    maxTier: 1,
    upg,
    prestiges: int(o.prestiges, 0),
    totals: { kills: int(tot.kills, 0), summons: int(tot.summons, 0), merges: int(tot.merges, 0) },
    attendance: { lastDay: isDay(att.lastDay) ? att.lastDay : null, streak: int(att.streak, 0, 0, 7) },
    quests: {
      day: qDay,
      summon: int(q.summon, 0),
      merge: int(q.merge, 0),
      kill: int(q.kill, 0),
      claimed: [0, 1, 2].map((i) => claimedIn[i] === true) as [boolean, boolean, boolean],
      bonus: q.bonus === true,
    },
    lastSeen: num(o.lastSeen, now, 0),
    settings: { haptic: bool(set.haptic, true) },
    introSeen: bool(o.introSeen, false),
  };
  state.maxTier = Math.max(int(o.maxTier, 1, 1, MAX_TIER), ...state.grid);
  return { state, migrated, fresh: false };
}

export function serialize(s: GameState): string {
  return JSON.stringify(s);
}
