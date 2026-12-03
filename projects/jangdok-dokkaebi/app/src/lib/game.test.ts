import { describe, expect, it } from 'vitest';
import { BASE_HP, JAR, REST_TIME, WAVE_HEAL, applyPick, createRun, damageOf, hitEnemy, releaseHold, setTarget, spawnEnemy, spawnTutorialEnemies, step, type Run } from './engine';
import { EXTRAS, MAX_LEVEL, SKILLS, emptyLevels, makeOffer, offerText, pickSkill } from './skills';
import { BOSS_EVERY, ENEMY, enemyStats, fireflyNeed, hpMult, isBossWave, kindAt, spawnGap, speedMult, waveCount } from './waves';

const tick = (run: Run, sec: number, dt = 1 / 60) => {
  for (let t = 0; t < sec; t += dt) step(run, dt);
};

describe('웨이브 세기', () => {
  it('수·체력은 웨이브마다 늘고, 간격은 줄다가 바닥에서 멈춘다', () => {
    for (let w = 1; w < 40; w++) {
      expect(waveCount(w + 1)).toBeGreaterThanOrEqual(waveCount(w));
      expect(hpMult(w + 1)).toBeGreaterThan(hpMult(w));
      expect(spawnGap(w + 1)).toBeLessThanOrEqual(spawnGap(w));
      expect(speedMult(w + 1)).toBeGreaterThanOrEqual(speedMult(w));
    }
    expect(hpMult(1)).toBe(1);
    expect(spawnGap(100)).toBeCloseTo(0.28);
    expect(speedMult(100)).toBe(1.5);
  });

  it('대장은 5·10·15… 웨이브에만', () => {
    expect([1, 2, 3, 4, 5, 6, 10, 15].map(isBossWave)).toEqual([false, false, false, false, true, false, true, true]);
    expect(BOSS_EVERY).toBe(5);
  });

  it('종류 구성: 1웨이브는 검댕이만, 2웨이브부터 콩, 3웨이브부터 솥', () => {
    const kinds = (w: number) => new Set(Array.from({ length: waveCount(w) }, (_, i) => kindAt(w, i)));
    expect([...kinds(1)]).toEqual(['soot']);
    expect(kinds(2).has('bean')).toBe(true);
    expect(kinds(2).has('pot')).toBe(false);
    expect(kinds(3).has('pot')).toBe(true);
  });

  it('웨이브 배수가 실제 수치에 들어간다', () => {
    expect(enemyStats('soot', 1).hp).toBe(ENEMY.soot.hp);
    expect(enemyStats('soot', 10).hp).toBe(Math.round(ENEMY.soot.hp * hpMult(10)));
    expect(enemyStats('boss', 10).hp).toBeGreaterThan(enemyStats('boss', 5).hp);
  });

  it('반딧불 단지는 고를수록 조금씩 커진다', () => {
    expect(fireflyNeed(0)).toBe(3);
    for (let n = 0; n < 30; n++) expect(fireflyNeed(n + 1)).toBeGreaterThan(fireflyNeed(n));
  });
});

