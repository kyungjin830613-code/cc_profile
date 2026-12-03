// 처음 안내(따라 하기). 말로만 설명하지 않고, 실제로 해 봐야 다음으로 넘어간다.
// 순서: 도깨비불 끌기 → 검댕이 3마리 털기(반딧불이 차서 카드가 뜸) → 힘 고르기 → 장독대 체력 보기 → 진짜 웨이브 시작.
// 찰떡 떡집(projects/chaltteok-ricecake/app/src/lib/tutorial.ts)과 같은 방식.

export type TutStepId = 'drag' | 'clean' | 'pick' | 'jar';

export interface TutStep {
  id: TutStepId;
  /** 밝게 비출 화면 요소(data-tut 값) */
  target: string;
  title: string;
  body: string;
  /** 버튼으로 넘어가는 단계면 버튼 글 */
  button?: string;
}

/** 끌어야 하는 거리(세계 좌표) */
export const TUT_DRAG = 90;
/** 따라 하기에서 털 검댕이 수 = 첫 단지 크기(fireflyNeed(0)) */
export const TUT_ENEMIES = 3;

export const TUT_STEPS: TutStep[] = [
  { id: 'drag', target: 'field', title: '도깨비불을 끌어 보세요', body: '마당 아무 곳이나 손가락으로 끌면 도깨비불이 따라와요.' },
  { id: 'clean', target: 'field', title: '검댕이가 와요!', body: '도깨비불 가까이 오면 저절로 불구슬을 쏴서 털어 내요. 3마리를 털어 보세요.' },
  { id: 'pick', target: 'pick-cards', title: '반딧불이 가득! 힘을 골라요', body: '셋 중 하나를 고르세요. 같은 힘을 또 고르면 세지고, 세 번째엔 진화해요.' },
  { id: 'jar', target: 'hp', title: '장독대를 지켜요', body: '검댕이가 장독에 붙으면 체력이 줄어요. 다 줄면 끝! 몇 번째 웨이브까지 버티는지가 기록이에요.', button: '지키기 시작' },
];

export const TUT_DONE = TUT_STEPS.length;

export interface TutProgress {
  step: number;
  /** 끈 거리 또는 턴 검댕이 수 */
  count: number;
}

export type TutEvent = { type: 'drag'; dist: number } | { type: 'clean' } | { type: 'offer' } | { type: 'picked' } | { type: 'next' } | { type: 'skip' };

export function startTutorial(): TutProgress {
  return { step: 0, count: 0 };
}

export function tutorialActive(p: TutProgress): boolean {
  return p.step < TUT_DONE;
}

export function currentStep(p: TutProgress): TutStep | null {
  return TUT_STEPS[p.step] ?? null;
}

const advance = (p: TutProgress): TutProgress => ({ step: p.step + 1, count: 0 });

export function tutorialReduce(p: TutProgress, e: TutEvent): TutProgress {
  if (!tutorialActive(p)) return p;
  if (e.type === 'skip') return { step: TUT_DONE, count: 0 };
  const s = TUT_STEPS[p.step];
  switch (s.id) {
    case 'drag':
      if (e.type !== 'drag') return p;
      return p.count + e.dist >= TUT_DRAG ? advance(p) : { ...p, count: p.count + e.dist };
    case 'clean':
      // 카드가 뜨면(= 반딧불이 찼으면) 다 턴 것과 같다
      if (e.type === 'offer') return advance(p);
      if (e.type === 'clean') return { ...p, count: Math.min(TUT_ENEMIES, p.count + 1) };
      return p;
    case 'pick':
      return e.type === 'picked' ? advance(p) : p;
    case 'jar':
      return e.type === 'next' ? advance(p) : p;
    default:
      return p;
  }
}
