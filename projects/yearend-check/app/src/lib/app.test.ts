import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { daysBetween, kstDay, msToMidnight } from './dates';
import { WON_MAX, digitsOnly, parseWon, withCommas, won, wonKo } from './money';
import { ITEM_IDS, RULE_YEAR, focusYear, itemsFor, phaseLine, phaseOf, progress, progressLine, rulesOutdated, toggle } from './checklist';
import { EXAMPLE, RATES, SPLIT_OVER, checkInputs, compare, looksLikeYear, sameTaxLine, settleWord } from './withholding';
import { CARD_EXAMPLE, cardBar, cardResult, threshold } from './card';
import { BACKUP_KEY, STORE_KEY, emptyData, isItemId, restore, serialize } from './store';
import { CARD_H, LIST_TOP, ROW_H, cardTexts, shareMessage } from './shareCard';

const items = itemsFor(2026);

describe('KST 날짜', () => {
  it('UTC 15:00 = 다음 날 0시(KST)', () => {
    expect(kstDay(Date.UTC(2026, 11, 31, 14, 59, 59))).toBe('2026-12-31');
    expect(kstDay(Date.UTC(2026, 11, 31, 15, 0, 0))).toBe('2027-01-01');
  });
  it('자정까지 남은 시간', () => {
    expect(msToMidnight(Date.parse('2026-12-06T23:59:00+09:00'))).toBe(60_000);
    expect(msToMidnight(Date.parse('2026-12-31T00:00:00+09:00'))).toBe(86_400_000);
  });
  it('날 수 계산(해 넘김·윤년)', () => {
    expect(daysBetween('2026-12-06', '2026-12-31')).toBe(25);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });
});

describe('금액 입력·표시', () => {
  it('숫자만 남기고 앞 0을 지운다', () => {
    expect(digitsOnly('3,387,500원')).toBe('3387500');
    expect(digitsOnly('000123')).toBe('123');
    expect(digitsOnly('0')).toBe('0');
    expect(digitsOnly('abc')).toBe('');
    expect(digitsOnly('１２３')).toBe(''); // 전각 숫자는 받지 않음(키패드는 숫자만)
  });
  it('최대 10자리까지만', () => {
    expect(digitsOnly('123456789012')).toBe('1234567890');
    expect(parseWon('99999999999')).toBe(9_999_999_999);
    expect(parseWon(String(WON_MAX))).toBe(WON_MAX);
  });
  it('쉼표 찍기', () => {
    expect(withCommas('3387500')).toBe('3,387,500');
    expect(withCommas('')).toBe('');
    expect(withCommas('0')).toBe('0');
  });
  it('parseWon: 빈 값은 null, 0은 0', () => {
    expect(parseWon('')).toBeNull();
    expect(parseWon('원')).toBeNull();
    expect(parseWon('0')).toBe(0);
    expect(parseWon('250,000')).toBe(250_000);
  });
  it('won: 원 단위 쉼표', () => {
    expect(won(1_234_567)).toBe('1,234,567원');
    expect(won(0)).toBe('0원');
  });
  it('wonKo: 읽기 쉬운 금액', () => {
    expect(wonKo(987_500)).toBe('98만 7,500원');
    expect(wonKo(30_000_000)).toBe('3,000만 원');
    expect(wonKo(120_000_000)).toBe('1억 2,000만 원');
    expect(wonKo(100_000_000)).toBe('1억 원');
    expect(wonKo(100_005_000)).toBe('1억 5,000원');
    expect(wonKo(9_999)).toBe('9,999원');
    expect(wonKo(-387_500)).toBe('-38만 7,500원');
    expect(wonKo(0)).toBe('0원');
  });
});

