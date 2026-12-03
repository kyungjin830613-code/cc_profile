// 찰떡 떡집 키우기: 게임 규칙(숫자 계산)만 모은 파일. 화면과 분리해서 테스트한다(game.test.ts).
// 확률형 아이템·도박 요소 없음. 모든 보상은 정해진 규칙으로만 나온다.

export interface Helper {
  id: string;
  name: string;
  desc: string;
  /** 1초에 만드는 떡 */
  perSec: number;
  /** 첫 구매 가격 */
  baseCost: number;
}

export const HELPERS: Helper[] = [
  { id: 'apprentice', name: '견습생 찰떡이', desc: '서툴지만 열심히 떡을 빚어요', perSec: 1, baseCost: 10 },
  { id: 'master', name: '떡메 장인', desc: '쿵덕쿵덕 떡메를 쳐요', perSec: 5, baseCost: 120 },
  { id: 'mill', name: '방앗간 기계', desc: '쌀가루를 쉬지 않고 빻아요', perSec: 30, baseCost: 1_500 },
  { id: 'branch', name: '떡집 2호점', desc: '옆 동네에도 가게를 열어요', perSec: 180, baseCost: 20_000 },
  { id: 'factory', name: '떡 공장', desc: '컨베이어 벨트가 돌아가요', perSec: 1_000, baseCost: 250_000 },
  { id: 'delivery', name: '전국 떡 택배', desc: '전국으로 떡이 배달돼요', perSec: 6_000, baseCost: 3_500_000 },
  { id: 'export', name: '해외 수출', desc: 'K-떡이 세계로 나가요', perSec: 40_000, baseCost: 60_000_000 },
];

export interface Cake {
  name: string;
  /** 누적으로 이만큼 팔면 열린다 */
  unlockAt: number;
  /** 떡 그림 색 [바탕, 무늬] */
  colors: [string, string];
  line: string;
}

export const CAKES: Cake[] = [
  { name: '가래떡', unlockAt: 0, colors: ['#fffaf0', '#e8dcc2'], line: '모든 떡의 시작, 말랑한 가래떡' },
  { name: '인절미', unlockAt: 150, colors: ['#f2d48a', '#d9a94a'], line: '콩고물 솔솔, 고소한 인절미' },
  { name: '꿀떡', unlockAt: 1_000, colors: ['#9be37a', '#ff8fb4'], line: '한입 깨물면 꿀이 톡!' },
  { name: '송편', unlockAt: 8_000, colors: ['#c8f0a8', '#ffffff'], line: '반달 모양 추석의 맛' },
  { name: '백설기', unlockAt: 80_000, colors: ['#ffffff', '#f0f0f0'], line: '눈처럼 하얀 백설기' },
  { name: '무지개떡', unlockAt: 1_000_000, colors: ['#ff9ac1', '#9ad7ff'], line: '알록달록 생일 떡' },
  { name: '찹쌀떡', unlockAt: 15_000_000, colors: ['#ffffff', '#5b2c39'], line: '팥 앙금 가득 찹쌀떡' },
  { name: '약식', unlockAt: 200_000_000, colors: ['#8a4b2a', '#3b1d10'], line: '대추·밤 넣은 귀한 약식' },
  { name: '두텁떡', unlockAt: 2_000_000_000, colors: ['#c98b5a', '#7a4a2a'], line: '임금님이 드시던 두텁떡' },
  { name: '황금 떡', unlockAt: 30_000_000_000, colors: ['#ffd84d', '#ffb800'], line: '전설의 떡집에만 있는 황금 떡' },
];

/** 가게 꾸미기: 하나씩 차례로 산다(앞 단계를 사야 다음이 열림). 살 때마다 모든 판매 +15%, 가게 그림이 바뀐다. */
export interface Decor {
  id: string;
  name: string;
  desc: string;
  cost: number;
}

export const DECORS: Decor[] = [
  { id: 'sign', name: '나무 간판', desc: '가게 이름을 걸어요', cost: 60 },
  { id: 'awning', name: '줄무늬 차양', desc: '햇볕을 가려 손님이 오래 머물러요', cost: 350 },
  { id: 'pots', name: '꽃 화분', desc: '가게 앞이 화사해져요', cost: 1_500 },
  { id: 'lantern', name: '청사초롱', desc: '저녁에도 가게가 환해요', cost: 12_000 },
  { id: 'showcase', name: '유리 진열장', desc: '떡이 반짝반짝 보여요', cost: 90_000 },
  { id: 'cauldron', name: '큰 가마솥', desc: '한 번에 떡을 잔뜩 쪄요', cost: 800_000 },
  { id: 'plaque', name: '금빛 현판', desc: '이름난 떡집의 상징', cost: 10_000_000 },
];

