// QA·스크린샷·로고 공용: Playwright 찾기, 미리보기 서버 띄우기, 저장 심기, 판 조작(미리보기 전용 window.__jangdok).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const APP = join(ROOT, 'app');
export const KEY = 'jangdok.v1';
export const TITLE = '<title>장독대 도깨비불</title>';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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

const freePort = () =>
  new Promise((res) => {
    const s = createServer();
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });

/** app/dist를 vite preview로 띄운다(먼저 app에서 npm run build) */
export async function startServer() {
  const port = await freePort();
  const url = `http://localhost:${port}/`;
  const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { cwd: APP, stdio: 'ignore', detached: true });
  const stop = () => {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      /* 이미 꺼짐 */
    }
  };
  for (let i = 0; i < 80; i++) {
    try {
      if ((await (await fetch(url)).text()).includes(TITLE)) return { url, stop };
    } catch {
      /* 아직 */
    }
    await wait(250);
  }
  stop();
  throw new Error('미리보기 서버가 뜨지 않았어요');
}

/** 기록이 쌓인 저장값(따라 하기 끝, 최고 웨이브 14) */
export function makeSave(over = {}) {
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  return { version: 1, bestWave: 14, bestKills: 412, runs: 23, daily: { day: today, best: 11 }, streak: 4, lastDay: today, sound: true, tutorialDone: true, ...over };
}

/** 새 창(context)을 열고 저장값을 심은 뒤 첫 화면까지 */
export async function openPage(browser, url, { save, vp = { width: 390, height: 844 }, scheme = 'dark', before = null, errors = [], outside = null } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul', hasTouch: false });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  if (outside)
    p.on('request', (r) => {
      const u = r.url();
      if (!u.startsWith(url) && !u.startsWith('data:') && !u.startsWith('blob:') && u !== 'about:blank') outside.push(u);
    });
  if (save !== undefined)
    await p.addInitScript(
      ([k, v]) => {
        try {
          if (!sessionStorage.getItem('seeded')) {
            if (v) localStorage.setItem(k, v);
            else localStorage.removeItem(k);
            sessionStorage.setItem('seeded', '1');
          }
        } catch {
          /* 그림 파일 등 저장소가 없는 문서 */
        }
      },
      [KEY, save ? JSON.stringify(save) : ''],
    );
  if (before) await p.goto(url + before);
  await p.goto(url);
  await p.waitForSelector('.app:not(.loading)');
  await wait(300);
  return { p, ctx };
}

/**
 * 판을 원하는 모양으로 만든다(스크린샷·QA용): 웨이브·힘 단계·체력. 힘 고르기 창이 안 뜨게 단지를 크게 둔다.
 * levels 예: { orb: 3, flies: 2 }
 */
export async function stageRun(p, { wave = 1, levels = {}, hp = null, maxHp = null, ff = 0, need = 9999, runFor = 0, keepAlive = true } = {}) {
  await p.evaluate(
    ({ wave, levels, hp, maxHp, ff, need }) => {
      const r = window.__jangdok.run();
      Object.assign(r.levels, levels);
      if (maxHp) r.maxHp = maxHp;
      if (hp !== null) r.hp = hp;
      r.wave = wave;
      r.toSpawn = 6 + Math.floor(wave * 1.7);
      r.spawned = 0;
      r.spawnCd = 0;
      r.bossLeft = wave % 5 === 0 ? 1 : 0;
      r.phase = 'fight';
      r.ff = ff;
      r.need = need;
    },
    { wave, levels, hp, maxHp, ff, need },
  );
  if (runFor) {
    const until = Date.now() + runFor;
    while (Date.now() < until) {
      if (keepAlive)
        await p.evaluate((hp) => {
          const r = window.__jangdok.run();
          if (r.hp < (hp ?? r.maxHp) * 0.6) r.hp = hp ?? r.maxHp;
          if (r.ff >= r.need - 1) r.ff = Math.floor(r.need * 0.6);
        }, hp);
      await wait(250);
    }
  }
}

/** 휴대폰 뒤로 = 브라우저 뒤로(토스 밖에서는 history 한 칸으로 받는다) */
export async function back(p) {
  await p.goBack({ waitUntil: 'commit' }).catch(() => {});
  await wait(250);
}
