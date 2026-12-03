import { describe, expect, it } from 'vitest';
import { TUTORIAL_DONE } from './game';
import { TUT_AUTO_NEED, TUT_STEPS, TUT_TAPS, canPressNext, startTutorial, tutorialActive, tutorialReduce, type TutProgress } from './tutorial';

const stepId = (p: TutProgress) => TUT_STEPS[p.step]?.id ?? 'done';

describe('처음 안내(따라 하기)', () => {
  it('단계 수가 저장값의 끝 표시와 같다', () => {
    expect(TUT_STEPS.length).toBe(TUTORIAL_DONE);
    expect(tutorialActive(startTutorial(TUTORIAL_DONE))).toBe(false);
  });

  it('실제로 해야 넘어간다: 누르기 → 고용 → 자동 판매 → 목표 → 손님', () => {
    let p = startTutorial();
    expect(stepId(p)).toBe('tap');
    // 다른 행동이나 '다음'으로는 안 넘어간다
    p = tutorialReduce(p, { type: 'next' });
    p = tutorialReduce(p, { type: 'buy', id: 'apprentice' });
    expect(stepId(p)).toBe('tap');
    for (let i = 0; i < TUT_TAPS - 1; i++) p = tutorialReduce(p, { type: 'tap' });
    expect(stepId(p)).toBe('tap');
    expect(p.count).toBe(TUT_TAPS - 1);
    p = tutorialReduce(p, { type: 'tap' });
    expect(stepId(p)).toBe('buy');

    p = tutorialReduce(p, { type: 'tap' });
    expect(stepId(p)).toBe('buy');
    expect(canPressNext(p, { canAffordFirstHelper: true })).toBe(false);
    p = tutorialReduce(p, { type: 'buy', id: 'apprentice' });
    expect(stepId(p)).toBe('auto');

    expect(canPressNext(p)).toBe(false);
    p = tutorialReduce(p, { type: 'next' });
    expect(stepId(p)).toBe('auto');
    p = tutorialReduce(p, { type: 'autoSold', amount: TUT_AUTO_NEED });
    expect(canPressNext(p)).toBe(true);
    p = tutorialReduce(p, { type: 'next' });
    expect(stepId(p)).toBe('goal');

    p = tutorialReduce(p, { type: 'next' });
    expect(stepId(p)).toBe('order');
    p = tutorialReduce(p, { type: 'tap' });
    expect(stepId(p)).toBe('order');
    p = tutorialReduce(p, { type: 'orderDone' });
    expect(tutorialActive(p)).toBe(false);
    expect(p.step).toBe(TUTORIAL_DONE);
  });

  it('언제든 건너뛸 수 있다', () => {
    for (let s = 0; s < TUT_STEPS.length; s++) {
      const p = tutorialReduce(startTutorial(s), { type: 'skip' });
      expect(tutorialActive(p)).toBe(false);
    }
  });

  it('도우미 살 돈이 없으면 막히지 않게 다음 버튼을 준다', () => {
    const p = startTutorial(1);
    expect(canPressNext(p, { canAffordFirstHelper: false })).toBe(true);
    expect(stepId(tutorialReduce(p, { type: 'next' }, { canAffordFirstHelper: false }))).toBe('auto');
  });

  it('? 버튼으로 다시 볼 때는 모든 단계에 다음 버튼이 있다', () => {
    let p = startTutorial(0, true);
    for (let i = 0; i < TUT_STEPS.length; i++) {
      expect(canPressNext(p)).toBe(true);
      p = tutorialReduce(p, { type: 'next' });
    }
    expect(tutorialActive(p)).toBe(false);
  });

  it('끝난 안내는 더 바뀌지 않는다', () => {
    const done = startTutorial(TUTORIAL_DONE);
    expect(tutorialReduce(done, { type: 'tap' })).toBe(done);
  });

  it('모든 단계에 비출 곳과 짧은 설명이 있다', () => {
    for (const s of TUT_STEPS) {
      expect(s.target).toBeTruthy();
      expect(s.title.length).toBeLessThanOrEqual(16);
      expect(s.body.length).toBeLessThanOrEqual(60);
      expect(s.body.endsWith('요.') || s.body.endsWith('요!')).toBe(true);
    }
  });
});