/** 떡 하나 열 때마다 판매 단가 +10% */
export const CAKE_BONUS = 0.1;
/** 꾸미기 한 단계마다 판매 +15% */
export const DECOR_BONUS = 0.15;
/** 가게를 비운 동안은 이 비율로, 최대 이 시간까지만 쌓인다 */
export const OFFLINE_RATE = 0.5;
export const OFFLINE_MAX_SEC = 8 * 60 * 60;
export const HELPER_GROWTH = 1.15;
export const TAP_BASE_COST = 25;
export const TAP_GROWTH = 2.4;

export interface Stats {
  /** 떡을 누른 횟수 */
  taps: number;
  /** 완료한 주문 수 */
  orders: number;
  /** 지금까지 온 손님 수(주문 순서 계산용) */
  customers: number;
  /** 피버 횟수 */
  fevers: number;
  /** 도우미 고용 횟수 */
  hires: number;
  /** 받은 미션 보상 수 */
  missions: number;
}

export type MissionKind = 'taps' | 'orders' | 'fevers' | 'hires' | 'tapLevel' | 'decor' | 'perSec' | 'cakes';

export interface MissionSlot {
  kind: MissionKind;
  target: number;
  /** 횟수형 미션은 받은 시점의 기록을 기준점으로 쓴다 */
  base: number;
  /** 고정 보상(떡). 실제 보상은 생산량에 맞춰 커질 수 있다(missionReward) */
  reward: number;
}

export interface GameState {
  version: 2;
  coins: number;
  /** 지금까지 판 떡 전체(떡 메뉴 해금 기준) */
  total: number;
  tapLevel: number;
  helpers: Record<string, number>;
  /** 산 꾸미기 단계 수(0~DECORS.length) */
  decor: number;
  /** 마지막으로 계산한 시각(ms) */
  lastTick: number;
  /** 출석 연속 일수와 마지막 출석 날짜(YYYY-MM-DD, 기기 현지 날짜) */
  streak: number;
  lastCheckIn: string | null;
  stats: Stats;
  /** 지금 걸려 있는 미션 3개와 다음에 줄 미션 번호 */
  missions: MissionSlot[];
  nextMission: number;
  /** 처음 안내 단계(0부터). TUTORIAL_DONE이면 끝 */
  tutorial: number;
}

export const MISSION_SLOTS = 3;
export const TUTORIAL_DONE = 5;

export function newStats(): Stats {
  return { taps: 0, orders: 0, customers: 0, fevers: 0, hires: 0, missions: 0 };
}

export function newGame(now: number): GameState {
  const s: GameState = {
    version: 2,
    coins: 0,
    total: 0,
    tapLevel: 0,
    helpers: {},
    decor: 0,
    lastTick: now,
    streak: 0,
    lastCheckIn: null,
    stats: newStats(),
    missions: [],
    nextMission: 0,
    tutorial: 0,
  };
  return fillMissions(s);
}

export function unlockedCakes(total: number): number {
  return CAKES.filter((c) => total >= c.unlockAt).length;
}

export function multiplier(s: GameState): number {
  return 1 + CAKE_BONUS * (unlockedCakes(s.total) - 1) + DECOR_BONUS * s.decor;
}

export function basePerSec(s: GameState): number {
  return HELPERS.reduce((sum, h) => sum + h.perSec * (s.helpers[h.id] ?? 0), 0);
}

export function perSec(s: GameState): number {
  return basePerSec(s) * multiplier(s);
}

/** 한 번 누를 때 버는 떡(피버 배수 제외) */
export function tapValue(s: GameState): number {
  return Math.max(1, Math.floor((s.tapLevel + 1) * multiplier(s) + perSec(s) * 0.02 * s.tapLevel));
}

export function helperCost(h: Helper, owned: number): number {
  return Math.ceil(h.baseCost * HELPER_GROWTH ** owned);
}

export function tapCost(level: number): number {
  return Math.ceil(TAP_BASE_COST * TAP_GROWTH ** level);
}

export function earn(s: GameState, amount: number): GameState {
  return { ...s, coins: s.coins + amount, total: s.total + amount };
}

/** 떡을 한 번 누른다. mult는 피버 배수(기본 1) */
export function tap(s: GameState, mult = 1): GameState {
  const after = earn(s, tapValue(s) * mult);
  return { ...after, stats: { ...s.stats, taps: s.stats.taps + 1 } };
}

