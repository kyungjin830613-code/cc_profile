import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SPARKS, dailySpark } from './sparks';
import { COMFORTS, COMFORT_TITLE, pickComfort } from './comforts';
import { HOTLINES, isRisky, normalize } from './safety';
import { MAX_WORRY, checkWorry, clampWorry, worryLength } from './worry';
import { ENDING_MS, IDLE, TIMER_MINUTES, remainText, timerDim, timerReducer, type TimerState } from './timer';
import { THEMES, isUnlocked, nextTheme, unlockedThemes } from './themes';
import { DEFAULT_SOUND, activeTheme, addBurn, addLog, addMinutes, emptyData, litDayCount, restore, serialize, streak, totals, weekStamps, type Data } from './store';
import { BANNED, findBanned } from './banned';
import { INTRO, NOTICE } from './copy';
import { addDays } from './dates';
import { LIMITS, MAX_PARTICLES, seeded } from './fire';
import { cardMessage, cardTitle, wrapText } from './shareImage';
import { logoSvg, introArt, themeArt, icons } from './art';

const TODAY = '2026-12-03'; // 목요일

describe('오늘의 불씨', () => {
  it('120개 이상, 중복 없음, 한 문장씩 짧게', () => {
    expect(SPARKS.length).toBeGreaterThanOrEqual(120);
    expect(new Set(SPARKS).size).toBe(SPARKS.length);
    for (const s of SPARKS) {
      expect(s.trim()).toBe(s);
      expect(s.length).toBeGreaterThan(5);
      expect(s.length).toBeLessThanOrEqual(40);
    }
  });
  it('날짜로 고정: 같은 날은 같은 문장, 이웃한 날은 다른 문장', () => {
    expect(dailySpark(TODAY)).toBe(dailySpark(TODAY));
    for (let i = 0; i < 60; i++) {
      const d = addDays(TODAY, i);
      expect(dailySpark(d)).not.toBe(dailySpark(addDays(d, 1)));
    }
  });
  it('한 바퀴(문장 수만큼의 날) 동안 모든 문장이 한 번씩 나온다', () => {
    const seen = new Set<string>();
    for (let i = 0; i < SPARKS.length; i++) seen.add(dailySpark(addDays('2027-01-01', i)));
    expect(seen.size).toBe(SPARKS.length);
  });
});

describe('위로 문구', () => {
  it('60개 이상, 중복 없음', () => {
    expect(COMFORTS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(COMFORTS).size).toBe(COMFORTS.length);
    expect(COMFORT_TITLE).toBe('조금 가벼워졌길');
  });
  it('날짜·순번으로 고르고, 바로 앞 문장은 피한다', () => {
    const a = pickComfort(TODAY, 1, 0);
    expect(COMFORTS).toContain(a);
    expect(pickComfort(TODAY, 1, 0)).toBe(a);
    expect(pickComfort(TODAY, 1, 0, a)).not.toBe(a);
    const many = new Set(Array.from({ length: 10 }, (_, i) => pickComfort(TODAY, i)));
    expect(many.size).toBeGreaterThan(5);
  });
});

describe('걱정 쪽지', () => {
  it('40자 제한(한글·이모지 한 글자 = 1), 줄바꿈은 한 줄로', () => {
    expect(MAX_WORRY).toBe(40);
    const long = '가'.repeat(55);
    expect(worryLength(clampWorry(long))).toBe(40);
    expect(worryLength(clampWorry('🔥'.repeat(45)))).toBe(40);
    expect(clampWorry('첫 줄\n둘째 줄')).toBe('첫 줄 둘째 줄');
  });
  it('빈 글은 못 넣고, 보통 걱정은 태운다', () => {
    expect(checkWorry('   ')).toBe('empty');
    expect(checkWorry('내일 발표가 자꾸 신경 쓰여요')).toBe('ok');
  });
  it('걱정은 기본으로 저장하지 않는다: 태운 뒤 저장 값에 글이 없다', () => {
    const secret = '팀장님께 혼날까 봐 걱정돼요';
    let d = emptyData();
    expect(checkWorry(secret)).toBe('ok');
    d = addBurn(d, TODAY);
    const raw = serialize(d);
    expect(raw).not.toContain('팀장');
    expect(raw).not.toContain('걱정돼요');
    expect(d.days[TODAY].worries).toBe(1);
    // addBurn은 글을 받을 자리조차 없다
    expect(addBurn.length).toBe(2);
  });
  it('개수 세기를 끄면 개수도 남기지 않고 불 피운 날만 표시', () => {
    const d = addBurn({ ...emptyData(), countWorries: false }, TODAY);
    expect(d.days[TODAY].worries).toBe(0);
    expect(litDayCount(d)).toBe(1);
  });
});

