// 게임 한 판의 상태와 1프레임 진행(step). 그림·소리와 떨어져 있어서 테스트로 돌릴 수 있다.
// 좌표: 가로 360 × 세로 600 (화면 크기와 상관없이 같은 세계, 그릴 때만 늘리고 줄인다).
// 흐름: 검댕이가 위·옆에서 나와 아래 장독대로 걸어간다 → 도깨비불·힘들이 털어 낸다 → 반딧불이 모인다
//       → 단지가 차면 힘 3개 중 1개 고르기(그동안 멈춤) → 웨이브를 다 털면 잠깐 쉬고 다음 웨이브 → 장독 체력 0이면 끝.
import { nextRand } from './rng';
import {
  FLIES,
  GUST,
  LAMP,
  LID,
  MOON,
  NEEDLE,
  ORB,
  ROPE,
  emptyLevels,
  isSkill,
  makeOffer,
  pickSkill,
  type Levels,
  type OfferId,
  type SkillId,
} from './skills';
import { enemyStats, fireflyNeed, isBossWave, kindAt, spawnGap, waveCount, type EnemyKind } from './waves';

export const W = 360;
export const H = 600;
export const JAR = { x: 180, y: 512, r: 44 } as const;
export const BASE_HP = 100;
export const PLAYER_HOME = { x: 180, y: 410 } as const;
/** 웨이브 사이 쉬는 시간(초) */
export const REST_TIME = 2.2;
/** 웨이브를 넘길 때 장독이 낫는 양 */
export const WAVE_HEAL = 6;

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  r: number;
  dps: number;
  ff: number;
  stuck: boolean;
  /** 맞았을 때 하얗게 반짝이는 남은 시간 */
  flash: number;
  /** 반딧불 친구에게 다시 맞기까지 남은 시간 */
  flyCd: number;
  /** 그림용 흔들림 위상 */
  wob: number;
}

export interface Shot {
  kind: 'orb' | 'lamp' | 'needle';
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  r: number;
  pierce: number;
  life: number;
  hits: number[];
}

export interface Fx {
  kind: 'puff' | 'ring' | 'beam' | 'mote' | 'jarhit';
  x: number;
  y: number;
  t: number;
  /** 크기(퍼프·링 반지름) */
  size: number;
  /** 끝나는 시간 */
  dur: number;
}

export type GameEvent = 'shoot' | 'clean' | 'jarHit' | 'offer' | 'waveClear' | 'waveStart' | 'boss' | 'gust' | 'moon' | 'over';

export type Phase = 'fight' | 'rest' | 'over';

export interface Run {
  rng: { seed: number };
  /** 진행 시간(초, 멈춘 시간 제외) */
  t: number;
  wave: number;
  phase: Phase;
  spawned: number;
  toSpawn: number;
  spawnCd: number;
  bossLeft: number;
  restT: number;
  /** 따라 하기: true면 웨이브 검댕이가 안 나온다 */
  hold: boolean;
  hp: number;
  maxHp: number;
  px: number;
  py: number;
  tx: number;
  ty: number;
  enemies: Enemy[];
  shots: Shot[];
  fx: Fx[];
  levels: Levels;
  /** '불씨 키우기'로 오른 공격력(0.1 = +10%) */
  power: number;
  ff: number;
  need: number;
  /** 지금까지 단지를 채운 횟수 */
  filled: number;
  pending: number;
  offer: OfferId[] | null;
  picks: OfferId[];
  kills: number;
  cd: { orb: number; lamp: number; needle: number; gust: number; moon: number };
  angle: number;
  nextId: number;
  events: GameEvent[];
  jarHitAcc: number;
  lastEvolved: SkillId | null;
}

export interface RunOptions {
  seed?: number;
  /** 오늘의 밤 축복: 처음부터 1단계로 가진 힘 */
  blessing?: SkillId | null;
  /** 따라 하기 판(웨이브 멈춤) */
  hold?: boolean;
}

