// 처음 안내(따라 하기). 말로만 설명하지 않고, 실제로 해 봐야 다음으로 넘어간다.
// 순서: 떡 빚기 → 첫 도우미 고용 → 자동 판매 보기 → 다음 떡 목표 → 첫 손님 주문.
import { TUTORIAL_DONE } from './game';

export type TutStepId = 'tap' | 'buy' | 'auto' | 'goal' | 'order';

export interface TutStep {
  id: TutStepId;
  /** 밝게 비출 화면 요소(data-tut 값) */
  target: string;
  title: string;
  body: string;
  /** '좋아요' 버튼으로 넘어가는 단계인지(나머지는 실제 행동으로 넘어감) */
  button?: string;
}

export const TUT_TAPS = 10;
/** 자동 판매를 이만큼 보면 '좋아요' 버튼이 켜진다 */
export const TUT_AUTO_NEED = 3;

export const TUT_STEPS: TutStep[] = [
  { id: 'tap', target: 'cake', title: '떡을 톡톡 눌러 보세요', body: '누를 때마다 떡이 하나씩 빚어지고 바로 팔려요.' },
  { id: 'buy', target: 'buy-apprentice', title: '도우미를 불러요', body: '모은 떡으로 견습생 찰떡이를 고용해 보세요.' },
  { id: 'auto', target: 'hud', title: '이제 알아서 팔려요', body: '도우미는 1초마다 떡을 팔아요. 앱을 닫아도 최대 8시간 일해요.', button: '좋아요' },
  { id: 'goal', target: 'goal', title: '새 떡을 열어요', body: '많이 팔수록 새 떡이 열리고, 열 때마다 모든 떡이 더 비싸게 팔려요.', button: '다음' },
  { id: 'order', target: 'stage-main', title: '손님이 왔어요!', body: '말풍선 속 떡을 시간 안에 빚어 주면 값에 팁까지 받아요. 떡을 눌러 채워 보세요.' },
];

// 단계 수는 게임 저장값의 '끝' 표시(TUTORIAL_DONE)와 같아야 한다(tutorial.test.ts에서 확인)

export interface TutProgress {
  step: number;
  /** 단계 안에서 센 횟수(누른 수, 자동으로 판 떡 수) */
  count: number;
  /** '?'에서 다시 보는 중이면 true: 모든 단계에 '다음' 버튼이 생긴다 */
  replay: boolean;
}

export type TutEvent =
  | { type: 'tap' }
  | { type: 'buy'; id: string }
  | { type: 'autoSold'; amount: number }
  | { type: 'orderDone' }
  | { type: 'next' }
  | { type: 'skip' };

export function startTutorial(step = 0, replay = false): TutProgress {
  return { step: Math.max(0, Math.min(TUTORIAL_DONE, step)), count: 0, replay };
}

export function tutorialActive(p: TutProgress): boolean {
  return p.step < TUTORIAL_DONE;
}

function advance(p: TutProgress): TutProgress {
  return { ...p, step: p.step + 1, count: 0 };
}

/** '다음' 버튼을 보여 줄지(그리고 누르면 넘어갈지) */
export function canPressNext(p: TutProgress, opts: { canAffordFirstHelper?: boolean } = {}): boolean {
  const s = TUT_STEPS[p.step];
  if (!s) return false;
  if (p.replay) return true;
  if (s.id === 'auto') return p.count >= TUT_AUTO_NEED;
  if (s.id === 'goal') return true;
  // 도우미 살 돈이 없으면(예전 저장값 등) 막히지 않게 '다음'을 준다
  if (s.id === 'buy') return opts.canAffordFirstHelper === false;
  return false;
}

export function tutorialReduce(p: TutProgress, e: TutEvent, opts: { canAffordFirstHelper?: boolean } = {}): TutProgress {
  if (!tutorialActive(p)) return p;
  if (e.type === 'skip') return { ...p, step: TUTORIAL_DONE, count: 0 };
  const s = TUT_STEPS[p.step];
  if (e.type === 'next') return canPressNext(p, opts) ? advance(p) : p;
  switch (s.id) {
    case 'tap':
      if (e.type !== 'tap') return p;
      return p.count + 1 >= TUT_TAPS ? advance(p) : { ...p, count: p.count + 1 };
    case 'buy':
      return e.type === 'buy' ? advance(p) : p;
    case 'auto':
      return e.type === 'autoSold' ? { ...p, count: p.count + e.amount } : p;
    case 'order':
      return e.type === 'orderDone' ? advance(p) : p;
    default:
      return p;
  }
}