describe('원천징수 80·100·120% 비교', () => {
  it('가상 예시(머니레일 1편 B 동기): 80% -987,500 / 100% -387,500 / 120% +212,500', () => {
    const rows = compare(EXAMPLE.decided, EXAMPLE.base * 12);
    expect(rows.map((r) => r.rate)).toEqual([80, 100, 120]);
    expect(rows.map((r) => r.prepaid)).toEqual([2_400_000, 3_000_000, 3_600_000]);
    expect(rows.map((r) => r.settle)).toEqual([-987_500, -387_500, 212_500]);
    expect(rows.map((r) => r.kind)).toEqual(['pay', 'pay', 'refund']);
    expect(rows.map((r) => r.monthly)).toEqual([200_000, 250_000, 300_000]);
    expect(rows.map((r) => r.monthlyVs100)).toEqual([50_000, 0, -50_000]);
  });
  it('어느 비율이든 정산 결과 = 미리 낸 돈 - 진짜 세금(진짜 세금은 그대로)', () => {
    for (const [d, b] of [[1_103_750, 1_800_000], [0, 500_000], [5_000_000, 5_000_000], [123_457, 99_999]]) {
      for (const r of compare(d, b)) expect(r.prepaid - r.settle).toBe(d);
    }
  });
  it('딱 맞으면 even', () => {
    const r = compare(3_000_000, 3_000_000)[1];
    expect(r.kind).toBe('even');
    expect(r.settle).toBe(0);
    expect(settleWord(r)).toBe('더 내지도, 돌려받지도 않아요');
  });
  it('분납: 추가 납부가 10만 원을 "넘어야" 가능', () => {
    expect(SPLIT_OVER).toBe(100_000);
    expect(compare(1_100_000, 1_000_000)[1].canSplit).toBe(false); // 정확히 10만 원
    expect(compare(1_100_001, 1_000_000)[1].canSplit).toBe(true);
    expect(compare(500_000, 1_000_000).some((r) => r.canSplit)).toBe(false); // 환급이면 해당 없음
  });
  it('1년 합계 입력은 비율대로, 원 단위 반올림', () => {
    const rows = compare(1_000_000, 1_234_567);
    expect(rows[0].prepaid).toBe(987_654); // 987,653.6
    expect(rows[2].prepaid).toBe(1_481_480); // 1,481,480.4
  });
  it('입력 검사: 빈 값·0·너무 큰 값', () => {
    expect(checkInputs(null, 1, 'month')).toMatchObject({ ok: false, field: 'decided' });
    expect(checkInputs(1, null, 'month')).toMatchObject({ ok: false, field: 'base' });
    expect(checkInputs(1, 0, 'year')).toMatchObject({ ok: false, field: 'base' });
    expect(checkInputs(1, 9_000_000_000, 'year')).toMatchObject({ ok: false, error: '금액이 너무 커요' });
    expect(checkInputs(0, 250_000, 'month')).toEqual({ ok: true, decided: 0, base: 3_000_000 });
    expect(checkInputs(3_387_500, 3_000_000, 'year')).toEqual({ ok: true, decided: 3_387_500, base: 3_000_000 });
  });
  it("'매달'에 1년 금액을 넣은 것 같으면 안내만(막지 않음)", () => {
    expect(looksLikeYear(3_387_500, 3_000_000, 'month')).toBe(false);
    expect(looksLikeYear(3_387_500, 3_400_000, 'month')).toBe(true);
    expect(looksLikeYear(3_387_500, 3_400_000, 'year')).toBe(false);
    expect(looksLikeYear(0, 250_000, 'month')).toBe(false);
  });
  it('핵심 문장: 진짜 세금은 같고 시점만 다르다(조사 "으로")', () => {
    expect(sameTaxLine(3_387_500, wonKo)).toBe('1년 진짜 세금은 셋 다 338만 7,500원으로 같아요. 달라지는 건 언제 내느냐뿐이에요.');
  });
  it('비율은 80·100·120 세 가지뿐', () => {
    expect([...RATES]).toEqual([80, 100, 120]);
  });
});

