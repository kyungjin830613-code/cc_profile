import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ADD_OFFSETS,
  MOVE_IN_ID,
  TEMPLATES,
  TITLE_MAX,
  applies,
  buildItems,
  cleanTitle,
  groupByDay,
  hiddenTemplates,
  moveInAlert,
  phaseBig,
  phaseLine,
  phaseOf,
  progressOf,
  shareMessage,
  todayPlan,
  type House,
  type Pack,
  type Profile,
  type Tenure,
} from './checklist';
import { addDays, dLabel, daysBetween, isDay, kstDay, msToMidnight, prettyDay, weekdayKo } from './dates';
import { CUSTOM_MAX, emptyData, newCustomId, restore, serialize } from './store';

const P = (o: Partial<Profile> = {}): Profile => ({ moveDate: '2027-02-27', house: 'apt', pack: 'full', tenure: 'lease', ...o });
const ALL: Profile[] = [];
for (const house of ['oneroom', 'apt'] as House[]) for (const pack of ['full', 'half', 'basic'] as Pack[]) for (const tenure of ['lease', 'own'] as Tenure[]) ALL.push(P({ house, pack, tenure }));
const ids = (p: Profile) => buildItems(p, []).map((i) => i.id);

describe('날짜(KST)', () => {
  it('UTC 15:00은 한국 다음 날', () => {
    expect(kstDay(Date.UTC(2026, 11, 3, 14, 59))).toBe('2026-12-03');
    expect(kstDay(Date.UTC(2026, 11, 3, 15, 0))).toBe('2026-12-04');
  });
  it('자정까지 남은 시간', () => {
    expect(msToMidnight(Date.UTC(2026, 11, 3, 14, 59, 0))).toBe(60_000);
  });
  it('날짜 더하기: 월·해 넘김, 윤년', () => {
    expect(addDays('2027-01-15', -30)).toBe('2026-12-16');
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
    expect(addDays('2028-02-27', 2)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('날 수·요일·표시', () => {
    expect(daysBetween('2026-12-04', '2027-02-27')).toBe(85);
    expect(weekdayKo('2027-02-27')).toBe('토');
    expect(prettyDay('2027-03-01')).toBe('3월 1일(월)');
    expect([dLabel(-7), dLabel(0), dLabel(3)]).toEqual(['D-7', 'D-Day', 'D+3']);
  });
  it('있는 날짜만', () => {
    expect(isDay('2027-02-28')).toBe(true);
    expect(isDay('2027-02-29')).toBe(false);
    expect(isDay('2027-13-01')).toBe(false);
    expect(isDay('27-02-01')).toBe(false);
    expect(isDay(20270201)).toBe(false);
  });
});

describe('맞춤 체크리스트', () => {
  it('기본 할 일 id가 겹치지 않음', () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });
  it('모든 형태(2×3×2=12)에서 20개 이상, D-30~D+14 안', () => {
    for (const p of ALL) {
      const it = buildItems(p, []);
      expect(it.length).toBeGreaterThanOrEqual(20);
      for (const i of it) {
        expect(i.offset).toBeGreaterThanOrEqual(-30);
        expect(i.offset).toBeLessThanOrEqual(14);
        expect(i.due).toBe(addDays(p.moveDate, i.offset));
      }
    }
  });
  it('날짜 순으로 정렬', () => {
    const it = buildItems(P(), [{ id: 'c-1', title: '커튼 길이 재기', offset: -7 }]);
    for (let k = 1; k < it.length; k++) expect(it[k].offset).toBeGreaterThanOrEqual(it[k - 1].offset);
    const d7 = it.filter((i) => i.offset === -7);
    expect(d7[d7.length - 1].id).toBe('c-1');
  });
  it('전입신고는 모든 형태에 있음', () => {
    for (const p of ALL) expect(ids(p)).toContain(MOVE_IN_ID);
  });
  it('전월세만: 확정일자·임대차 신고·보증금', () => {
    expect(ids(P({ tenure: 'lease' }))).toEqual(expect.arrayContaining(['fixed-date', 'lease-report', 'deposit-plan', 'deposit-get']));
    for (const x of ['fixed-date', 'lease-report', 'deposit-plan', 'deposit-get', 'registry']) expect(ids(P({ tenure: 'own' }))).not.toContain(x);
  });
  it('자가만: 취득세·잔금 일정', () => {
    expect(ids(P({ tenure: 'own' }))).toEqual(expect.arrayContaining(['acq-tax', 'balance-plan']));
    expect(ids(P({ tenure: 'lease' }))).not.toContain('acq-tax');
  });
  it('아파트만: 엘리베이터·관리비·차량 등록, 장기수선충당금은 아파트+전월세', () => {
    expect(ids(P({ house: 'apt' }))).toEqual(expect.arrayContaining(['elevator', 'fee-settle', 'car-reg', 'ltrf']));
    expect(ids(P({ house: 'oneroom' }))).not.toContain('elevator');
    expect(ids(P({ house: 'oneroom' }))).toContain('parking');
    expect(ids(P({ house: 'apt', tenure: 'own' }))).not.toContain('ltrf');
    expect(ids(P({ house: 'oneroom', tenure: 'lease' }))).not.toContain('ltrf');
  });
  it('이사 방법별 할 일', () => {
    expect(ids(P({ pack: 'full' }))).toContain('pack-full');
    expect(ids(P({ pack: 'full' }))).not.toContain('packing');
    expect(ids(P({ pack: 'half' }))).toEqual(expect.arrayContaining(['pack-half', 'packing']));
    expect(ids(P({ pack: 'basic' }))).toEqual(expect.arrayContaining(['pack-basic', 'packing']));
    expect(ids(P({ pack: 'basic' }))).not.toContain('pack-full');
  });
  it('applies: 조건 없는 일은 늘 포함', () => {
    expect(applies({ id: 'x', title: 'x', offset: 0 }, { house: 'oneroom', pack: 'basic', tenure: 'own' })).toBe(true);
  });
  it('숨긴 일은 빠지고, 지금 형태에 해당하는 것만 다시 보기 목록에', () => {
    const p = P({ tenure: 'own' });
    expect(ids({ ...p })).toContain('quote');
    expect(buildItems(p, [], ['quote']).map((i) => i.id)).not.toContain('quote');
    expect(hiddenTemplates(p, ['quote', 'fixed-date']).map((t) => t.id)).toEqual(['quote']);
  });
});

describe('법·제도 문구(확인한 사실만)', () => {
  const laws = TEMPLATES.filter((t) => t.law);
  it('근거가 있는 일은 출처 2곳 이상', () => {
    expect(laws.length).toBeGreaterThanOrEqual(6);
    for (const t of laws) expect(t.law!.sources.length).toBeGreaterThanOrEqual(2);
  });
  it('기한·과태료·법 조문 말은 근거가 있는 일에만', () => {
    const risky = /과태료|기한|이내|법\s?제|제\d+조|의무|벌금|가산세/;
    for (const t of TEMPLATES.filter((x) => !x.law)) {
      expect(`${t.title} ${t.note ?? ''}`, t.id).not.toMatch(risky);
    }
  });
  it('확인한 숫자 그대로: 전입신고 14일·5만 원, 임대차 신고 30일·6천만 원·30만 원, 취득세 60일', () => {
    const t = (id: string) => TEMPLATES.find((x) => x.id === id)!.law!.text;
    expect(t(MOVE_IN_ID)).toMatch(/14일 이내/);
    expect(t(MOVE_IN_ID)).toMatch(/5만 원 이하 과태료/);
    expect(t(MOVE_IN_ID)).toMatch(/주민등록법 제16조/);
    expect(t('lease-report')).toMatch(/6천만 원/);
    expect(t('lease-report')).toMatch(/30만 원/);
    expect(t('lease-report')).toMatch(/30일 이내/);
    expect(t('lease-report')).not.toMatch(/\d+만 원 이하 과태료|최대/);
    expect(t('acq-tax')).toMatch(/60일 이내/);
    expect(t('fixed-date')).toMatch(/다음 날 0시/);
  });
  it('우편물 전송은 요금 말을 하지 않음(지역별로 달라 앱에 안 씀)', () => {
    const m = TEMPLATES.find((x) => x.id === 'mail')!;
    expect(`${m.note} ${m.law!.text}`).not.toMatch(/원|무료/);
  });
});

describe('오늘 할 일', () => {
  const p = P({ moveDate: '2027-02-27' });
  const items = buildItems(p, []);
  it('이사 30일 전: 오늘 할 일이 D-30 묶음', () => {
    const t = todayPlan(items, {}, '2027-01-28');
    expect(t.late).toEqual([]);
    expect(t.today.length).toBeGreaterThan(0);
    expect(t.today.every((i) => i.offset === -30)).toBe(true);
  });
  it('오늘 할 일이 없으면 다음 묶음', () => {
    const t = todayPlan(items, Object.fromEntries(items.filter((i) => i.offset <= -30).map((i) => [i.id, '2027-01-28'])), '2027-01-29');
    expect(t.today).toEqual([]);
    expect(t.next.length).toBeGreaterThan(0);
    expect(t.next.every((i) => i.offset === -25)).toBe(true);
  });
  it('늦게 시작하면 지난 일은 밀린 일', () => {
    const t = todayPlan(items, {}, '2027-02-20');
    expect(t.late.length).toBeGreaterThan(5);
    expect(t.late.every((i) => i.due < '2027-02-20')).toBe(true);
    expect(t.today.every((i) => i.offset === -7)).toBe(true);
  });
  it('체크한 일은 빠짐', () => {
    const t = todayPlan(items, { quote: '2027-01-28' }, '2027-01-28');
    expect(t.today.map((i) => i.id)).not.toContain('quote');
  });
  it('다 하면 셋 다 비어 있음', () => {
    const all = Object.fromEntries(items.map((i) => [i.id, '2027-03-01']));
    expect(todayPlan(items, all, '2027-03-01')).toEqual({ late: [], today: [], next: [] });
  });
});

describe('D-day·진행률·전입신고 알림', () => {
  it('이사 전·당일·후', () => {
    expect(phaseOf('2027-02-27', '2026-12-04')).toEqual({ kind: 'before', left: 85 });
    expect(phaseBig(phaseOf('2027-02-27', '2027-02-27'))).toBe('D-Day');
    expect(phaseOf('2027-02-27', '2027-03-02')).toEqual({ kind: 'after', nth: 3 });
    expect(phaseLine({ kind: 'before', left: 1 })).toBe('내일 이사해요');
    expect(phaseLine({ kind: 'before', left: 12 })).toBe('이사까지 12일 남았어요');
    expect(phaseLine({ kind: 'after', nth: 3 })).toBe('이사한 지 3일 지났어요');
    expect(phaseBig({ kind: 'after', nth: 3 })).toBe('D+3');
  });
  it('진행률(반올림), 빈 목록 0%', () => {
    const items = buildItems(P(), []);
    const done = Object.fromEntries(items.slice(0, 10).map((i) => [i.id, '2027-01-01']));
    const pr = progressOf(items, done);
    expect(pr.done).toBe(10);
    expect(pr.pct).toBe(Math.round((10 / items.length) * 100));
    expect(progressOf([], {})).toEqual({ done: 0, total: 0, pct: 0 });
  });
  it('전입신고 알림: 이사 전엔 없음, 당일부터, 14일 넘으면 over, 하면 사라짐', () => {
    const p = P();
    const items = buildItems(p, []);
    expect(moveInAlert(items, {}, p.moveDate, '2027-02-26')).toBeNull();
    expect(moveInAlert(items, {}, p.moveDate, '2027-02-27')).toEqual({ nth: 0, over: false });
    expect(moveInAlert(items, {}, p.moveDate, addDays(p.moveDate, 14))).toEqual({ nth: 14, over: false });
    expect(moveInAlert(items, {}, p.moveDate, addDays(p.moveDate, 15))).toEqual({ nth: 15, over: true });
    expect(moveInAlert(items, { [MOVE_IN_ID]: '2027-02-27' }, p.moveDate, '2027-03-01')).toBeNull();
    expect(moveInAlert(buildItems(p, [], [MOVE_IN_ID]), {}, p.moveDate, '2027-03-01')).toBeNull();
  });
  it('날짜별 묶음', () => {
    const g = groupByDay(buildItems(P(), []));
    expect(g[0].offset).toBe(-30);
    expect(new Set(g.map((x) => x.offset)).size).toBe(g.length);
  });
});

describe('공유 글', () => {
  it('진행률과 D-day만, 주소·할 일 내용 없음', () => {
    const msg = shareMessage({ done: 14, total: 30, pct: 47 }, { kind: 'before', left: 12 }, 'https://example.test/x');
    expect(msg).toContain('이사 D-12');
    expect(msg).toContain('47%');
    expect(msg).toContain('30개 중 14개');
    expect(msg).not.toMatch(/주소|동|호|전입신고|보증금/);
  });
  it('다 끝냈을 때·이사 후', () => {
    expect(shareMessage({ done: 3, total: 3, pct: 100 }, { kind: 'day' }, '')).toContain('오늘 이사 날, 이사 준비 다 끝냈어요!');
    expect(shareMessage({ done: 1, total: 3, pct: 33 }, { kind: 'after', nth: 2 }, '')).toContain('이사 D+2');
  });
});

describe('할 일 추가', () => {
  it('글 다듬기: 줄바꿈·제어·방향 문자 제거, 24자', () => {
    expect(cleanTitle('  커튼\n길이   재기 ')).toBe('커튼 길이 재기');
    expect(cleanTitle('a‮b\u0007c')).toBe('a b c');
    expect(Array.from(cleanTitle('가'.repeat(40))).length).toBe(TITLE_MAX);
    expect(cleanTitle('   ')).toBe('');
  });
  it('고를 수 있는 날은 -30~30 안', () => {
    for (const o of ADD_OFFSETS) expect(Math.abs(o)).toBeLessThanOrEqual(30);
  });
  it('id는 c-로 시작', () => {
    expect(newCustomId(1_800_000_000_000, 0.5)).toMatch(/^c-[0-9a-z]+-[0-9a-z]+$/);
  });
});

describe('저장·복원', () => {
  it('왕복', () => {
    const d = { ...emptyData(), profile: P(), done: { quote: '2027-01-28' }, custom: [{ id: 'c-a', title: '커튼 재기', offset: -7 }], hidden: ['parking'] };
    expect(restore(serialize(d))).toEqual(d);
  });
  it('깨진 값·모르는 값은 버림', () => {
    expect(restore('{oops')).toEqual(emptyData());
    expect(restore(JSON.stringify({ v: 2 }))).toEqual(emptyData());
    const r = restore(
      JSON.stringify({
        v: 1,
        profile: { moveDate: '2027-02-30', house: 'apt', pack: 'full', tenure: 'lease' },
        done: { quote: 'yesterday', 'no-such': '2027-01-01', 'c-a': '2027-01-01', 'c-gone': '2027-01-01' },
        custom: [{ id: 'c-a', title: ' 커튼\n재기 ', offset: -7 }, { id: 'c-a', title: '중복', offset: 0 }, { id: 'x', title: 'id 이상', offset: 0 }, { id: 'c-b', title: '범위 밖', offset: 99 }, { id: 'c-c', title: '', offset: 0 }],
        hidden: ['quote', 'quote', 'nope', 3],
      }),
    );
    expect(r.profile).toBeNull();
    expect(r.custom).toEqual([{ id: 'c-a', title: '커튼 재기', offset: -7 }]);
    expect(r.done).toEqual({ 'c-a': '2027-01-01' });
    expect(r.hidden).toEqual(['quote']);
  });
  it('형태 값이 이상하면 프로필 버림', () => {
    expect(restore(JSON.stringify({ v: 1, profile: { moveDate: '2027-02-27', house: 'castle', pack: 'full', tenure: 'lease' } })).profile).toBeNull();
  });
  it(`직접 추가는 ${CUSTOM_MAX}개까지 복원`, () => {
    const custom = Array.from({ length: 80 }, (_, i) => ({ id: `c-${i}`, title: `일 ${i}`, offset: 0 }));
    expect(restore(JSON.stringify({ v: 1, custom })).custom.length).toBe(CUSTOM_MAX);
  });
});

describe('소스 검사', () => {
  const src: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) {
        if (f !== '_preview') walk(p);
      } else if (/\.(tsx?|css)$/.test(f) && !f.endsWith('.test.ts')) src.push(readFileSync(p, 'utf8'));
    }
  };
  walk(join(__dirname, '..'));
  const all = src.join('\n');
  it('서버 전송 없음(fetch는 공유 이미지 data URL용 외 없음)', () => {
    expect(all).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon|axios/);
    expect(all).not.toMatch(/fetch\(\s*['"`]http/);
  });
  it('광고·결제·로그인 없음', () => {
    expect(all).not.toMatch(/GoogleAdMob|loadAdMobInterstitialAd|showAdMob|IAP|checkoutPayment|appLogin/);
  });
  it('주소를 묻지 않음(주소 입력 칸 없음)', () => {
    expect(all).not.toMatch(/label="[^"]*주소/);
  });
});