export function createRun(opts: RunOptions = {}): Run {
  const levels = emptyLevels();
  if (opts.blessing && levels[opts.blessing] === 0) levels[opts.blessing] = 1;
  const run: Run = {
    rng: { seed: opts.seed ?? (Date.now() | 0) },
    t: 0,
    wave: 0,
    phase: 'fight',
    spawned: 0,
    toSpawn: 0,
    spawnCd: 0.6,
    bossLeft: 0,
    restT: 0,
    hold: !!opts.hold,
    hp: BASE_HP,
    maxHp: BASE_HP,
    px: PLAYER_HOME.x,
    py: PLAYER_HOME.y,
    tx: PLAYER_HOME.x,
    ty: PLAYER_HOME.y,
    enemies: [],
    shots: [],
    fx: [],
    levels,
    power: 0,
    ff: 0,
    need: fireflyNeed(0),
    filled: 0,
    pending: 0,
    offer: null,
    picks: [],
    kills: 0,
    cd: { orb: 0.3, lamp: 0.5, needle: 1, gust: 1, moon: 1.5 },
    angle: 0,
    nextId: 1,
    events: [],
    jarHitAcc: 0,
    lastEvolved: null,
  };
  applyLid(run, 0);
  if (run.hold) run.wave = 1;
  else startWave(run, 1);
  return run;
}

export function startWave(run: Run, wave: number): void {
  run.wave = wave;
  run.phase = 'fight';
  run.spawned = 0;
  run.toSpawn = waveCount(wave);
  run.spawnCd = 0.8;
  run.bossLeft = isBossWave(wave) ? 1 : 0;
  run.events.push('waveStart');
}

/** 따라 하기가 끝나면 진짜 웨이브 1을 시작한다 */
export function releaseHold(run: Run): void {
  if (!run.hold) return;
  run.hold = false;
  startWave(run, 1);
}

const rand = (run: Run) => nextRand(run.rng);

export function spawnEnemy(run: Run, kind: EnemyKind, x?: number, y?: number): Enemy {
  const s = enemyStats(kind, Math.max(1, run.wave));
  let sx = x;
  let sy = y;
  if (sx === undefined || sy === undefined) {
    const side = rand(run);
    if (side < 0.64 || kind === 'boss') {
      sx = 24 + rand(run) * (W - 48);
      sy = -s.r - 6;
    } else {
      sx = side < 0.82 ? -s.r - 6 : W + s.r + 6;
      sy = 40 + rand(run) * 240;
    }
  }
  const e: Enemy = { id: run.nextId++, kind, x: sx, y: sy, hp: s.hp, maxHp: s.hp, speed: s.speed, r: s.r, dps: s.dps, ff: s.ff, stuck: false, flash: 0, flyCd: 0, wob: rand(run) * 6.28 };
  run.enemies.push(e);
  if (kind === 'boss') run.events.push('boss');
  return e;
}

/** 실제로 들어가는 피해(불씨 키우기 반영) */
export function damageOf(run: Run, base: number): number {
  return base * (1 + run.power);
}

/** 검댕이 하나에 피해를 준다. 털렸으면 true */
export function hitEnemy(run: Run, e: Enemy, base: number): boolean {
  if (e.hp <= 0) return false;
  e.hp -= damageOf(run, base);
  e.flash = 0.09;
  return e.hp <= 0;
}

function addFx(run: Run, kind: Fx['kind'], x: number, y: number, size: number, dur: number) {
  if (run.fx.length > 160) run.fx.shift();
  run.fx.push({ kind, x, y, t: 0, size, dur });
}