describe('카드 25% 문턱', () => {
  it('총급여의 25%(원 미만 버림)', () => {
    expect(threshold(50_000_000)).toBe(12_500_000);
    expect(threshold(30_000_001)).toBe(7_500_000);
    expect(threshold(0)).toBe(0);
  });
  it('가상 예시(A 동기): 2,000만 원 쓰면 750만 원 넘음', () => {
    expect(cardResult(CARD_EXAMPLE.salary, CARD_EXAMPLE.spent)).toEqual({ k: 'over', threshold: 12_500_000, over: 7_500_000, ratio: 0.4 });
  });
  it('문턱 아래·딱 문턱·사용액 없음', () => {
    expect(cardResult(40_000_000, 9_000_000)).toMatchObject({ k: 'below', left: 1_000_000 });
    expect(cardResult(40_000_000, 10_000_000)).toMatchObject({ k: 'below', left: 0 });
    expect(cardResult(40_000_000, 10_000_001)).toMatchObject({ k: 'over', over: 1 });
    expect(cardResult(40_000_000, null)).toEqual({ k: 'none', threshold: 10_000_000 });
  });
  it('막대: 문턱·사용액 위치는 0~1', () => {
    const b = cardBar(12_500_000, 20_000_000);
    expect(b.mark).toBeGreaterThan(0);
    expect(b.mark).toBeLessThan(1);
    expect(b.fill).toBeLessThanOrEqual(1);
    expect(b.fill).toBeGreaterThan(b.mark);
    expect(cardBar(0, 0)).toEqual({ mark: 0, fill: 0 });
    expect(cardBar(10, 1_000_000).fill).toBeLessThanOrEqual(1);
  });
});

describe('체크리스트', () => {
  it('9개, id가 겹치지 않고 ITEM_IDS 순서와 같음', () => {
    expect(items.map((i) => i.id)).toEqual([...ITEM_IDS]);
    expect(new Set(items.map((i) => i.id)).size).toBe(9);
  });
  it('항목마다 제목·짧은 이름·설명·왜(2문단)', () => {
    for (const it of items) {
      expect(it.title.length).toBeGreaterThan(5);
      expect(it.short.length).toBeLessThanOrEqual(8);
      expect(it.what.length).toBeGreaterThan(5);
      expect(it.why.length).toBe(2);
      for (const p of it.why) expect(p.endsWith('요.') || p.endsWith('예요.') || p.endsWith(')')).toBe(true);
    }
  });
  it('같은 해는 같은 배열(화면이 매번 다시 그리지 않게), 바꿀 수 없음', () => {
    expect(itemsFor(2026)).toBe(itemsFor(2026));
    expect(Object.isFrozen(itemsFor(2026))).toBe(true);
  });
  it('계산기와 이어진 항목: 카드 25% → card, 원천징수 비율 → wh', () => {
    expect(items.find((i) => i.id === 'card25')?.tool).toBe('card');
    expect(items.find((i) => i.id === 'rate')?.tool).toBe('wh');
    expect(items.filter((i) => i.tool).length).toBe(2);
  });
  it('미리보기 마감일(12월 18일)은 확인한 2026년에만 적는다', () => {
    expect(itemsFor(2026)[0].why.join(' ')).toContain('12월 18일');
    expect(itemsFor(2027)[0].why.join(' ')).not.toContain('12월 18일');
  });
  it('검증한 숫자가 들어 있다(출처 FACTS.md)', () => {
    const all = items.flatMap((i) => [i.title, i.what, ...i.why]).join(' ');
    for (const s of ['25%', '신용카드 15%', '체크카드·현금영수증 30%', '600만 원', '900만 원', '16.5%', '13.2%', '8,000만 원', '100만 원', '500만 원', '50만 원', '3%', '10만 원', '80%, 100%, 120%']) expect(all).toContain(s);
  });
  it('2027년 귀속부터 바뀌는 숫자는 쓰지 않는다', () => {
    const all = items.flatMap((i) => [i.title, i.what, ...i.why]).join(' ');
    for (const s of ['300만 원', '1,200만', '1천 2백만', '2027년 귀속']) expect(all).not.toContain(s);
  });
  it('토글: 켜고 끄기, 목록 순서로 정리, 모르는 id 무시', () => {
    let c = toggle([], 'rate', items);
    c = toggle(c, 'preview', items);
    expect(c).toEqual(['preview', 'rate']);
    expect(toggle(c, 'rate', items)).toEqual(['preview']);
    expect(toggle(['nope'], 'pension', items)).toEqual(['pension']);
  });
  it('진행도: 목록에 있는 것만, 중복 없이', () => {
    expect(progress(['preview', 'preview', 'x'], items)).toEqual({ done: 1, total: 9, ratio: 1 / 9 });
    expect(progress([...ITEM_IDS], items).ratio).toBe(1);
  });
  it('진행 문구', () => {
    expect(progressLine(0, 9)).toBe('하나씩 확인하고 체크해 봐요');
    expect(progressLine(2, 9)).toBe('좋아요, 2개 확인했어요');
    expect(progressLine(5, 9)).toBe('절반 넘게 확인했어요. 4개 남았어요');
    expect(progressLine(7, 9)).toBe('거의 다 왔어요. 2개 남았어요');
    expect(progressLine(9, 9)).toBe('12월 준비 끝! 1월 회사 안내만 챙기면 돼요');
  });
});

