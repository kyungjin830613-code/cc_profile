// QA·스크린샷 공용: Playwright 찾기, 미리보기 서버 띄우기, 시계 고정, 저장 심기
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

export function loadPlaywright() {
  for (const base of [import.meta.url, '/tmp/x.js', '/opt/node22/lib/node_modules/x.js']) {
    try {
      return createRequire(base)('playwright');
    } catch {
      /* 다음 위치 */
    }
  }
  throw new Error('playwright를 찾지 못했어요');
}

export const KEY = 'byeolbit-wonjeongdae.save';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const freePort = () =>
  new Promise((res) => {
    const s = createServer();
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });

/** app 폴더의 dist를 vite preview로 띄운다 */
export async function startServer() {
  const port = await freePort();
  const url = `http://localhost:${port}/`;
  const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { cwd: 'app', stdio: 'ignore', detached: true });
  const kill = () => {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      /* 이미 꺼짐 */
    }
  };
  for (let i = 0; i < 80; i++) {
    try {
      if ((await (await fetch(url)).text()).includes('<title>별빛 원정대</title>')) return { url, stop: kill };
    } catch {
      /* 아직 */
    }
    await wait(250);
  }
  kill();
  throw new Error('미리보기 서버가 뜨지 않았어요');
}

/** 실제 쓰는 모습에 가까운 저장 상태 */
export function makeSave(over = {}) {
  const now = over.lastSeen ?? Date.now();
  return {
    v: 2,
    coins: 0,
    dust: 0,
    grid: Array(15).fill(0),
    stage: 1,
    runBest: 1,
    bestStage: 1,
    killsInStage: 0,
    enemyHp: 16,
    bossLeft: 0,
    spawnWait: 0,
    farming: false,
    summonCount: 0,
    maxTier: 1,
    upg: { atk: 0, coin: 0, summon: 0 },
    prestiges: 0,
    totals: { kills: 0, summons: 0, merges: 0 },
    attendance: { lastDay: null, streak: 0 },
    quests: { day: '2026-12-03', summon: 0, merge: 0, kill: 0, claimed: [false, false, false], bonus: false },
    lastSeen: now,
    settings: { haptic: true },
    introSeen: true,
    ...over,
  };
}
