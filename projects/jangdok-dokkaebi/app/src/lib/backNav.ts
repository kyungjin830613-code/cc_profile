// 휴대폰 '뒤로 가기'(안드로이드 뒤로 키·토스 내비게이션 바 뒤로 버튼·브라우저 뒤로)를 앱 안에서 먼저 받는다.
// 순서: 종료 확인 창 닫기 → 도움말·멈춤 창 닫기 → 따라 하기 그만 보기 → (판 진행 중) 멈춤 → (첫 화면) "게임을 종료할까요?"
// 토스 안에서는 graniteEvent 'backEvent'(platform.ts subscribeNativeBack), 토스 밖에서는 history 한 칸을 쌓아 popstate로 받는다.
// 찰떡 떡집(projects/chaltteok-ricecake)과 같은 구조.

export interface BackState {
  /** "게임을 종료할까요?" 창이 떠 있다 */
  exitAsk: boolean;
  /** 도움말·멈춤 창이 떠 있다 */
  notice: boolean;
  /** 따라 하기(처음 안내)가 진행 중이다 */
  tutorial: boolean;
  /** 판이 진행 중이다(멈춤 창 없이) */
  playing: boolean;
}

export type BackAction = 'closeExitAsk' | 'closeNotice' | 'skipTutorial' | 'pause' | 'askExit';

/** 뒤로 가기를 눌렀을 때 할 일. 가장 위에 떠 있는 것부터 닫고, 판 중이면 멈추고, 첫 화면이면 종료를 묻는다. */
export function decideBack(s: BackState): BackAction {
  if (s.exitAsk) return 'closeExitAsk';
  if (s.notice) return 'closeNotice';
  if (s.tutorial) return 'skipTutorial';
  if (s.playing) return 'pause';
  return 'askExit';
}

/** 테스트에서 가짜로 바꿔 끼울 수 있게 window·history 중 쓰는 것만 */
export interface BackEnv {
  history: { readonly state: unknown; pushState(data: unknown, unused: string): void; go(delta: number): void };
  addEventListener(type: 'popstate', fn: () => void): void;
  removeEventListener(type: 'popstate', fn: () => void): void;
  setTimeout(fn: () => void, ms: number): unknown;
}

export interface BackController {
  /** 'native' = 토스 backEvent, 'history' = 웹 history */
  mode: 'native' | 'history';
  /** 앱 밖으로 나간다(토스 밖: 쌓아 둔 칸과 첫 칸을 건너 이전 페이지로) */
  leave(): void;
  stop(): void;
}

const GUARD = { jangdokBack: true };
const isGuard = (s: unknown) => !!s && typeof s === 'object' && (s as { jangdokBack?: unknown }).jangdokBack === true;

/**
 * 뒤로 가기를 받기 시작한다.
 * subscribeNative가 구독에 성공하면(토스 안) 그것만 쓰고, 아니면 history 한 칸을 쌓아 두고 popstate를 받는다.
 */
export function listenBack(onBack: () => void, env: BackEnv, subscribeNative?: (cb: () => void) => (() => void) | null): BackController {
  const off = subscribeNative?.(onBack) ?? null;
  if (off) {
    return { mode: 'native', leave: () => {}, stop: off };
  }
  let leaving = false;
  // React 개발 모드처럼 두 번 붙어도 칸이 두 개 쌓이지 않게: 지금 칸이 이미 우리 칸이면 그대로 둔다
  if (!isGuard(env.history.state)) env.history.pushState(GUARD, '');
  const on = () => {
    if (leaving) return;
    // 뒤로 가기로 첫 칸에 내려왔다 → 다시 한 칸 쌓고 앱에 알린다(앱이 창을 닫거나 종료를 묻는다)
    if (!isGuard(env.history.state)) env.history.pushState(GUARD, '');
    onBack();
  };
  env.addEventListener('popstate', on);
  return {
    mode: 'history',
    leave() {
      leaving = true;
      env.history.go(-2);
      // 이전 페이지가 없으면(바로 연 미리보기) 그대로 남는다 → 다시 뒤로 가기를 받을 수 있게
      env.setTimeout(() => {
        leaving = false;
      }, 600);
    },
    stop() {
      env.removeEventListener('popstate', on);
    },
  };
}