/** 가게가 열려 있는 동안 흐른 시간만큼 판다. 시계가 뒤로 가면 아무것도 안 한다. */
export function tick(s: GameState, now: number): GameState {
  const sec = (now - s.lastTick) / 1000;
  if (sec <= 0) return { ...s, lastTick: Math.max(s.lastTick, now) };
  return { ...earn(s, perSec(s) * sec), lastTick: now };
}

/** 앱을 다시 열었을 때: 비운 시간 동안 번 떡(절반 속도, 최대 8시간) */
export function offlineEarnings(s: GameState, now: number): { sec: number; amount: number } {
  const sec = Math.min(Math.max(0, (now - s.lastTick) / 1000), OFFLINE_MAX_SEC);
  return { sec, amount: Math.floor(perSec(s) * sec * OFFLINE_RATE) };
}

export function applyOffline(s: GameState, now: number): { state: GameState; sec: number; amount: number } {
  const { sec, amount } = offlineEarnings(s, now);
  return { state: { ...earn(s, amount), lastTick: now }, sec, amount };
}

export function buyHelper(s: GameState, id: string): GameState | null {
  const h = HELPERS.find((x) => x.id === id);
  if (!h) return null;
  const owned = s.helpers[id] ?? 0;
  const cost = helperCost(h, owned);
  if (s.coins < cost) return null;
  return { ...s, coins: s.coins - cost, helpers: { ...s.helpers, [id]: owned + 1 }, stats: { ...s.stats, hires: s.stats.hires + 1 } };
}

export function buyTap(s: GameState): GameState | null {
  const cost = tapCost(s.tapLevel);
  if (s.coins < cost) return null;
  return { ...s, coins: s.coins - cost, tapLevel: s.tapLevel + 1 };
}

export function nextDecor(s: GameState): Decor | null {
  return DECORS[s.decor] ?? null;
}

export function buyDecor(s: GameState): GameState | null {
  const d = nextDecor(s);
  if (!d || s.coins < d.cost) return null;
  return { ...s, coins: s.coins - d.cost, decor: s.decor + 1 };
}

/** 이 도우미가 보이는지: 첫 번째이거나, 바로 앞 도우미를 샀거나, 가격의 절반만큼 팔았을 때 */
export function helperVisible(s: GameState, index: number): boolean {
  return index === 0 || (s.helpers[HELPERS[index - 1].id] ?? 0) > 0 || s.total >= HELPERS[index].baseCost / 2;
}

/** 아직 안 보이는 다음 도우미(미리 보여 줄 '다음 목표'). 다 보이면 null */
export function nextHiddenHelper(s: GameState): { index: number; helper: Helper } | null {
  const i = HELPERS.findIndex((_, k) => !helperVisible(s, k));
  return i < 0 ? null : { index: i, helper: HELPERS[i] };
}

// ---------- 미션 ----------

const MISSION_PLAN: { kind: MissionKind; target: number; reward: number }[] = [
  { kind: 'taps', target: 30, reward: 25 },
  { kind: 'hires', target: 3, reward: 30 },
  { kind: 'orders', target: 1, reward: 30 },
  { kind: 'tapLevel', target: 1, reward: 40 },
  { kind: 'decor', target: 1, reward: 60 },
  { kind: 'fevers', target: 1, reward: 80 },
  { kind: 'perSec', target: 10, reward: 120 },
  { kind: 'orders', target: 3, reward: 150 },
  { kind: 'cakes', target: 3, reward: 200 },
  { kind: 'taps', target: 200, reward: 250 },
  { kind: 'decor', target: 2, reward: 300 },
  { kind: 'hires', target: 10, reward: 400 },
  { kind: 'perSec', target: 60, reward: 600 },
  { kind: 'orders', target: 4, reward: 800 },
];

/** n번째 미션. 준비된 목록이 끝나면 규칙대로 점점 커지는 미션을 만든다. */
export function missionAt(n: number, s: GameState): MissionSlot {
  const plan = MISSION_PLAN[n];
  if (plan) return { ...plan, reward: Math.max(plan.reward, Math.floor(perSec(s) * MISSION_REWARD_SEC)), base: missionCounter(s, plan.kind) };
  const round = n - MISSION_PLAN.length; // 0, 1, 2…
  const cycle = Math.floor(round / 6) + 1;
  const reward = Math.max(1000 * cycle, Math.floor(perSec(s) * MISSION_REWARD_SEC));
  let m: { kind: MissionKind; target: number; reward: number };
  switch (round % 6) {
    case 0:
      m = { kind: 'taps', target: 100 + 50 * cycle, reward };
      break;
    case 1:
      m = { kind: 'orders', target: 2 + cycle, reward };
      break;
    case 2:
      m = { kind: 'decor', target: Math.min(DECORS.length, s.decor + 1), reward };
      break;
    case 3:
      m = { kind: 'fevers', target: 2, reward };
      break;
    case 4:
      m = { kind: 'tapLevel', target: s.tapLevel + 1, reward };
      break;
    default:
      m = { kind: 'cakes', target: Math.min(CAKES.length, unlockedCakes(s.total) + 1), reward };
  }
  // 이미 다 끝난 단계형(꾸미기 끝까지 등)은 피버 2번으로 바꾼다
  if ((m.kind === 'decor' && s.decor >= DECORS.length) || (m.kind === 'cakes' && unlockedCakes(s.total) >= CAKES.length)) m = { kind: 'fevers', target: 2, reward };
  return { ...m, base: missionCounter(s, m.kind) };
}