describe('위험 신호 감지', () => {
  it('자해·죽음을 바라는 말은 잡는다(띄어쓰기·문장부호 무시)', () => {
    for (const t of ['요즘 그냥 죽고 싶어', '죽 고 싶 다...', '자살 생각이 자꾸 나요', '자해하고 싶어요', '다 사라지고 싶다', '살기 싫어', '더는 살고 싶지 않아', '내가 없어지면 다들 편할 텐데', '극단적 선택을 생각했어', '차라리 죽는 게 나을 것 같아', '목숨을 끊고 싶다']) {
      expect(isRisky(t), t).toBe(true);
      expect(checkWorry(t), t).toBe('risky');
    }
  });
  it('관용 표현과 다른 뜻 낱말은 잡지 않는다(오탐 최소)', () => {
    for (const t of ['배불러 죽겠다', '힘들어 죽겠어', '웃겨 죽는 줄 알았네', '마감 때문에 죽을 맛이야', '추워 죽을 것 같아', '어제 축구에서 자살골 넣었어', '자해공갈단 뉴스 봤어', '유서 깊은 동네로 이사', '시험 끝내고 싶다', '사라진 지갑 때문에 속상해']) {
      expect(isRisky(t), t).toBe(false);
    }
  });
  it('정규화: 한글·영문·숫자만 남긴다', () => {
    expect(normalize('죽 고-싶.다!!')).toBe('죽고싶다');
  });
  it('상담 전화 번호: 109, 1577-0199', () => {
    expect(HOTLINES.map((h) => h.number)).toEqual(['109', '1577-0199']);
    expect(HOTLINES.every((h) => /^\d+$/.test(h.tel))).toBe(true);
  });
});

