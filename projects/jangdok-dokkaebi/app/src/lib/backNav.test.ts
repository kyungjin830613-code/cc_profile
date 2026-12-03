import { describe, expect, it, vi } from 'vitest';
import { decideBack, listenBack, type BackEnv } from './backNav';

/** 브라우저 history를 흉내 낸다: 칸 목록과 지금 위치, popstate */
function fakeEnv(prev = 0) {
  const stack: unknown[] = [...Array(prev).fill('other-page'), null];
  let idx = stack.length - 1;
  const listeners = new Set<() => void>();
  const timers: (() => void)[] = [];
  let leftApp = false;
  const env: BackEnv = {
    history: {
      get state() {
        return stack[idx];
      },
      pushState(data) {
        stack.splice(idx + 1);
        stack.push(data);
        idx = stack.length - 1;
      },
      go(delta) {
        const to = idx + delta;
        if (to < 0 || to >= stack.length) return; // 갈 곳이 없으면 아무 일도 없다
        idx = to;
        if (stack[idx] === 'other-page') {
          leftApp = true;
          return;
        }
        listeners.forEach((f) => f());
      },
    },
    addEventListener: (_t, fn) => listeners.add(fn),
    removeEventListener: (_t, fn) => listeners.delete(fn),
    setTimeout: (fn) => timers.push(fn),
  };
  return {
    env,
    back: () => env.history.go(-1),
    get depth() {
      return stack.length;
    },
    get left() {
      return leftApp;
    },
    get listeners() {
      return listeners.size;
    },
    flush: () => timers.splice(0).forEach((f) => f()),
  };
}

describe('뒤로 가기 순서', () => {
  it('종료 확인 창 → 도움말·멈춤 창 → 따라 하기 → 판 멈춤 → 종료 묻기', () => {
    expect(decideBack({ exitAsk: true, notice: true, tutorial: true, playing: true })).toBe('closeExitAsk');
    expect(decideBack({ exitAsk: false, notice: true, tutorial: true, playing: true })).toBe('closeNotice');
    expect(decideBack({ exitAsk: false, notice: false, tutorial: true, playing: true })).toBe('skipTutorial');
    expect(decideBack({ exitAsk: false, notice: false, tutorial: false, playing: true })).toBe('pause');
    expect(decideBack({ exitAsk: false, notice: false, tutorial: false, playing: false })).toBe('askExit');
  });
});

describe('토스 안: backEvent', () => {
  it('구독되면 history를 건드리지 않고 그것만 쓴다', () => {
    const f = fakeEnv();
    let fire = () => {};
    const off = vi.fn();
    const onBack = vi.fn();
    const ctl = listenBack(onBack, f.env, (cb) => {
      fire = cb;
      return off;
    });
    expect(ctl.mode).toBe('native');
    expect(f.depth).toBe(1);
    expect(f.listeners).toBe(0);
    fire();
    expect(onBack).toHaveBeenCalledTimes(1);
    ctl.stop();
    expect(off).toHaveBeenCalled();
  });

  it('구독이 안 되면(토스 밖·예전 앱) history로 대신한다', () => {
    const f = fakeEnv();
    const ctl = listenBack(() => {}, f.env, () => null);
    expect(ctl.mode).toBe('history');
    expect(f.depth).toBe(2);
  });
});

describe('토스 밖: history', () => {
  it('뒤로 가기를 몇 번 눌러도 앱을 떠나지 않고 매번 알린다', () => {
    const f = fakeEnv(1);
    const onBack = vi.fn();
    listenBack(onBack, f.env);
    for (let i = 0; i < 3; i++) f.back();
    expect(onBack).toHaveBeenCalledTimes(3);
    expect(f.left).toBe(false);
    expect(f.depth).toBe(3); // 이전 페이지 + 첫 칸 + 쌓아 둔 칸(늘어나지 않음)
  });

  it('두 번 붙어도(개발 모드) 칸은 하나만 쌓는다', () => {
    const f = fakeEnv();
    listenBack(() => {}, f.env).stop();
    listenBack(() => {}, f.env);
    expect(f.depth).toBe(2);
    expect(f.listeners).toBe(1);
  });

  it('종료하기 → 이전 페이지로 나간다', () => {
    const f = fakeEnv(1);
    const onBack = vi.fn();
    const ctl = listenBack(onBack, f.env);
    f.back();
    ctl.leave();
    expect(f.left).toBe(true);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('이전 페이지가 없으면 그대로 남고, 다시 뒤로 가기를 받는다', () => {
    const f = fakeEnv(0);
    const onBack = vi.fn();
    const ctl = listenBack(onBack, f.env);
    ctl.leave();
    expect(f.left).toBe(false);
    f.flush();
    f.back();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('stop 하면 더는 알리지 않는다', () => {
    const f = fakeEnv(1);
    const onBack = vi.fn();
    listenBack(onBack, f.env).stop();
    f.back();
    expect(onBack).not.toHaveBeenCalled();
  });
});