describe('힘 고르기·진화', () => {
  it('처음엔 도깨비불 구슬만 1단계', () => {
    const lv = emptyLevels();
    expect(lv.orb).toBe(1);
    expect(Object.values(lv).reduce((a, b) => a + b, 0)).toBe(1);
  });

  it('같은 힘을 고르면 단계가 오르고, 3단계에서 진화한다', () => {
    let lv = emptyLevels();
    let r = pickSkill(lv, 'gust');
    expect(r.levels.gust).toBe(1);
    expect(r.evolved).toBe(false);
    r = pickSkill(r.levels, 'gust');
    expect(r.levels.gust).toBe(2);
    r = pickSkill(r.levels, 'gust');
    expect(r.levels.gust).toBe(MAX_LEVEL);
    expect(r.evolved).toBe(true);
    // 더는 안 오른다
    lv = r.levels;
    expect(pickSkill(lv, 'gust').levels.gust).toBe(MAX_LEVEL);
    // 구슬은 1단계에서 시작해 두 번 더 고르면 진화
    expect(pickSkill(pickSkill(emptyLevels(), 'orb').levels, 'orb').evolved).toBe(true);
  });

  it('카드 3장은 서로 다르고, 진화한 힘은 안 나온다', () => {
    const rng = { seed: 7 };
    const lv = emptyLevels();
    lv.moon = MAX_LEVEL;
    for (let i = 0; i < 200; i++) {
      const o = makeOffer(lv, rng);
      expect(o).toHaveLength(3);
      expect(new Set(o).size).toBe(3);
      expect(o).not.toContain('moon');
    }
  });

  it('남은 힘이 모자라면 장독 닦기·불씨 키우기로 채운다', () => {
    const lv = emptyLevels();
    for (const s of SKILLS) lv[s.id] = MAX_LEVEL;
    expect(makeOffer(lv, { seed: 1 }).sort()).toEqual(['heal', 'power']);
    lv.lamp = 1;
    expect(makeOffer(lv, { seed: 1 })).toEqual(['lamp', 'power', 'heal']);
  });

  it('카드 글: 다음 단계 이름·설명, 진화 표시', () => {
    const lv = emptyLevels();
    expect(offerText(lv, 'flies')).toMatchObject({ name: '반딧불 친구', nextLevel: 1, evolve: false });
    lv.flies = 2;
    expect(offerText(lv, 'flies')).toMatchObject({ name: '은하수 반딧불', nextLevel: 3, evolve: true });
    expect(offerText(lv, 'heal').name).toBe(EXTRAS.heal.name);
  });

  it('applyPick: 카드에 없는 것은 무시, 고르면 카드가 닫힌다', () => {
    const run = createRun({ seed: 3 });
    run.pending = 1;
    run.offer = ['gust', 'lamp', 'moon'];
    applyPick(run, 'needle');
    expect(run.levels.needle).toBe(0);
    expect(run.offer).not.toBeNull();
    applyPick(run, 'lamp');
    expect(run.levels.lamp).toBe(1);
    expect(run.offer).toBeNull();
    expect(run.picks).toEqual(['lamp']);
  });

  it('두 번 찼으면 고른 뒤 바로 다음 카드가 나온다', () => {
    const run = createRun({ seed: 3 });
    run.pending = 2;
    run.offer = ['gust', 'lamp', 'moon'];
    applyPick(run, 'gust');
    expect(run.offer).not.toBeNull();
    expect(run.pending).toBe(1);
  });

  it('옹기 뚜껑: 최대 체력이 늘고 그만큼 채워진다', () => {
    const run = createRun({ seed: 3 });
    run.hp = 50;
    run.pending = 1;
    run.offer = ['lid', 'heal', 'power'];
    applyPick(run, 'lid');
    expect(run.maxHp).toBe(BASE_HP + 20);
    expect(run.hp).toBe(70);
  });

  it('장독 닦기는 최대 체력을 넘지 않고, 불씨 키우기는 10%씩 쌓인다', () => {
    const run = createRun({ seed: 3 });
    run.hp = 90;
    run.pending = 2;
    run.offer = ['heal', 'power', 'gust'];
    applyPick(run, 'heal');
    expect(run.hp).toBe(BASE_HP);
    run.offer = ['heal', 'power', 'gust'];
    applyPick(run, 'power');
    expect(run.power).toBe(0.1);
  });

  it('오늘의 밤 축복: 그 힘을 1단계로 들고 시작', () => {
    expect(createRun({ seed: 1, blessing: 'moon' }).levels.moon).toBe(1);
  });
});