/** 횟수형 미션의 누적 기록. 단계형(도달형)은 0 */
export function missionCounter(s: GameState, kind: MissionKind): number {
  switch (kind) {
    case 'taps':
      return s.stats.taps;
    case 'orders':
      return s.stats.orders;
    case 'fevers':
      return s.stats.fevers;
    case 'hires':
      return s.stats.hires;
    default:
      return 0;
  }
}

/** 미션 진행도(0~target) */
export function missionProgress(s: GameState, m: MissionSlot): number {
  let v: number;
  switch (m.kind) {
    case 'tapLevel':
      v = s.tapLevel;
      break;
    case 'decor':
      v = s.decor;
      break;
    case 'perSec':
      v = Math.floor(perSec(s));
      break;
    case 'cakes':
      v = unlockedCakes(s.total);
      break;
    default:
      v = missionCounter(s, m.kind) - m.base;
  }
  return Math.max(0, Math.min(m.target, v));
}

export function missionDone(s: GameState, m: MissionSlot): boolean {
  return missionProgress(s, m) >= m.target;
}

/** 보상은 미션을 받을 때 정해진다: 정해 둔 보상과 '그때 생산량 30초어치' 중 큰 쪽 */
export const MISSION_REWARD_SEC = 30;
export function missionReward(_s: GameState, m: MissionSlot): number {
  return m.reward;
}

export function missionLabel(m: MissionSlot): string {
  switch (m.kind) {
    case 'taps':
      return `떡 ${m.target}번 빚기`;
    case 'orders':
      return `손님 주문 ${m.target}번 채우기`;
    case 'fevers':
      return `피버 ${m.target}번 터뜨리기`;
    case 'hires':
      return `도우미 ${m.target}명 고용하기`;
    case 'tapLevel':
      return `황금 절구 Lv.${m.target} 만들기`;
    case 'decor':
      return `가게 꾸미기 ${m.target}단계`;
    case 'perSec':
      return `1초에 ${fmt(m.target)}개 팔기`;
    case 'cakes':
      return `떡 ${m.target}종 모으기`;
  }
}

/** next번부터 보며, 이미 걸린 미션과 똑같은(종류·목표가 같은) 것은 건너뛴다 */
function pickMission(s: GameState, next: number, others: MissionSlot[]): { slot: MissionSlot; next: number } {
  for (let k = 0; k < 6; k++) {
    const m = missionAt(next + k, s);
    if (!others.some((o) => o.kind === m.kind && o.target === m.target)) return { slot: m, next: next + k + 1 };
  }
  return { slot: missionAt(next, s), next: next + 1 };
}

/** 빈 미션 자리를 채운다 */
export function fillMissions(s: GameState): GameState {
  const missions = [...s.missions];
  let next = s.nextMission;
  while (missions.length < MISSION_SLOTS) {
    const r = pickMission(s, next, missions);
    missions.push(r.slot);
    next = r.next;
  }
  return { ...s, missions, nextMission: next };
}

/** 끝난 미션 보상을 받고 그 자리에 새 미션을 넣는다 */
export function claimMission(s: GameState, slot: number): { state: GameState; reward: number } | null {
  const m = s.missions[slot];
  if (!m || !missionDone(s, m)) return null;
  const reward = missionReward(s, m);
  const after = earn(s, reward);
  const others = s.missions.filter((_, i) => i !== slot);
  const r = pickMission(after, s.nextMission, others);
  const missions = [...s.missions];
  missions[slot] = r.slot;
  return { state: { ...after, missions, nextMission: r.next, stats: { ...after.stats, missions: after.stats.missions + 1 } }, reward };
}

export function claimableMissions(s: GameState): number {
  return s.missions.filter((m) => missionDone(s, m)).length;
}

