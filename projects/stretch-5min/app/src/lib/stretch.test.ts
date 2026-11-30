import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOVES, PARTS, moveById } from './moves';
import {
  MAX_CUSTOM_MOVES, NOTICE, PREP, ROUTINES, SLOTS, addMove, fmtDur, moveItem, recommend, removeAt, routineParts, routineSec, slotOf,
} from './routines';
import { pause, progress, resume, skip, start, tick, type PlayerState } from './player';
import {
  addDays, addSession, deleteCustom, doneDays, earnedBadges, emptyData, minutesOf, restore, saveCustom, streak, weekOf, weekStamps, type Data,
} from './store';
import { STAMP_POSE, poseSvg } from './art';
import { BANNED, findBanned } from './banned';

const TODAY = '2026-11-30'; // 월요일
const run = (s: PlayerState, n: number) => {
  for (let i = 0; i < n; i++) s = tick(s);
  return s;
};
const withDays = (days: string[]): Data => days.reduce((d, day) => addSession(d, day, 240), emptyData());

describe('동작 라이브러리', () => {
  it('동작은 30개 이상이고 id·이름이 겹치지 않는다', () => {
    expect(MOVES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(MOVES.map((m) => m.id)).size).toBe(MOVES.length);
    expect(new Set(MOVES.map((m) => m.name.replace(/\s/g, ''))).size).toBe(MOVES.length);
  });
  it('모든 동작에 필수 정보가 있다(설명 2~3줄, 시간, 주의 한 줄, 그림 2~3프레임)', () => {
    for (const m of MOVES) {
      expect(m.name.length, m.id).toBeGreaterThan(1);
      expect(m.desc.length, m.id).toBeGreaterThanOrEqual(2);
      expect(m.desc.length, m.id).toBeLessThanOrEqual(3);
      expect(m.sec, m.id).toBeGreaterThanOrEqual(15);
      expect(m.sec, m.id).toBeLessThanOrEqual(60);
      expect(m.caution.length, m.id).toBeGreaterThan(5);
      expect(m.caution.includes('\n'), m.id).toBe(false);
      expect(m.pose.frames.length, m.id).toBeGreaterThanOrEqual(2);
      expect(m.pose.frames.length, m.id).toBeLessThanOrEqual(3);
      expect(PARTS.some((p) => p.id === m.part), m.id).toBe(true);
    }
  });
  it('부위 6개(목·어깨·손목·허리·다리·눈 휴식)마다 동작이 4개 이상 있다', () => {
    expect(PARTS.map((p) => p.label)).toEqual(['목', '어깨', '손목', '허리', '다리', '눈 휴식']);
    for (const p of PARTS) expect(MOVES.filter((m) => m.part === p.id).length, p.id).toBeGreaterThanOrEqual(4);
  });
  it('동작 그림은 글자 없는 SVG이고, 프레임 수만큼 애니메이션 조각이 있다', () => {
    for (const m of MOVES) {
      const svg = poseSvg(m.pose);
      expect(svg.startsWith('<svg'), m.id).toBe(true);
      expect(svg, m.id).not.toMatch(/<text|<tspan|NaN/);
      expect((svg.match(/class="fr /g) ?? []).length, m.id).toBe(m.pose.frames.length);
      // 정지 그림(공유 카드용)은 프레임 조각 없이 한 장
      expect(poseSvg(m.pose, { animate: false }), m.id).not.toContain('class="fr');
    }
    expect(poseSvg(STAMP_POSE, { animate: false })).not.toMatch(/<text/);
  });
});

describe('루틴', () => {
  it('루틴은 5~8개이고 모두 3~5분, 모든 동작 id가 실제로 있다', () => {
    expect(ROUTINES.length).toBeGreaterThanOrEqual(5);
    expect(ROUTINES.length).toBeLessThanOrEqual(8);
    for (const r of ROUTINES) {
      for (const id of r.moves) expect(moveById(id), `${r.id}:${id}`).toBeTruthy();
      const sec = routineSec(r.moves);
      expect(sec, r.id).toBeGreaterThanOrEqual(180);
      expect(sec, r.id).toBeLessThanOrEqual(300);
    }
  });
  it('총 시간 = 동작 시간 합 + 동작마다 준비 3초, 표시는 분·초', () => {
    expect(PREP).toBe(3);
    expect(routineSec(['neck-side', 'shrug-drop'])).toBe(30 + 25 + 2 * 3);
    expect(routineSec([])).toBe(0);
    expect(routineSec(['없는-동작'])).toBe(3);
    expect(fmtDur(259)).toBe('4분 19초');
    expect(fmtDur(180)).toBe('3분');
    expect(fmtDur(45)).toBe('45초');
    expect(routineParts(['neck-side', 'chin-tuck', 'wrist-up'])).toEqual(['neck', 'wrist']);
  });
  it('시간대별 오늘의 추천: 아침 기상·업무 중·점심 후·퇴근 후·자기 전', () => {
    expect(SLOTS.map((s) => s.label)).toEqual(['아침 기상', '업무 중', '점심 후', '퇴근 후', '자기 전']);
    expect(slotOf(7)).toBe('morning');
    expect(slotOf(10)).toBe('work');
    expect(slotOf(12)).toBe('lunch');
    expect(slotOf(15)).toBe('work');
    expect(slotOf(19)).toBe('evening');
    expect(slotOf(23)).toBe('bedtime');
    expect(slotOf(2)).toBe('bedtime');
    expect(recommend(new Date(2026, 10, 30, 8, 0)).routine.id).toBe('morning');
    expect(recommend(new Date(2026, 10, 30, 15, 30)).routine.id).toBe('work-neck');
    expect(recommend(new Date(2026, 10, 30, 12, 40)).routine.id).toBe('lunch');
    expect(recommend(new Date(2026, 10, 30, 19, 0)).routine.id).toBe('evening-back');
    expect(recommend(new Date(2026, 10, 30, 23, 30)).routine.id).toBe('bedtime');
    // 시간대마다 추천 루틴이 하나씩 있다
    for (const s of SLOTS) expect(ROUTINES.filter((r) => r.slot === s.id).length, s.id).toBe(1);
  });
});

describe('루틴 플레이어 상태 전이', () => {
  const ids = ['neck-side', 'shrug-drop']; // 30초, 25초
  it('시작 → 준비 3초 → 동작 → 다음 동작 → 끝', () => {
    let s = start(ids);
    expect(s).toMatchObject({ index: 0, phase: 'prep', left: 3, paused: false });
    s = run(s, 3);
    expect(s).toMatchObject({ index: 0, phase: 'move', left: 30 });
    expect(progress(s)).toBe(0);
    s = run(s, 15);
    expect(s.left).toBe(15);
    expect(progress(s)).toBeCloseTo(0.5);
    s = run(s, 15);
    expect(s).toMatchObject({ index: 1, phase: 'prep', left: 3 });
    s = run(s, 3 + 25);
    expect(s.phase).toBe('done');
    expect(s.spent).toBe(55);
    expect(tick(s)).toBe(s); // 끝난 뒤에는 그대로
  });
  it('일시정지 중에는 시간이 가지 않고, 이어서 하면 다시 간다', () => {
    let s = run(start(ids), 5);
    const left = s.left;
    s = pause(s);
    expect(s.paused).toBe(true);
    s = run(s, 10);
    expect(s.left).toBe(left);
    s = tick(resume(s));
    expect(s.left).toBe(left - 1);
  });
  it('건너뛰기: 준비·동작 어디서든 다음으로, 마지막이면 끝', () => {
    let s = run(start(ids), 4);
    s = skip(s);
    expect(s).toMatchObject({ index: 1, phase: 'prep', skipped: 1 });
    s = skip(pause(s));
    expect(s.phase).toBe('done');
    expect(s.paused).toBe(false);
    expect(start([]).phase).toBe('done');
  });
});

describe('내 루틴 만들기', () => {
  it('동작은 최대 10개까지 담고, 순서를 바꾸고 뺄 수 있다', () => {
    let list: string[] = [];
    for (const m of MOVES.slice(0, 14)) list = addMove(list, m.id);
    expect(MAX_CUSTOM_MOVES).toBe(10);
    expect(list.length).toBe(10);
    expect(addMove(['neck-side'], '없는-동작')).toEqual(['neck-side']);
    const ab = ['neck-side', 'chin-tuck', 'neck-turn'];
    expect(moveItem(ab, 0, 1)).toEqual(['chin-tuck', 'neck-side', 'neck-turn']);
    expect(moveItem(ab, 0, -1)).toEqual(ab);
    expect(moveItem(ab, 2, 1)).toEqual(ab);
    expect(removeAt(ab, 1)).toEqual(['neck-side', 'neck-turn']);
  });
  it('저장할 때도 10개까지만, 빈 루틴은 저장하지 않고, 고치기·지우기가 된다', () => {
    const many = MOVES.slice(0, 13).map((m) => m.id);
    let d = saveCustom(emptyData(), { id: 'my-1', name: '  오후 목 풀기  ', emoji: '', desc: '', moves: many });
    expect(d.custom[0].moves.length).toBe(10);
    expect(d.custom[0].name).toBe('오후 목 풀기');
    expect(saveCustom(d, { id: 'my-2', name: '', emoji: '', desc: '', moves: [] })).toBe(d);
    d = saveCustom(d, { id: 'my-1', name: '', emoji: '', desc: '', moves: ['palming'] });
    expect(d.custom).toHaveLength(1);
    expect(d.custom[0]).toMatchObject({ name: '내 루틴', moves: ['palming'] });
    expect(deleteCustom(d, 'my-1').custom).toEqual([]);
  });
});

describe('기록: 연속 일수·주간 도장·배지', () => {
  it('연속 일수: 오늘 안 했으면 어제까지, 하루 끊기면 다시 센다', () => {
    expect(streak(doneDays(withDays(['2026-11-28', '2026-11-29', TODAY])), TODAY)).toBe(3);
    expect(streak(doneDays(withDays(['2026-11-28', '2026-11-29'])), TODAY)).toBe(2);
    expect(streak(doneDays(withDays(['2026-11-26', '2026-11-27', '2026-11-29', TODAY])), TODAY)).toBe(2);
    expect(streak(doneDays(withDays(['2026-11-27'])), TODAY)).toBe(0);
    expect(streak(doneDays(withDays(['2026-10-31', '2026-11-01'])), '2026-11-01')).toBe(2); // 달 넘김
  });
  it('이번 주 도장: 월요일 시작 7칸, 한 날·오늘·앞으로 올 날 표시', () => {
    expect(weekOf('2026-12-03')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weekOf('2026-12-06')[0]).toBe('2026-11-30'); // 일요일은 그 주의 끝
    const d = withDays(['2026-11-29', '2026-12-01', '2026-12-02']);
    const st = weekStamps(d, '2026-12-02');
    expect(st.map((s) => s.label).join('')).toBe('월화수목금토일');
    expect(st.map((s) => s.done)).toEqual([false, true, true, false, false, false, false]);
    expect(st.find((s) => s.isToday)?.day).toBe('2026-12-02');
    expect(st.filter((s) => s.future)).toHaveLength(4);
  });
  it('같은 날 여러 번 하면 시간이 쌓이고, 분은 1분부터', () => {
    let d = addSession(emptyData(), TODAY, 200);
    d = addSession(d, TODAY, 130);
    expect(d.days[TODAY]).toEqual({ sec: 330, n: 2 });
    expect(addSession(d, TODAY, 0)).toBe(d);
    expect(minutesOf(330)).toBe(6);
    expect(minutesOf(20)).toBe(1);
    expect(minutesOf(0)).toBe(0);
  });
  it('배지는 몸을 푼 날 수로 7일·30일', () => {
    expect(earnedBadges(6)).toEqual([]);
    expect(earnedBadges(7)).toEqual([7]);
    expect(earnedBadges(31)).toEqual([7, 30]);
    const days = Array.from({ length: 7 }, (_, i) => addDays('2026-11-01', i * 3));
    expect(earnedBadges(doneDays(withDays(days)).length)).toEqual([7]);
  });
});

describe('저장 복원', () => {
  it('저장한 값을 그대로 되살리고, 깨진 값은 버린다', () => {
    let d = withDays(['2026-11-29', TODAY]);
    d = saveCustom({ ...d, onboarded: true, voice: false }, { id: 'my-1', name: '목', emoji: '', desc: '', moves: ['neck-side', 'chin-tuck'] });
    const back = restore(JSON.stringify(d));
    expect(back).toEqual(d);
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨진')).toEqual(emptyData());
    expect(restore('"문자"')).toEqual(emptyData());
    const odd = restore(JSON.stringify({ onboarded: true, days: { '2026-11-30': { sec: 90 }, nope: { sec: 1 }, '2026-11-29': { sec: -3 } }, custom: [{ id: 'x', name: '', moves: ['없음', 'palming'] }, { id: 'y', moves: ['없음'] }, null] }));
    expect(odd.onboarded).toBe(true);
    expect(odd.voice).toBe(true);
    expect(odd.days).toEqual({ '2026-11-30': { sec: 90, n: 1 } });
    expect(odd.custom).toEqual([{ id: 'x', name: '내 루틴', emoji: '⭐', desc: '내가 만든 루틴', moves: ['palming'] }]);
  });
});

describe('검수 금지어', () => {
  it('금지어 검사기가 효과 주장 문구를 잡는다', () => {
    expect(findBanned('거북목 치료 스트레칭')).toEqual(expect.arrayContaining(['거북목', '치료']));
    expect(findBanned('하루 5분이면 살 빠지는 다이어트')).toEqual(expect.arrayContaining(['살 빠', '다이어트']));
    expect(findBanned('자세 교정 효과')).toEqual(expect.arrayContaining(['교정', '효과']));
    expect(findBanned('어깨를 천천히 돌려요')).toEqual([]);
    expect(BANNED.length).toBeGreaterThan(10);
  });
  it('동작·루틴 문구와 화면 소스 전체에 금지어가 없고, 하단 고지는 있다', () => {
    const text = [
      ...MOVES.flatMap((m) => [m.name, ...m.desc, m.caution, m.reps ?? '']),
      ...ROUTINES.flatMap((r) => [r.name, r.desc]),
      ...SLOTS.flatMap((s) => [s.label, s.hint]),
    ].join('\n');
    expect(findBanned(text)).toEqual([]);
    const src = join(__dirname, '..');
    const files = ['App.tsx', 'main.tsx', ...readdirSync(__dirname).filter((f) => f.endsWith('.ts') && !f.includes('test') && f !== 'banned.ts').map((f) => `lib/${f}`)];
    for (const f of files) expect(findBanned(readFileSync(join(src, f), 'utf8')), f).toEqual([]);
    expect(findBanned(readFileSync(join(src, '..', 'index.html'), 'utf8'))).toEqual([]);
    expect(NOTICE).toBe('통증이 있으면 멈추고 전문가와 상담하세요. 이 앱은 의료 서비스가 아닙니다.');
    expect(readFileSync(join(src, 'App.tsx'), 'utf8')).toContain('{NOTICE}');
  });
});