describe('피해·털어 내기', () => {
  it('불씨 키우기만큼 피해가 커진다', () => {
    const run = createRun({ seed: 1 });
    expect(damageOf(run, 10)).toBe(10);
    run.power = 0.3;
    expect(damageOf(run, 10)).toBeCloseTo(13);
  });

  it('체력이 0 이하가 되면 털리고, 반딧불이 모인다', () => {
    const run = createRun({ seed: 1, hold: true });
    const e = spawnEnemy(run, 'soot', 180, 200);
    expect(hitEnemy(run, e, ENEMY.soot.hp - 1)).toBe(false);
    expect(hitEnemy(run, e, 1)).toBe(true);
    step(run, 1 / 60);
    expect(run.enemies).toHaveLength(0);
    expect(run.kills).toBe(1);
    expect(run.ff).toBe(1);
    expect(run.events).toContain('clean');
  });

  it('도깨비불 구슬이 가까운 검댕이를 맞힌다', () => {
    const run = createRun({ seed: 1, hold: true });
    const e = spawnEnemy(run, 'soot', run.px, run.py - 120);
    e.speed = 0;
    tick(run, 0.6);
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(run.events).toContain('shoot');
  });

  it('장독대에 붙은 검댕이는 체력을 깎고, 옹기 뚜껑이 줄여 준다', () => {
    const a = createRun({ seed: 1, hold: true });
    const b = createRun({ seed: 1, hold: true });
    b.levels.lid = 1;
    for (const run of [a, b]) {
      const e = spawnEnemy(run, 'pot', JAR.x, JAR.y - JAR.r - 5);
      e.hp = e.maxHp = 1e9; // 털리지 않게
      tick(run, 2);
    }
    expect(a.hp).toBeLessThan(BASE_HP - 10);
    expect(BASE_HP - b.hp).toBeCloseTo((BASE_HP - a.hp) * 0.85, 0);
  });

  it('고추 금줄 안에서는 느려진다', () => {
    const a = createRun({ seed: 1, hold: true });
    const b = createRun({ seed: 1, hold: true });
    b.levels.rope = 2;
    const ys: number[] = [];
    for (const run of [a, b]) {
      run.levels.orb = 0; // 공격 끄고 움직임만 본다
      run.cd.orb = 1e9;
      const e = spawnEnemy(run, 'soot', JAR.x, JAR.y - 140);
      e.hp = e.maxHp = 1e9;
      tick(run, 1);
      ys.push(e.y);
    }
    expect(ys[1]).toBeLessThan(ys[0]);
  });

  it('반딧불이 단지를 채우면 카드가 나오고, 고르는 동안 시간이 멈춘다', () => {
    const run = createRun({ seed: 1, hold: true });
    for (let i = 0; i < 3; i++) hitEnemy(run, spawnEnemy(run, 'soot', 100 + i * 40, 100), 999);
    step(run, 1 / 60);
    expect(run.offer).toHaveLength(3);
    expect(run.events).toContain('offer');
    const t = run.t;
    step(run, 1);
    expect(run.t).toBe(t);
    applyPick(run, run.offer![0]);
    expect(run.offer).toBeNull();
    expect(run.need).toBe(fireflyNeed(1));
  });
});

describe('판 흐름', () => {
  it('웨이브를 다 털면 쉬고 장독이 조금 낫고, 다음 웨이브로', () => {
    const run = createRun({ seed: 2 });
    run.hp = 50;
    run.spawned = run.toSpawn;
    step(run, 1 / 60);
    expect(run.phase).toBe('rest');
    expect(run.hp).toBe(50 + WAVE_HEAL);
    tick(run, REST_TIME + 0.1);
    expect(run.phase).toBe('fight');
    expect(run.wave).toBe(2);
  });

  it('대장 웨이브에는 대장이 한 번 나온다', () => {
    const run = createRun({ seed: 2, hold: true });
    run.hold = false;
    run.wave = 5;
    run.toSpawn = waveCount(5);
    run.bossLeft = 1;
    run.spawned = 0;
    run.spawnCd = 0;
    run.hp = run.maxHp = 1e9;
    tick(run, 5);
    expect(run.enemies.filter((e) => e.kind === 'boss')).toHaveLength(1);
    expect(run.events).toContain('boss');
    expect(run.bossLeft).toBe(0);
  });

  it('장독 체력이 0이 되면 끝나고, 그 뒤로는 움직이지 않는다', () => {
    const run = createRun({ seed: 2 });
    run.hp = 0.001;
    const e = spawnEnemy(run, 'pot', JAR.x, JAR.y - JAR.r - 5);
    e.hp = e.maxHp = 1e9;
    tick(run, 0.5);
    expect(run.phase).toBe('over');
    expect(run.hp).toBe(0);
    expect(run.events).toContain('over');
    const t = run.t;
    step(run, 1);
    expect(run.t).toBe(t);
  });

  it('도깨비불은 끈 곳으로 가고, 세계 밖으로 못 나간다', () => {
    const run = createRun({ seed: 2, hold: true });
    setTarget(run, -100, 9999);
    tick(run, 2);
    expect(run.px).toBeGreaterThanOrEqual(0);
    expect(run.py).toBeLessThanOrEqual(600);
    setTarget(run, 100, 200);
    tick(run, 1);
    expect(run.px).toBeCloseTo(100);
    expect(run.py).toBeCloseTo(200);
  });

  it('따라 하기 판: 기다리면 아무도 안 오고, 끝나면 웨이브 1이 시작된다', () => {
    const run = createRun({ seed: 2, hold: true });
    tick(run, 5);
    expect(run.enemies).toHaveLength(0);
    spawnTutorialEnemies(run, 3);
    expect(run.enemies).toHaveLength(3);
    releaseHold(run);
    expect(run.hold).toBe(false);
    expect(run.wave).toBe(1);
    expect(run.toSpawn).toBe(waveCount(1));
  });
});
