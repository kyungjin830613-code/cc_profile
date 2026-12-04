import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, CAT_IDS } from './categories';
import { HOT_ITEMS, ITEMS, OBJECT_NAMES, relatedItems } from './items';
import { choseong, matchedAlias, pushRecent, searchItems } from './search';
import {
  GROUP_IDS, addDays, dueGroups, emptySettings, groupOfCat, inWindow, nextAnyDay, nextDueDay, nowStatus, parityOf, presetSettings, putOutDay, ruleText, timeText, todayTomorrow, type Settings,
} from './schedule';
import { HOLIDAYS, holidayNotice } from './holidays';
import { decodeSettings, encodeSettings, settingsFromSearch } from './link';
import { TAP_GAP, acceptTap, dailyItem, earnedBadges, emptyData, restore, streak, toggleCheck, weekStamps, type Data } from './store';
import { findBanned } from './banned';
import { catIcon, emptyArt, introArt, logoSvg, stampArt } from './art';
import { cardRows, scheduleText } from './shareImage';

const at = (s: string) => new Date(s); // 로컬 시각
const names = (q: string) => searchItems(q).map((i) => i.name);

describe('품목 사전', () => {
  it('300개 이상, 이름 중복 없음', () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(300);
    expect(new Set(ITEMS.map((i) => i.name)).size).toBe(ITEMS.length);
  });
  it('필수 필드: 분류 유효·단계 2~3개·헷갈림 포인트 한 줄', () => {
    for (const it of ITEMS) {
      expect(CAT_IDS, it.name).toContain(it.cat);
      expect(it.steps.length, it.name).toBeGreaterThanOrEqual(2);
      expect(it.steps.length, it.name).toBeLessThanOrEqual(3);
      expect(it.tip.length, it.name).toBeGreaterThan(3);
      expect(it.tip.length, it.name).toBeLessThanOrEqual(45);
      expect(it.tip, it.name).not.toMatch(/\n/);
      expect(it.name.trim()).toBe(it.name);
    }
  });
  it('분류 12개 모두에 품목이 있고, 다른 이름은 자기 이름과 겹치지 않음', () => {
    expect(CATEGORIES).toHaveLength(12);
    for (const c of CATEGORIES) expect(ITEMS.filter((i) => i.cat === c.id).length, c.id).toBeGreaterThanOrEqual(5);
    for (const it of ITEMS) expect(it.alias, it.name).not.toContain(it.name);
  });
  it('공식 기준 대표 품목 분류 확인', () => {
    const cat = (n: string) => ITEMS.find((i) => i.name === n)?.cat;
    expect(cat('영수증')).toBe('general');
    expect(cat('귤껍질')).toBe('food');
    expect(cat('닭뼈')).toBe('general');
    expect(cat('달걀 껍데기')).toBe('general');
    expect(cat('조개껍데기')).toBe('general');
    expect(cat('티백')).toBe('general');
    expect(cat('우유팩')).toBe('pack');
    expect(cat('종이컵')).toBe('pack');
    expect(cat('깨진 유리')).toBe('general');
    expect(cat('폐건전지')).toBe('special');
    expect(cat('폐형광등')).toBe('special');
    expect(cat('철사 옷걸이')).toBe('can');
    expect(cat('칫솔')).toBe('general');
    expect(ITEMS.find((i) => i.name === '아이스팩')!.tip).toMatch(/물.*젤/);
  });
  it('지역마다 다른 품목 표시와 헷갈리는 품목 칩', () => {
    expect(ITEMS.filter((i) => i.regional).length).toBeGreaterThan(30);
    for (const n of ['커피 찌꺼기', '양파 껍질', '투명 페트병', '알약']) expect(ITEMS.find((i) => i.name === n)!.regional, n).toBe(true);
    expect(HOT_ITEMS.length).toBeGreaterThanOrEqual(20);
  });
  it('용기가 아닌 물건은 물건용 단계(모든 이름이 사전에 있음)', () => {
    for (const n of OBJECT_NAMES) expect(ITEMS.find((i) => i.name === n), n).toBeTruthy();
    expect(ITEMS.find((i) => i.name === '우산')!.steps.join(' ')).not.toMatch(/헹궈/);
    expect(ITEMS.find((i) => i.name === '플라스틱 대야')!.steps.join(' ')).not.toMatch(/찌그러/);
  });
  it('관련 품목: 같은 분류, 자기 자신 없음', () => {
    const it = ITEMS.find((i) => i.name === '닭뼈')!;
    const rel = relatedItems(it);
    expect(rel).toHaveLength(4);
    for (const r of rel) {
      expect(r.cat).toBe(it.cat);
      expect(r.id).not.toBe(it.id);
    }
  });
});

