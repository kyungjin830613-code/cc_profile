import { describe, expect, it } from 'vitest';
import { fireflyNeed } from './waves';
import { blessingFor, checkIn, emptySave, parseSave, recordRun, seoulDay } from './save';
import { TUT_DONE, TUT_DRAG, TUT_ENEMIES, TUT_STEPS, startTutorial, tutorialActive, tutorialReduce } from './tutorial';

const T = Date.parse('2026-12-03T11:10:00Z'); // 서울 20:10
const DAY = 86400000;

describe('기록 저장', () => {
  it('망가진 저장값은 빈 기록으로', () => {
    expect(parseSave(null)).toEqual(emptySave());
    expect(parseSave('{깨짐')).toEqual(emptySave());
    expect(parseSave('{"bestWave":-3,"sound":false}')).toMatchObject({ bestWave: 0, sound: false });
  });

  it('서울 날짜로 하루를 센다', () => {
    expect(seoulDay(Date.parse('2026-12-03T14:59:00Z'))).toBe('2026-12-03');
    expect(seoulDay(Date.parse('2026-12-03T15:00:00Z'))).toBe('2026-12-04');
  });

  it('최고 기록·오늘 기록', () => {
    let s = emptySave();
    let r = recordRun(s, 7, 120, T);
    expect(r.newBest && r.newDaily).toBe(true);
    s = r.save;
    r = recordRun(s, 5, 80, T);
    expect(r.newBest || r.newDaily).toBe(false);
    expect(r.save.bestWave).toBe(7);
    expect(r.save.runs).toBe(2);
    // 다음 날: 오늘 기록은 새로
    r = recordRun(r.save, 5, 80, T + DAY);
    expect(r.newDaily).toBe(true);
    expect(r.newBest).toBe(false);
    expect(r.save.daily).toEqual({ day: '2026-12-04', best: 5 });
  });

  it('연속 출석: 어제 왔으면 +1, 하루 넘게 비면 1, 같은 날은 그대로', () => {
    let s = checkIn(emptySave(), T);
    expect(s.newDay).toBe(true);
    expect(s.save.streak).toBe(1);
    s = checkIn(s.save, T + 1000);
    expect(s.newDay).toBe(false);
    s = checkIn(s.save, T + DAY);
    expect(s.save.streak).toBe(2);
    s = checkIn(s.save, T + 3 * DAY);
    expect(s.save.streak).toBe(1);
  });

  it('오늘의 밤 축복은 날마다 정해져 있고 구슬은 아니다', () => {
    expect(blessingFor('2026-12-03')).toBe(blessingFor('2026-12-03'));
    const seen = new Set(Array.from({ length: 60 }, (_, i) => blessingFor(seoulDay(T + i * DAY))));
    expect(seen.has('orb')).toBe(false);
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
});

describe('따라 하기', () => {
  it('끌기 → 털기 → 고르기 → 장독 보기 순서로, 해 봐야 넘어간다', () => {
    let p = startTutorial();
    p = tutorialReduce(p, { type: 'next' });
    expect(p.step).toBe(0); // 버튼으로는 못 넘김
    p = tutorialReduce(p, { type: 'drag', dist: TUT_DRAG / 2 });
    expect(p.step).toBe(0);
    p = tutorialReduce(p, { type: 'drag', dist: TUT_DRAG / 2 });
    expect(TUT_STEPS[p.step].id).toBe('clean');
    p = tutorialReduce(p, { type: 'clean' });
    expect(p.count).toBe(1);
    p = tutorialReduce(p, { type: 'offer' });
    expect(TUT_STEPS[p.step].id).toBe('pick');
    p = tutorialReduce(p, { type: 'picked' });
    expect(TUT_STEPS[p.step].id).toBe('jar');
    p = tutorialReduce(p, { type: 'next' });
    expect(tutorialActive(p)).toBe(false);
  });

  it('건너뛰기는 언제든 끝', () => {
    expect(tutorialReduce(startTutorial(), { type: 'skip' }).step).toBe(TUT_DONE);
  });

  it('따라 하기 검댕이 수 = 첫 반딧불 단지 크기(털면 바로 카드가 뜬다)', () => {
    expect(TUT_ENEMIES).toBe(fireflyNeed(0));
  });
});