function nearest(run: Run, x: number, y: number, range: number): Enemy | null {
  let best: Enemy | null = null;
  let bd = range * range;
  for (const e of run.enemies) {
    if (e.hp <= 0 || e.y < -e.r) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function fire(run: Run, kind: Shot['kind'], x: number, y: number, ang: number, speed: number, dmg: number, pierce: number, life: number, r: number) {
  run.shots.push({ kind, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg, r, pierce, life, hits: [] });
}

export function lampPositions(count: number): { x: number; y: number }[] {
  const all = [
    { x: JAR.x - 104, y: JAR.y - 26 },
    { x: JAR.x + 104, y: JAR.y - 26 },
    { x: JAR.x, y: JAR.y - 84 },
  ];
  return all.slice(0, count);
}

export function flyPositions(run: Run): { x: number; y: number }[] {
  const lv = run.levels.flies;
  if (!lv) return [];
  const f = FLIES[lv]!;
  return Array.from({ length: f.count }, (_, i) => {
    const a = run.angle + (i * Math.PI * 2) / f.count;
    return { x: run.px + Math.cos(a) * f.radius, y: run.py + Math.sin(a) * f.radius };
  });
}

function applyLid(run: Run, prevLevel: number) {
  const add = LID[run.levels.lid].hp - LID[prevLevel].hp;
  run.maxHp = BASE_HP + LID[run.levels.lid].hp;
  if (add > 0) run.hp = Math.min(run.maxHp, run.hp + add);
}

/** 플레이어가 고른 힘을 적용한다 */
export function applyPick(run: Run, id: OfferId): void {
  if (!run.offer || !run.offer.includes(id)) return;
  run.picks.push(id);
  run.lastEvolved = null;
  if (isSkill(id)) {
    const prev = run.levels[id];
    const r = pickSkill(run.levels, id);
    run.levels = r.levels;
    if (r.evolved) run.lastEvolved = id;
    if (id === 'lid') applyLid(run, prev);
    // 새로 얻은 힘은 바로 한 번 쓰게
    if (id === 'gust') run.cd.gust = Math.min(run.cd.gust, 0.4);
    if (id === 'needle') run.cd.needle = Math.min(run.cd.needle, 0.4);
    if (id === 'moon') run.cd.moon = Math.min(run.cd.moon, 0.6);
  } else if (id === 'heal') {
    run.hp = Math.min(run.maxHp, run.hp + 40);
  } else {
    run.power = Math.round((run.power + 0.1) * 100) / 100;
  }
  run.pending -= 1;
  run.offer = null;
  if (run.pending > 0) {
    run.offer = makeOffer(run.levels, run.rng);
    run.events.push('offer');
  }
}

/** 플레이어(도깨비불)가 갈 곳. 세계 밖으로 못 나간다 */
export function setTarget(run: Run, x: number, y: number): void {
  run.tx = Math.max(16, Math.min(W - 16, x));
  run.ty = Math.max(30, Math.min(H - 20, y));
}

export const PLAYER_SPEED = 620;

/** dt초만큼 진행. 힘 고르는 중이거나 끝났으면 아무것도 안 한다 */
export function step(run: Run, dt: number): void {
  if (run.phase === 'over' || run.offer) return;
  run.t += dt;

  // 도깨비불 움직임
  {
    const dx = run.tx - run.px;
    const dy = run.ty - run.py;
    const d = Math.hypot(dx, dy);
    const mv = PLAYER_SPEED * dt;
    if (d <= mv) {
      run.px = run.tx;
      run.py = run.ty;
    } else {
      run.px += (dx / d) * mv;
      run.py += (dy / d) * mv;
    }
  }

  // 검댕이 나오기
  if (run.phase === 'fight' && !run.hold) {
    run.spawnCd -= dt;
    if (run.spawnCd <= 0 && run.spawned < run.toSpawn) {
      spawnEnemy(run, kindAt(run.wave, run.spawned));
      run.spawned += 1;
      run.spawnCd += spawnGapOf(run.wave);
      if (run.bossLeft > 0 && run.spawned >= 3) {
        spawnEnemy(run, 'boss');
        run.bossLeft = 0;
      }
    }
  }

  const lv = run.levels;
  const rope = lv.rope ? ROPE[lv.rope] : null;
  const lid = LID[lv.lid];

  // 검댕이 움직임·장독 얼룩
  let jarDmg = 0;
  for (const e of run.enemies) {
    e.flash = Math.max(0, e.flash - dt);
    e.flyCd = Math.max(0, e.flyCd - dt);
    e.wob += dt * (e.kind === 'bean' ? 9 : 5);
    const dx = JAR.x - e.x;
    const dy = JAR.y - e.y;
    const d = Math.hypot(dx, dy);
    const inRope = rope && d < rope.radius + e.r;
    if (inRope) hitEnemy(run, e, rope.dps * dt);
    if (!e.stuck) {
      const sp = e.speed * (inRope ? 1 - rope.slow : 1);
      const reach = JAR.r + e.r * 0.6;
      if (d - sp * dt <= reach) {
        e.stuck = true;
        e.x = JAR.x - (dx / d) * reach;
        e.y = JAR.y - (dy / d) * reach;
      } else {
        e.x += (dx / d) * sp * dt;
        e.y += (dy / d) * sp * dt;
      }
    } else {
      jarDmg += e.dps * dt;
    }
  }
  if (jarDmg > 0) {
    const real = jarDmg * (1 - lid.guard);
    run.hp -= real;
    run.jarHitAcc += real;
    if (run.jarHitAcc >= 4) {
      run.jarHitAcc = 0;
      run.events.push('jarHit');
      addFx(run, 'jarhit', JAR.x, JAR.y - 10, 30, 0.3);
    }
  }
  if (lid.regen > 0 && run.hp > 0) run.hp = Math.min(run.maxHp, run.hp + lid.regen * dt);

  // 도깨비불 구슬
  {
    const o = ORB[lv.orb || 1]!;
    run.cd.orb -= dt;
    if (run.cd.orb <= 0) {
      const tgt = nearest(run, run.px, run.py, o.range);
      if (tgt) {
        const a = Math.atan2(tgt.y - run.py, tgt.x - run.px);
        const spread = o.shots === 3 ? [-0.2, 0, 0.2] : [0];
        for (const s of spread) fire(run, 'orb', run.px, run.py, a + s, 440, o.dmg, o.pierce, 0.9, 6);
        run.events.push('shoot');
        run.cd.orb = o.every;
      } else run.cd.orb = 0;
    }
  }

  // 청사초롱
  if (lv.lamp) {
    const l = LAMP[lv.lamp]!;
    run.cd.lamp -= dt;
    if (run.cd.lamp <= 0) {
      let shot = false;
      for (const p of lampPositions(l.count)) {
        const tgt = nearest(run, p.x, p.y, l.range);
        if (!tgt) continue;
        fire(run, 'lamp', p.x, p.y, Math.atan2(tgt.y - p.y, tgt.x - p.x), 380, l.dmg, 0, 0.9, 5);
        shot = true;
      }
      run.cd.lamp = shot ? l.every : 0;
    }
  }

  // 솔잎 바늘
  if (lv.needle) {
    const n = NEEDLE[lv.needle]!;
    run.cd.needle -= dt;
    if (run.cd.needle <= 0) {
      if (run.enemies.length > 0) {
        for (let i = 0; i < n.count; i++) fire(run, 'needle', run.px, run.py, run.angle * 0.3 + (i * Math.PI * 2) / n.count, 330, n.dmg, n.pierce, 0.8, 5);
        run.cd.needle = n.every;
      } else run.cd.needle = 0;
    }
  }

  // 뚝딱 바람
  if (lv.gust) {
    const g = GUST[lv.gust]!;
    run.cd.gust -= dt;
    if (run.cd.gust <= 0) {
      const any = run.enemies.some((e) => (e.x - run.px) ** 2 + (e.y - run.py) ** 2 < (g.radius + e.r) ** 2);
      if (any) {
        for (const e of run.enemies) {
          const dx = e.x - run.px;
          const dy = e.y - run.py;
          const d = Math.hypot(dx, dy);
          if (d >= g.radius + e.r) continue;
          hitEnemy(run, e, g.dmg);
          if ('push' in g && e.kind !== 'boss') {
            const k = g.push / Math.max(1, d);
            e.x += dx * k;
            e.y += dy * k;
            e.stuck = false;
          }
        }
        addFx(run, 'ring', run.px, run.py, g.radius, 0.35);
        run.events.push('gust');
        run.cd.gust = g.every;
      } else run.cd.gust = 0;
    }
  }

  // 보름달빛
  if (lv.moon) {
    const m = MOON[lv.moon]!;
    run.cd.moon -= dt;
    if (run.cd.moon <= 0) {
      const alive = run.enemies.filter((e) => e.hp > 0 && e.y > 0);
      if (alive.length) {
        alive.sort((a, b) => b.hp - a.hp || a.id - b.id);
        for (const e of alive.slice(0, m.beams)) {
          hitEnemy(run, e, m.dmg);
          addFx(run, 'beam', e.x, e.y, e.r + 10, 0.45);
        }
        run.events.push('moon');
        run.cd.moon = m.every;
      } else run.cd.moon = 0;
    }
  }

  // 반딧불 친구
  run.angle += dt * 3.4;
  if (lv.flies) {
    const f = FLIES[lv.flies]!;
    const pos = flyPositions(run);
    for (const e of run.enemies) {
      if (e.flyCd > 0 || e.hp <= 0) continue;
      for (const p of pos) {
        if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r + 8) ** 2) {
          hitEnemy(run, e, f.dmg);
          e.flyCd = 0.4;
          break;
        }
      }
    }
  }

  // 날아가는 것들
  for (const s of run.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0) continue;
    for (const e of run.enemies) {
      if (e.hp <= 0 || s.hits.includes(e.id)) continue;
      if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + s.r) ** 2) {
        hitEnemy(run, e, s.dmg);
        s.hits.push(e.id);
        if (s.pierce > 0) s.pierce -= 1;
        else {
          s.life = 0;
          break;
        }
      }
    }
  }
  run.shots = run.shots.filter((s) => s.life > 0 && s.x > -20 && s.x < W + 20 && s.y > -40 && s.y < H + 20);

  // 털린 검댕이 → 반딧불
  if (run.enemies.some((e) => e.hp <= 0)) {
    const left: Enemy[] = [];
    for (const e of run.enemies) {
      if (e.hp > 0) {
        left.push(e);
        continue;
      }
      run.kills += 1;
      run.ff += e.ff;
      addFx(run, 'puff', e.x, e.y, e.r * 1.6, 0.45);
      addFx(run, 'mote', e.x, e.y, e.ff, 0.6);
      run.events.push('clean');
    }
    run.enemies = left;
    while (run.ff >= run.need) {
      run.ff -= run.need;
      run.filled += 1;
      run.need = fireflyNeed(run.filled);
      run.pending += 1;
    }
  }

  for (const f of run.fx) f.t += dt;
  run.fx = run.fx.filter((f) => f.t < f.dur);

  // 끝?
  if (run.hp <= 0) {
    run.hp = 0;
    run.phase = 'over';
    run.offer = null;
    run.events.push('over');
    return;
  }

  // 힘 고르기
  if (run.pending > 0 && !run.offer) {
    run.offer = makeOffer(run.levels, run.rng);
    run.events.push('offer');
  }

  // 웨이브 넘기기
  if (run.phase === 'fight' && !run.hold && run.spawned >= run.toSpawn && run.bossLeft === 0 && run.enemies.length === 0) {
    run.phase = 'rest';
    run.restT = REST_TIME;
    run.hp = Math.min(run.maxHp, run.hp + WAVE_HEAL);
    run.events.push('waveClear');
  } else if (run.phase === 'rest') {
    run.restT -= dt;
    if (run.restT <= 0) startWave(run, run.wave + 1);
  }
}

function spawnGapOf(wave: number): number {
  // 대장 웨이브는 조금 느슨하게
  return isBossWave(wave) ? spawnGap(wave) * 1.15 : spawnGap(wave);
}

/** 지금까지 넘긴 웨이브 수(기록용): 끝난 웨이브는 빼고 센다 */
export function wavesCleared(run: Run): number {
  if (run.phase === 'rest') return run.wave;
  return Math.max(0, run.wave - 1);
}

/** 따라 하기용: 천천히 오는 검댕이 n마리. 안내 카드에 가리지 않게 마당 가운데 높이의 양옆에서 들어온다 */
export function spawnTutorialEnemies(run: Run, n = 3): void {
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0;
    const e = spawnEnemy(run, 'soot', left ? -14 - i * 20 : W + 14 + i * 20, 250 + i * 40);
    e.speed = 26;
    e.dps = 1;
  }
}
