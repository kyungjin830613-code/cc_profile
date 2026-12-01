// 불멍 타이머: 1·3·5·10분. 끝나면 불이 천천히 잦아들고(ending) "오늘도 수고했어요"(done).
// 시각은 밖에서 넣어 준다(화면을 껐다 켜도 끝나는 시각 기준으로 맞게 흐른다).
export const TIMER_MINUTES = [1, 3, 5, 10] as const;
export type TimerMinutes = (typeof TIMER_MINUTES)[number];
/** 불이 잦아드는 시간 */
export const ENDING_MS = 8000;

export type TimerState =
  | { phase: 'idle' }
  | { phase: 'running'; minutes: TimerMinutes; endsAt: number }
  | { phase: 'ending'; minutes: TimerMinutes; until: number }
  | { phase: 'done'; minutes: TimerMinutes };

export type TimerAction =
  | { type: 'start'; minutes: number; now: number }
  | { type: 'tick'; now: number }
  | { type: 'cancel' }
  | { type: 'dismiss' };

export const IDLE: TimerState = { phase: 'idle' };

export const isTimerMinutes = (m: number): m is TimerMinutes => (TIMER_MINUTES as readonly number[]).includes(m);

export function timerReducer(s: TimerState, a: TimerAction): TimerState {
  switch (a.type) {
    case 'start':
      if (s.phase !== 'idle' && s.phase !== 'done') return s; // 도는 중에는 새로 시작하지 않는다
      if (!isTimerMinutes(a.minutes)) return s;
      return { phase: 'running', minutes: a.minutes, endsAt: a.now + a.minutes * 60_000 };
    case 'tick':
      if (s.phase === 'running' && a.now >= s.endsAt) {
        // 오래 화면을 꺼 두었다가 돌아와 잦아드는 시간까지 지났으면 바로 끝
        if (a.now >= s.endsAt + ENDING_MS) return { phase: 'done', minutes: s.minutes };
        return { phase: 'ending', minutes: s.minutes, until: s.endsAt + ENDING_MS };
      }
      if (s.phase === 'ending' && a.now >= s.until) return { phase: 'done', minutes: s.minutes };
      return s;
    case 'cancel':
      return s.phase === 'running' || s.phase === 'ending' ? IDLE : s;
    case 'dismiss':
      return s.phase === 'done' ? IDLE : s;
  }
}

/** 남은 시간 '2:05' */
export function remainText(s: TimerState, now: number): string {
  if (s.phase !== 'running') return '0:00';
  const sec = Math.max(0, Math.ceil((s.endsAt - now) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/** 불 밝기 목표(1 = 평소, 잦아들면 0.16) */
export function timerDim(s: TimerState): number {
  return s.phase === 'ending' || s.phase === 'done' ? 0.16 : 1;
}