describe('시기: 귀속 연도와 남은 날', () => {
  it('3~12월은 올해, 1~2월은 지난해(회사 연말정산 기간)', () => {
    expect(focusYear('2026-12-06')).toBe(2026);
    expect(focusYear('2027-01-15')).toBe(2026);
    expect(focusYear('2027-02-28')).toBe(2026);
    expect(focusYear('2027-03-01')).toBe(2027);
  });
  it('12월 31일까지 남은 날', () => {
    expect(phaseOf('2026-12-06')).toEqual({ k: 'before', days: 25 });
    expect(phaseLine(phaseOf('2026-12-06'))).toBe('12월 31일까지 25일 남았어요');
    expect(phaseOf('2026-12-31')).toEqual({ k: 'last' });
    expect(phaseOf('2027-01-02')).toEqual({ k: 'settle', year: 2026 });
    expect(phaseLine(phaseOf('2027-01-02'))).toBe('2026년 몫 연말정산 기간이에요. 체크한 서류를 회사에 내요');
  });
  it('규칙을 확인한 해(2026)가 아니면 안내', () => {
    expect(RULE_YEAR).toBe(2026);
    expect(rulesOutdated(2026)).toBe(false);
    expect(rulesOutdated(2027)).toBe(true);
  });
});

describe('저장·복원', () => {
  it('빈 값·처음', () => {
    expect(restore(null)).toEqual({ data: emptyData(), keep: null });
  });
  it('깨진 값·모르는 버전은 원본을 keep으로 돌려준다', () => {
    expect(restore('{oops').keep).toBe('{oops');
    expect(restore('{"v":2}').keep).toBe('{"v":2}');
    expect(restore('{"v":2}').data).toEqual(emptyData());
    expect(STORE_KEY).not.toBe(BACKUP_KEY);
  });
  it('저장 → 복원 왕복', () => {
    const d = { ...emptyData(), checks: { '2026': ['preview', 'rate'] }, wh: { decided: '3387500', base: '250000', mode: 'month' as const }, card: { salary: '50000000', spent: '' } };
    expect(restore(serialize(d))).toEqual({ data: d, keep: null });
  });
  it('이상한 값 거르기: 모르는 id·연도·숫자 아닌 글·모드', () => {
    const raw = JSON.stringify({ v: 1, checks: { '2026': ['rate', 'hack', 'preview', 'rate'], abc: ['preview'], '2027': 'x', '2028': [] }, wh: { decided: '3,387,500', base: 42, mode: 'weird' }, card: { salary: '<b>5</b>', spent: null } });
    const { data } = restore(raw);
    expect(data.checks).toEqual({ '2026': ['preview', 'rate'] });
    expect(data.wh).toEqual({ decided: '3387500', base: '', mode: 'month' });
    expect(data.card).toEqual({ salary: '5', spent: '' });
    expect(isItemId('rate')).toBe(true);
    expect(isItemId('hack')).toBe(false);
  });
});