// ---------- 출석 ----------

/** 기기 현지 날짜 'YYYY-MM-DD' */
export function localDay(now: number): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dayBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d - 1, 12).getTime());
}

export function canCheckIn(s: GameState, now: number): boolean {
  return s.lastCheckIn !== localDay(now);
}

/** 출석 보상: 연속 일수(최대 7일치)만큼 커진다. 하루 빠지면 1일부터 다시. */
export function checkInReward(s: GameState, streak: number): number {
  const days = Math.min(streak, 7);
  return Math.max(50 * days, Math.floor(perSec(s) * 60 * days));
}

export function checkIn(s: GameState, now: number): { state: GameState; reward: number; streak: number } | null {
  if (!canCheckIn(s, now)) return null;
  const today = localDay(now);
  const streak = s.lastCheckIn === dayBefore(today) ? s.streak + 1 : 1;
  const reward = checkInReward(s, streak);
  return { state: { ...earn(s, reward), streak, lastCheckIn: today }, reward, streak };
}

// ---------- 저장값 복원 ----------

const MISSION_KINDS: MissionKind[] = ['taps', 'orders', 'fevers', 'hires', 'tapLevel', 'decor', 'perSec', 'cakes'];
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const int = (x: unknown): x is number => num(x) && Number.isInteger(x);

/** 저장값 검사. 이상하면 null(새 게임). 예전 저장값(version 1)은 새 형식으로 옮긴다. */
export function restore(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Omit<Partial<GameState>, 'version'> & { version?: number };
    if (typeof v !== 'object' || v === null) return null;
    if (v.version !== 1 && v.version !== 2) return null;
    if (!num(v.coins) || !num(v.total) || !int(v.tapLevel) || !num(v.lastTick) || !int(v.streak)) return null;
    if (typeof v.helpers !== 'object' || v.helpers === null) return null;
    const helpers: Record<string, number> = {};
    for (const h of HELPERS) {
      const n = v.helpers[h.id];
      if (n !== undefined) {
        if (!int(n)) return null;
        helpers[h.id] = n;
      }
    }
    const lastCheckIn = typeof v.lastCheckIn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.lastCheckIn) ? v.lastCheckIn : null;
    const base = {
      coins: v.coins,
      total: v.total,
      tapLevel: v.tapLevel,
      helpers,
      lastTick: v.lastTick,
      streak: v.streak,
      lastCheckIn,
    };
    if (v.version === 1) {
      // 예전 사장님도 새 안내·미션을 처음부터 볼 수 있게
      const migrated: GameState = { ...base, version: 2, decor: 0, stats: newStats(), missions: [], nextMission: 0, tutorial: 0 };
      return fillMissions(migrated);
    }
    const st = (v.stats ?? {}) as Partial<Stats>;
    const stats = newStats();
    for (const k of Object.keys(stats) as (keyof Stats)[]) {
      const x = st[k];
      if (x !== undefined) {
        if (!int(x)) return null;
        stats[k] = x;
      }
    }
    if (!int(v.decor) || v.decor > DECORS.length || !int(v.nextMission) || !int(v.tutorial) || v.tutorial > TUTORIAL_DONE) return null;
    if (!Array.isArray(v.missions)) return null;
    const missions: MissionSlot[] = [];
    for (const m of v.missions.slice(0, MISSION_SLOTS)) {
      if (!m || !MISSION_KINDS.includes(m.kind) || !int(m.target) || m.target < 1 || !num(m.base) || !num(m.reward)) return null;
      missions.push({ kind: m.kind, target: m.target, base: m.base, reward: m.reward });
    }
    const s: GameState = { ...base, version: 2, decor: v.decor, stats, missions, nextMission: v.nextMission, tutorial: v.tutorial };
    return fillMissions(s);
  } catch {
    return null;
  }
}

// ---------- 숫자 표시 ----------

const UNITS: [number, string][] = [
  [1e16, '경'],
  [1e12, '조'],
  [1e8, '억'],
  [1e4, '만'],
];

/** 1234 → '1,234', 12345 → '1.2만', 300000000 → '3억' */
export function fmt(n: number): string {
  const v = Math.floor(n);
  for (const [size, unit] of UNITS) {
    if (v >= size) {
      const x = v / size;
      const s = x >= 100 ? Math.floor(x).toLocaleString('ko-KR') : (Math.floor(x * 10) / 10).toString();
      return s + unit;
    }
  }
  return v.toLocaleString('ko-KR');
}

/** 초 → '3시간 12분' */
export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  if (m < 1) return '1분 미만';
  const h = Math.floor(m / 60);
  return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`;
}