describe('검색', () => {
  it('이름 정확히·앞부분·가운데', () => {
    expect(names('우유팩')[0]).toBe('우유팩');
    expect(names('페트')).toContain('투명 페트병');
    expect(names('껍데기')).toContain('달걀 껍데기');
  });
  it('띄어쓰기 무시', () => {
    expect(names('달걀껍데기')[0]).toBe('달걀 껍데기');
    expect(names('택배 상자')[0]).toBe('택배 상자');
  });
  it('초성 검색', () => {
    expect(choseong('우유팩')).toBe('ㅇㅇㅍ');
    expect(names('ㅇㅇㅍ')).toContain('우유팩');
    expect(names('ㅇㅅㅈ')[0]).toBe('영수증');
    expect(names('ㄷㄱ ㄲㄷㄱ')).toContain('달걀 껍데기');
    expect(names('ㅍㅌ')).toContain('투명 페트병');
  });
  it('다른 이름으로 찾기', () => {
    expect(names('계란껍질')).toContain('달걀 껍데기');
    expect(names('감열지')[0]).toBe('영수증');
    expect(names('박스')).toContain('종이상자');
    expect(names('치킨뼈')[0]).toBe('닭뼈');
    expect(matchedAlias(ITEMS.find((i) => i.name === '닭뼈')!, '치킨뼈')).toBe('치킨뼈');
    expect(matchedAlias(ITEMS.find((i) => i.name === '닭뼈')!, '닭')).toBeNull();
  });
  it('없는 말·빈 말', () => {
    expect(searchItems('')).toEqual([]);
    expect(searchItems('   ')).toEqual([]);
    expect(searchItems('ㅋㅋㅋㅋㅋㅋ')).toEqual([]);
  });
  it('최근 검색: 앞에 쌓고 중복 빼고 8개까지', () => {
    let r: string[] = [];
    for (const w of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']) r = pushRecent(r, w);
    expect(r).toHaveLength(8);
    expect(r[0]).toBe('i');
    r = pushRecent(r, 'e');
    expect(r[0]).toBe('e');
    expect(r.filter((x) => x === 'e')).toHaveLength(1);
    expect(pushRecent(r, '  ')).toBe(r);
  });
});

describe('오늘/내일 계산', () => {
  const apt = presetSettings('apartment', 4); // 재활용 목요일, 일반·음식물 매일
  it('요일: 아파트 목요일 재활용', () => {
    const wed = todayTomorrow(at('2026-12-02T10:00'), apt); // 수
    expect(wed.today.groups).toEqual(['general', 'food']);
    expect(wed.tomorrow.groups).toContain('plastic');
    expect(wed.tomorrow.day).toBe('2026-12-03');
    expect(todayTomorrow(at('2026-12-03T10:00'), apt).today.groups).toHaveLength(8);
  });
  it('일요일과 주 넘김', () => {
    const s = emptySettings();
    s.rules.general.days = [0];
    s.rules.paper.days = [1];
    const sun = todayTomorrow(at('2026-12-06T09:00'), s); // 일
    expect(sun.today.groups).toEqual(['general']);
    expect(sun.tomorrow.day).toBe('2026-12-07');
    expect(sun.tomorrow.groups).toEqual(['paper']);
  });
  it('격주: 한 주 걸러 한 번', () => {
    const s = emptySettings();
    s.rules.glass = { days: [3], biweekly: true, parity: parityOf('2026-12-02') };
    expect(dueGroups(s, '2026-12-02')).toEqual(['glass']);
    expect(dueGroups(s, '2026-12-09')).toEqual([]);
    expect(dueGroups(s, '2026-12-16')).toEqual(['glass']);
    expect(parityOf('2026-11-30')).toBe(parityOf('2026-12-06')); // 월~일 같은 주
    expect(parityOf('2026-12-06')).not.toBe(parityOf('2026-12-07'));
    expect(ruleText(s.rules.glass)).toBe('격주 수');
    expect(nextDueDay(s, '2026-12-03', 'glass')).toBe('2026-12-16');
  });
  it('자정 경계: 배출 시간이 새벽까지면 새벽은 어젯밤으로 친다', () => {
    const s = presetSettings('house', 3);
    s.start = 20;
    s.end = 26; // 저녁 8시 ~ 다음 날 새벽 2시
    expect(putOutDay(at('2026-12-02T01:30'), s)).toBe('2026-12-01');
    expect(putOutDay(at('2026-12-02T02:00'), s)).toBe('2026-12-02');
    expect(putOutDay(at('2026-12-01T23:59'), s)).toBe('2026-12-01');
    expect(inWindow(at('2026-12-02T01:30'), s)).toBe(true);
    expect(inWindow(at('2026-12-02T15:00'), s)).toBe(false);
    expect(timeText(s)).toBe('저녁 8시 ~ 다음 날 새벽 2시');
    const plain = presetSettings('house', 3); // 저녁 6시~밤 12시
    expect(putOutDay(at('2026-12-02T00:10'), plain)).toBe('2026-12-02');
    expect(timeText(plain)).toBe('저녁 6시 ~ 밤 12시');
    expect(timeText(presetSettings('daily'))).toBe('하루 종일');
  });
  it('프리셋 3가지', () => {
    const d = presetSettings('daily');
    for (const g of GROUP_IDS) expect(d.rules[g].days).toHaveLength(7);
    const h = presetSettings('house', 5);
    expect(h.rules.general.days).toEqual([0, 2, 4]);
    expect(h.rules.plastic.days).toEqual([5]);
    expect(groupOfCat('pack')).toBe('paper');
    expect(groupOfCat('special')).toBeNull();
  });
});

describe('연휴 안내', () => {
  it('설·추석 2025~2027 모두 있고 날짜 순서가 맞음', () => {
    expect(HOLIDAYS.filter((h) => h.name.startsWith('설'))).toHaveLength(3);
    expect(HOLIDAYS.filter((h) => h.name.startsWith('추석'))).toHaveLength(3);
    for (const h of HOLIDAYS) expect(h.start <= h.end).toBe(true);
  });
  it('연휴 앞뒤에만 배너', () => {
    expect(holidayNotice('2026-09-25')?.name).toBe('추석 연휴');
    expect(holidayNotice('2026-09-19')?.name).toBe('추석 연휴'); // 5일 전
    expect(holidayNotice('2026-09-18')).toBeNull();
    expect(holidayNotice('2026-09-28')?.name).toBe('추석 연휴'); // 2일 뒤
    expect(holidayNotice('2026-09-29')).toBeNull();
    expect(holidayNotice('2027-02-09')?.name).toBe('설 연휴'); // 대체공휴일
    expect(holidayNotice('2026-12-03')).toBeNull();
  });
});

describe('공유 링크', () => {
  it('인코딩 → 디코딩 그대로', () => {
    const s = presetSettings('house', 3);
    s.rules.glass = { days: [2], biweekly: true, parity: 1 };
    s.rules.styro = { days: [6], biweekly: true, parity: 0 };
    s.start = 20;
    s.end = 26;
    const code = encodeSettings(s);
    expect(code).toMatch(/^1\.20\.26\.[0-9a-z]{16}$/);
    expect(decodeSettings(code)).toEqual(s);
    expect(settingsFromSearch(`?s=${code}`)).toEqual(s);
    expect(encodeURIComponent(code)).toBe(code);
  });
  it('깨진 값은 버림', () => {
    expect(decodeSettings('')).toBeNull();
    expect(decodeSettings('2.0.24.0000000000000000')).toBeNull();
    expect(decodeSettings('1.0.24.zz')).toBeNull();
    expect(decodeSettings('1.0.24.zzzzzzzzzzzzzzzz')).toBeNull();
    expect(decodeSettings('1.20.10.0000000000000000')).toBeNull();
    expect(settingsFromSearch('?x=1')).toBeNull();
  });
});

describe('체크·연속·도장', () => {
  const base = (): Data => ({ ...emptyData(), onboarded: true, settings: presetSettings('house', 3) }); // 일·화·목 + 수
  it('연속 체크: 내놓는 날만 세고 놓치면 끊김', () => {
    // 2026-12: 1(화) 2(수) 3(목) 4(금) 5(토) 6(일)
    let d = base();
    for (const day of ['2026-11-29', '2026-12-01', '2026-12-02', '2026-12-03']) d = toggleCheck(d, day);
    expect(streak(d, '2026-12-03')).toBe(4);
    expect(streak(d, '2026-12-05')).toBe(4); // 금·토는 내놓는 날 아님
    expect(streak(d, '2026-12-06')).toBe(4); // 일요일 당일 아직 안 눌렀어도 이어짐
    expect(streak(d, '2026-12-07')).toBe(0); // 일요일을 놓침
    d = toggleCheck(d, '2026-12-02'); // 수요일 체크 취소 → 끊김
    expect(streak(d, '2026-12-03')).toBe(1);
  });
  it('설정 없으면 0, 체크 토글', () => {
    const d = toggleCheck(emptyData(), '2026-12-01');
    expect(d.checks).toEqual(['2026-12-01']);
    expect(streak(d, '2026-12-01')).toBe(0);
    expect(toggleCheck(d, '2026-12-01').checks).toEqual([]);
  });
  it('주간 도장: 월요일 시작·오늘·앞으로', () => {
    const d = toggleCheck(base(), '2026-12-01');
    const w = weekStamps(d, '2026-12-03');
    expect(w.map((s) => s.day)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(w[1].done).toBe(true);
    expect(w[3].isToday).toBe(true);
    expect(w[4].future).toBe(true);
    expect(w[0].due).toBe(false); // 월요일은 내놓는 날 아님
    expect(w[2].due).toBe(true);
  });
  it('배지는 횟수 기념만', () => {
    expect(earnedBadges(0)).toEqual([]);
    expect(earnedBadges(10).map((b) => b.n)).toEqual([1, 10]);
  });
});

describe('오늘의 헷갈리는 품목', () => {
  it('하루 동안 고정, 다음 날 바뀜, 헷갈리는 품목 중에서', () => {
    const a = dailyItem('2026-12-03');
    expect(dailyItem('2026-12-03')).toBe(a);
    expect(dailyItem('2026-12-04')).not.toBe(a);
    expect(a.hot).toBe(true);
    const seen = new Set(Array.from({ length: HOT_ITEMS.length }, (_, i) => dailyItem(addDays('2026-01-01', i)).id));
    expect(seen.size).toBe(HOT_ITEMS.length);
  });
});

describe('저장 복원', () => {
  it('저장한 값 그대로 돌아옴', () => {
    let d: Data = { ...emptyData(), onboarded: true, settings: presetSettings('apartment', 2), recent: ['우유팩', '닭뼈'] };
    d = toggleCheck(d, '2026-12-01');
    expect(restore(JSON.stringify(d))).toEqual(d);
  });
  it('깨진 값·모르는 값은 버림', () => {
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨짐')).toEqual(emptyData());
    const r = restore(JSON.stringify({ onboarded: true, settings: { rules: { general: { days: [1, 9, 'x', 1] } }, start: 30, end: 2 }, checks: ['2026-12-01', 'bad', 3, '2026-12-01'], recent: ['a', 5] }));
    expect(r.onboarded).toBe(true);
    expect(r.settings!.rules.general.days).toEqual([1]);
    expect(r.settings!.rules.food.days).toEqual([]);
    expect([r.settings!.start, r.settings!.end]).toEqual([0, 24]);
    expect(r.checks).toEqual(['2026-12-01']);
    expect(r.recent).toEqual(['a']);
  });
});

describe('그림·문구 검수', () => {
  it('아이콘·그림에 글자 없음', () => {
    const svgs = [...CAT_IDS.map((c) => catIcon(c)), emptyArt(), introArt(0), introArt(1), introArt(2), stampArt(), logoSvg()];
    for (const s of svgs) {
      expect(s).not.toMatch(/<text/);
      expect(s.startsWith('<svg')).toBe(true);
    }
  });
  it('금지어 검사기', () => {
    expect(findBanned('오늘 점수는')).toEqual(['점수']);
    expect(findBanned('배출 신고를 해요')).toEqual([]);
  });
  it('품목 사전·배출표 글·소스 전체에 금지어 없음', () => {
    for (const it of ITEMS) expect(findBanned([it.name, it.tip, ...it.alias, ...it.steps].join(' ')), it.name).toEqual([]);
    for (const c of CATEGORIES) expect(findBanned([c.label, c.desc, ...c.steps].join(' '))).toEqual([]);
    const s: Settings = presetSettings('house', 3);
    expect(findBanned(scheduleText(s))).toEqual([]);
    expect(cardRows(presetSettings('apartment', 4))[0].label).toBe('매일');
    const dir = join(__dirname, '..');
    const files = ['App.tsx', ...readdirSync(__dirname).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'banned.ts').map((f) => `lib/${f}`)];
    for (const f of files) expect(findBanned(readFileSync(join(dir, f), 'utf8')), f).toEqual([]);
    const html = readFileSync(join(dir, '..', 'index.html'), 'utf8');
    expect(findBanned(html)).toEqual([]);
  });
  it('하단 고지 문구가 화면에 있음', () => {
    const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
    expect(app).toContain('지역마다 배출 기준이 다를 수 있어요. 정확한 기준은 거주지 구청·관리사무소 안내를 따르세요.');
  });
});

describe('독립 QA에서 고친 것 (2026-12-04)', () => {
  it('쉬는 날에는 배출 시간 안이어도 "지금 내놓을 수 있어요"가 아님', () => {
    const s = presetSettings('house', 4); // 일·화·목 + 재활용 목, 저녁 6시~밤 12시
    expect(nowStatus(at('2026-12-02T19:10:00'), s)).toBe('rest'); // 수요일
    expect(nowStatus(at('2026-12-03T19:10:00'), s)).toBe('open'); // 목요일 배출 시간 안
    expect(nowStatus(at('2026-12-03T10:00:00'), s)).toBe('closed'); // 목요일 배출 시간 전
    expect(nextAnyDay(s, '2026-12-02')).toBe('2026-12-03');
    expect(nextAnyDay(emptySettings(), '2026-12-02')).toBeNull();
  });
  it('자정 넘는 배출 시간: 새벽 1시는 어젯밤 배출일 기준', () => {
    const s = presetSettings('house', 4);
    s.start = 20;
    s.end = 26;
    expect(nowStatus(at('2026-12-04T01:00:00'), s)).toBe('open'); // 금 새벽 = 목 배출
    expect(nowStatus(at('2026-12-05T01:00:00'), s)).toBe('rest'); // 토 새벽 = 금(쉬는 날)
  });
  it('"내놓았어요" 연타는 두 번째를 무시(도장이 바로 취소되지 않음)', () => {
    expect(acceptTap(0, 10_000)).toBe(true);
    expect(acceptTap(10_000, 10_000 + 200)).toBe(false);
    expect(acceptTap(10_000, 10_000 + TAP_GAP)).toBe(true);
  });
  it('요일이 하나도 없는 저장값은 "아직 안 정함"으로 복원', () => {
    const r = restore(JSON.stringify({ onboarded: true, settings: { rules: { general: { days: [9, -1, 'a'] } }, start: 50, end: 2 } }));
    expect(r.onboarded).toBe(true);
    expect(r.settings).toBeNull();
  });
  it('요일이 하나도 없는 링크·짝/홀만 있는 값은 거절', () => {
    expect(decodeSettings(encodeSettings(emptySettings()))).toBeNull();
    expect(decodeSettings('1.0.24.' + '75'.repeat(8))).toBeNull(); // 7*36+5 = 257: 격주 없이 짝/홀만
  });
  it('프리셋은 예시 요일로 표시', () => {
    const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
    expect(app).toContain('예시 요일이에요. 우리 동네·아파트 요일로 바꿔 주세요.');
    expect(app).toContain("preset && preset !== 'daily'");
  });
  it('연휴 날짜는 PRD 출처(관공서 공휴일 규정)와 같음', () => {
    expect(HOLIDAYS.map((h) => `${h.start}~${h.end}`)).toEqual([
      '2025-01-28~2025-01-30', '2025-10-05~2025-10-08', '2026-02-16~2026-02-18', '2026-09-24~2026-09-26', '2027-02-06~2027-02-09', '2027-09-14~2027-09-16',
    ]);
  });
});