describe('기록: 연속·주간 도장·누적', () => {
  const lit = (days: string[]) => days.reduce((d, day) => addLog(d, day), emptyData());
  it('연속 일수: 오늘 안 피웠으면 어제까지 센다', () => {
    const d = lit(['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(streak(d, TODAY)).toBe(3);
    expect(streak(addLog(d, TODAY), TODAY)).toBe(4);
  });
  it('하루라도 빠지면 끊긴다', () => {
    const d = lit(['2026-11-28', '2026-11-29', '2026-12-01', '2026-12-02']);
    expect(streak(d, TODAY)).toBe(2);
    expect(streak(lit(['2026-11-30']), TODAY)).toBe(0);
  });
  it('이번 주 도장: 월요일부터 7칸, 오늘·미래 표시', () => {
    const w = weekStamps(lit(['2026-11-30', '2026-12-02', '2026-11-29']), TODAY);
    expect(w.map((s) => s.day)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(w.map((s) => s.lit)).toEqual([true, false, true, false, false, false, false]);
    expect(w[3].isToday).toBe(true);
    expect(w[4].future).toBe(true);
    // 일요일은 그 주의 마지막 칸
    expect(weekStamps(emptyData(), '2026-12-06')[6].isToday).toBe(true);
  });
  it('누적: 장작·걱정·불멍 분', () => {
    let d = addLog(addLog(emptyData(), TODAY), TODAY);
    d = addBurn(d, TODAY);
    d = addMinutes(d, '2026-12-02', 5);
    expect(totals(d)).toEqual({ logs: 2, worries: 1, minutes: 5, days: 2 });
  });
});

describe('배경 테마 해금', () => {
  it('불 피운 날 7·14·21일에 하나씩 열린다(금전·포인트 없음)', () => {
    expect(THEMES.map((t) => t.need)).toEqual([0, 7, 14, 21]);
    expect(unlockedThemes(0)).toEqual(['night']);
    expect(unlockedThemes(6)).toEqual(['night']);
    expect(unlockedThemes(7)).toEqual(['night', 'sea']);
    expect(unlockedThemes(21)).toHaveLength(4);
    expect(nextTheme(8)?.id).toBe('snow');
    expect(nextTheme(30)).toBeNull();
    expect(isUnlocked('forest', 20)).toBe(false);
  });
  it('고른 배경이 아직 안 열렸으면 기본 배경으로 보인다', () => {
    const days: Record<string, { logs: number; worries: number; minutes: number }> = {};
    for (let i = 0; i < 7; i++) days[addDays(TODAY, -i)] = { logs: 1, worries: 0, minutes: 0 };
    expect(activeTheme({ ...emptyData(), theme: 'sea' })).toBe('night');
    expect(activeTheme({ ...emptyData(), theme: 'sea', days })).toBe('sea');
  });
});

describe('불멍 타이머 상태', () => {
  const t0 = 1_000_000;
  it('idle → running → ending → done → idle', () => {
    let s: TimerState = IDLE;
    s = timerReducer(s, { type: 'start', minutes: 3, now: t0 });
    expect(s).toEqual({ phase: 'running', minutes: 3, endsAt: t0 + 180_000 });
    expect(remainText(s, t0 + 1000)).toBe('2:59');
    s = timerReducer(s, { type: 'tick', now: t0 + 179_999 });
    expect(s.phase).toBe('running');
    s = timerReducer(s, { type: 'tick', now: t0 + 180_000 });
    expect(s.phase).toBe('ending');
    expect(timerDim(s)).toBeLessThan(0.3);
    s = timerReducer(s, { type: 'tick', now: t0 + 180_000 + ENDING_MS });
    expect(s).toEqual({ phase: 'done', minutes: 3 });
    s = timerReducer(s, { type: 'dismiss' });
    expect(s).toBe(IDLE);
    expect(timerDim(s)).toBe(1);
  });
  it('1·3·5·10분만, 도는 중엔 새로 시작 안 함, 그만하기, 오래 꺼 뒀다 오면 바로 끝', () => {
    expect([...TIMER_MINUTES]).toEqual([1, 3, 5, 10]);
    expect(timerReducer(IDLE, { type: 'start', minutes: 7, now: t0 })).toBe(IDLE);
    const r = timerReducer(IDLE, { type: 'start', minutes: 1, now: t0 });
    expect(timerReducer(r, { type: 'start', minutes: 10, now: t0 + 5 })).toBe(r);
    expect(timerReducer(r, { type: 'cancel' })).toBe(IDLE);
    expect(timerReducer(r, { type: 'dismiss' })).toBe(r);
    expect(timerReducer(r, { type: 'tick', now: t0 + 60_000 + ENDING_MS + 1 }).phase).toBe('done');
  });
});

describe('저장·복원·소리', () => {
  it('저장한 값을 그대로 복원', () => {
    let d: Data = { ...emptyData(), onboarded: true, theme: 'snow', countWorries: false, sound: { wind: true, crickets: true, volume: 0.3 } };
    d = addLog(d, TODAY);
    expect(restore(serialize(d))).toEqual(d);
  });
  it('깨진 값·모르는 값은 버린다(모르는 칸의 글은 가져오지 않음)', () => {
    expect(restore('{깨짐')).toEqual(emptyData());
    expect(restore(null)).toEqual(emptyData());
    const r = restore(JSON.stringify({ onboarded: 'yes', theme: 'moon', days: { 'not-a-day': { logs: 3 }, [TODAY]: { logs: -2, worries: 'x', minutes: 4.7, text: '비밀 걱정' } }, worryText: '비밀 걱정', sound: { volume: 9 } }));
    expect(r.onboarded).toBe(false);
    expect(r.theme).toBe('night');
    expect(r.days).toEqual({ [TODAY]: { logs: 0, worries: 0, minutes: 4 } });
    expect(serialize(r)).not.toContain('비밀');
    expect(r.sound.volume).toBe(DEFAULT_SOUND.volume);
  });
  it('소리는 기본 꺼짐: 바람·귀뚜라미도 꺼진 채, 저장 값에 "켜짐" 칸이 없다', () => {
    const d = emptyData();
    expect(d.sound).toEqual({ wind: false, crickets: false, volume: 0.6 });
    expect('on' in d.sound).toBe(false);
    expect(serialize(d)).not.toMatch(/"on"/);
  });
});

describe('불꽃 성능 기준', () => {
  it('입자 수 상한이 있고, 같은 씨앗이면 같은 수열', () => {
    expect(MAX_PARTICLES).toBe(Object.values(LIMITS).reduce((a, b) => a + b, 0));
    expect(MAX_PARTICLES).toBeLessThanOrEqual(900);
    const a = seeded(42);
    const b = seeded(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('화면에서 requestAnimationFrame을 정리하고, 안 보이면 멈춘다(소스 검사)', () => {
    const src = readFileSync(join(__dirname, 'fire.ts'), 'utf8');
    expect(src).toContain('cancelAnimationFrame');
    expect(src).toContain("removeEventListener('visibilitychange'");
    expect(src).toContain("visibilityState === 'hidden'");
  });
});

describe('공유 카드', () => {
  it('카드 제목·글에 걱정 내용이 들어갈 자리가 없다', () => {
    expect(cardTitle(2)).toBe('오늘 걱정 2개를 태웠어요');
    expect(cardTitle(0)).toBe('오늘 모닥불 앞에서 쉬어 갔어요');
    const m = cardMessage({ worries: 1, spark: SPARKS[0] });
    expect(m).toContain(SPARKS[0]);
    expect(m).toContain('1개');
  });
  it('긴 문장 줄바꿈', () => {
    const lines = wrapText((s) => s.length * 10, '하나 둘 셋 넷 다섯 여섯 일곱', 60);
    expect(lines.every((l) => l.length * 10 <= 60)).toBe(true);
    expect(lines.join(' ')).toBe('하나 둘 셋 넷 다섯 여섯 일곱');
  });
});

describe('검수 주의: 금지어·종교 색·치료 주장', () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|css)$/.test(f) && !/banned\.ts$|\.test\.ts$/.test(f)) files.push(p);
    }
  };
  walk(join(__dirname, '..'));
  it('문구 목록(불씨·위로·안내·고지)에 금지어 없음', () => {
    for (const t of [...SPARKS, ...COMFORTS, NOTICE, ...INTRO.flatMap((i) => [i.title, i.body]), ...THEMES.flatMap((t) => [t.label, t.desc])]) expect(findBanned(t), t).toEqual([]);
  });
  it('화면 소스 전체에 금지어 없음("우울 치료"·"불안 해소 효과" 같은 말 포함)', () => {
    expect(files.length).toBeGreaterThan(8);
    expect(BANNED).toEqual(expect.arrayContaining(['치료', '효과', '불안 해소', '점수', '순위', '기도해']));
    for (const f of files) expect(findBanned(readFileSync(f, 'utf8')), f).toEqual([]);
  });
  it('금지어 검사 자체가 동작한다', () => {
    expect(findBanned('우울 치료에 좋아요')).toContain('치료');
    expect(findBanned('불안 해소 효과')).toEqual(expect.arrayContaining(['효과', '불안 해소']));
  });
  it('하단 고지 문구', () => {
    expect(NOTICE).toBe('이 앱은 마음을 쉬어 가는 공간이에요. 힘든 마음이 계속되면 전문가와 이야기해 주세요.');
    expect(readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8')).toContain('{NOTICE}');
  });
  it('그림에는 글자가 없다(<text> 없음)', () => {
    for (const s of [logoSvg(), introArt(0), introArt(1), introArt(2), ...THEMES.map((t) => themeArt(t.id)), ...Object.values(icons)]) expect(s).not.toMatch(/<text/);
  });
});