describe('공유 카드·글', () => {
  it('카드 문구: 점수·항목·체크 표시, 금액 없음', () => {
    const t = cardTexts(2026, items, ['preview', 'card25', 'rate'], progressLine(3, 9));
    expect(t.title).toBe('나의 연말정산 준비도');
    expect(t.score).toBe('3/9');
    expect(t.kicker).toBe('2026년 몫 · 12월 체크');
    expect(t.rows.filter((r) => r.on).map((r) => r.text)).toEqual(['미리보기', '카드 25%', '원천징수 비율']);
    expect(t.foot).toContain('참고용');
    expect(JSON.stringify(t)).not.toMatch(/\d원/);
  });
  it('목록 9줄이 카드 안에 들어간다', () => {
    expect(LIST_TOP + 20 + 9 * ROW_H + 20).toBeLessThan(CARD_H - 90);
  });
  it('공유 글: 금액 없이 개수와 링크', () => {
    expect(shareMessage(2026, 7, 9, 'intoss://yeonmal-check')).toBe('나의 연말정산 준비도 7/9 (2026년 몫 12월 체크)\n12월 31일 전에 할 일, 같이 확인해 봐요.\nintoss://yeonmal-check');
    expect(shareMessage(2026, 9, 9, '')).toBe('나의 연말정산 준비도 9/9 (2026년 몫 12월 체크)\n12월 31일 전에 할 일을 다 확인했어요.');
  });
});

describe('정책·호환 점검(소스 검사)', () => {
  const files = (dir: string): [string, string][] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_preview' ? [] : files(join(dir, e.name))) : /\.(tsx?|css)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [[e.name, readFileSync(join(dir, e.name), 'utf8')] as [string, string]] : []));
  const src = files(join(__dirname, '..'));
  const all = src.map(([, s]) => s).join('\n');
  it('서버 전송·광고·결제·로그인 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(\s*['"`]http|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame/);
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기((?<=, (?<!) 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('roundRect(iOS 16+) 대신 arcTo로 그린다', () => {
    expect(all).not.toMatch(/\.roundRect\(/);
  });
  it('세무 대행·보장처럼 들리는 말 없음', () => {
    expect(all).not.toMatch(/무조건|보장|100% 환급|세금 폭탄|절세 비법|대신 신고|세무 상담을 해/);
  });
  it('세율 계산 엔진 없음(연봉으로 세금을 계산하지 않음)', () => {
    expect(all).not.toMatch(/과세표준|산출세액|누진공제/);
  });
  it('모든 화면에 참고용 안내 문구', () => {
    const app = src.find(([n]) => n === 'App.tsx')![1];
    expect(app).toContain("'참고용 · 정확한 금액은 회사·국세청 안내 확인'");
    expect(app.match(/\{disclaimer\}/g)?.length).toBe(4); // 홈·비교·문턱·공유
  });
  it("가상 예시는 '가상 예시'로 표시", () => {
    const app = src.find(([n]) => n === 'App.tsx')![1];
    expect(app.match(/가상 예시 넣기/g)?.length).toBe(2);
    expect(app.match(/className="ex-tag">가상 예시</g)?.length).toBe(2);
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'yeonmal-check'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('yeonmal-check');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'yeonmal-check'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    const v = readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8');
    expect(v).toContain("'safari15'");
  });
});
