import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { addClock, clock, resolvePast, dateLabel, durationLabel, elapsedMin, exitLine, kstDay, minutesUntil, parseHHMM, resolveExit, whenLabel } from './time';
import { FEE_LABEL, checkFee, chargedMin, digitsOnly, emptyFee, estimateFee, nextStepIn, rawFee, ruleLine, ruleToInput, withCommas, won, type FeeInput, type FeeRule } from './fee';
import { MAX_PRESETS, MAX_RECORDS, addRecord, clean, cleanZone, endSpot, finalizeSpot, findPreset, floorLabel, groupByDay, newSpot, normalizeFloor, recordLine, removeById, shareLine, shareMessage, spotFee, spotWhere, upsertPreset, type Preset, type Rec, type Spot } from './spot';
import { BACKUP_KEY, STORE_KEY, emptyData, restore, serialize } from './store';

const T = (s: string) => Date.parse(s);
const at = (hhmm: string, day = '2026-12-06') => T(`${day}T${hhmm}:00+09:00`);
const rule = (p: Partial<FeeRule>): FeeRule => ({ freeMin: 0, freeMode: 'grace', baseMin: 30, baseFee: 1000, unitMin: 10, unitFee: 500, dayMax: 0, ...p });
const fee = (p: Partial<FeeInput>): FeeInput => ({ ...emptyFee(), ...p });
const spot = (p: Partial<Spot> = {}): Spot => ({ ...newSpot(at('14:05')), id: 's1', ...p });

describe('시각·경과 시간(KST)', () => {
  it('KST 날짜: UTC 15:00 = 다음 날', () => {
    expect(kstDay(Date.UTC(2026, 11, 6, 14, 59))).toBe('2026-12-06');
    expect(kstDay(Date.UTC(2026, 11, 6, 15, 0))).toBe('2026-12-07');
  });
  it('시계 글은 기기 시간대와 상관없이 KST', () => {
    expect(clock(at('14:05'))).toBe('14:05');
    expect(clock(at('00:00'))).toBe('00:00');
    expect(dateLabel(at('09:00'))).toBe('12월 6일 (일)');
  });
  it('경과 분은 내림, 미래 시각이면 0', () => {
    expect(elapsedMin(at('14:05'), at('14:05') + 59_999)).toBe(0);
    expect(elapsedMin(at('14:05'), at('16:10'))).toBe(125);
    expect(elapsedMin(at('14:05'), at('13:00'))).toBe(0);
    expect(elapsedMin(NaN, at('13:00'))).toBe(0);
  });
  it('자정을 넘겨도 경과 시간이 이어진다', () => {
    expect(elapsedMin(at('23:30'), at('01:15', '2026-12-07'))).toBe(105);
  });
  it('경과 시간 글', () => {
    expect(durationLabel(0)).toBe('방금');
    expect(durationLabel(5)).toBe('5분');
    expect(durationLabel(60)).toBe('1시간');
    expect(durationLabel(125)).toBe('2시간 5분');
    expect(durationLabel(1440 + 180 + 2)).toBe('1일 3시간 2분');
    expect(durationLabel(-3)).toBe('방금');
  });
  it('오늘이 아니면 날짜를 붙인다', () => {
    expect(whenLabel(at('14:05'), at('20:00'))).toBe('14:05');
    expect(whenLabel(at('23:50'), at('00:10', '2026-12-07'))).toBe('12월 6일 23:50');
  });
});

describe('출차 예정 시각', () => {
  it('HH:MM 검사', () => {
    expect(parseHHMM('09:30')).toEqual({ h: 9, m: 30 });
    expect(parseHHMM('9:30')).toEqual({ h: 9, m: 30 });
    expect(parseHHMM('24:00')).toBeNull();
    expect(parseHHMM('12:60')).toBeNull();
    expect(parseHHMM('')).toBeNull();
    expect(parseHHMM('abc')).toBeNull();
  });
  it('같은 날 뒤 시각', () => {
    expect(resolveExit('18:00', at('14:05'))).toBe(at('18:00'));
  });
  it('주차 시각보다 이르면 다음 날(자정 넘김)', () => {
    expect(resolveExit('01:30', at('23:00'))).toBe(at('01:30', '2026-12-07'));
    expect(resolveExit('14:05', at('14:05'))).toBe(at('14:05', '2026-12-07'));
  });
  it('남은 시간·지난 시간 글', () => {
    expect(minutesUntil(at('18:00'), at('17:59') + 1)).toBe(1);
    expect(exitLine(at('18:00'), at('16:30'))).toBe('18:00 출차 예정 · 1시간 30분 남았어요');
    expect(exitLine(at('18:00'), at('18:00'))).toBe('18:00 출차 예정 · 지금이에요');
    expect(exitLine(at('18:00'), at('18:20'))).toBe('18:00 출차 예정 · 20분 지났어요');
  });
  it('주차 시각 고치기: 가장 최근 지난 그 시각', () => {
    expect(resolvePast('13:50', at('14:05'))).toBe(at('13:50'));
    expect(resolvePast('23:50', at('00:10', '2026-12-07'))).toBe(at('23:50'));
    expect(resolvePast('14:30', at('14:05'))).toBe(at('14:30', '2026-12-05'));
    expect(resolvePast('7:5', at('14:05'))).toBeNull();
  });
  it('빠른 선택 +2시간이 자정을 넘으면 다음 날 시각', () => {
    expect(addClock(at('23:10'), 120)).toBe('01:10');
  });
});

describe('요금 입력 검사', () => {
  it('숫자만, 앞 0 제거, 자릿수 제한', () => {
    expect(digitsOnly('1,000원', 7)).toBe('1000');
    expect(digitsOnly('007', 4)).toBe('7');
    expect(digitsOnly('-30', 4)).toBe('30');
    expect(digitsOnly('1.5', 4)).toBe('15');
    expect(digitsOnly('123456789', 7)).toBe('1234567');
    expect(digitsOnly('abc', 4)).toBe('');
    expect(withCommas('20000')).toBe('20,000');
    expect(won(1500)).toBe('1,500원');
  });
  it('하나도 안 넣으면 empty(오류 아님)', () => {
    expect(checkFee(emptyFee())).toEqual({ ok: false, empty: true });
  });
  it('숫자가 아닌 값은 막는다', () => {
    const c = checkFee(fee({ baseMin: '3O' }));
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.field).toBe('baseMin');
  });
  it('요금이 하나도 없으면 오류', () => {
    const c = checkFee(fee({ freeMin: '30' }));
    expect(!c.ok && c.field).toBe('baseFee');
  });
  it('기본 요금만 있고 기본 시간이 없으면 오류', () => {
    const c = checkFee(fee({ baseFee: '1000' }));
    expect(!c.ok && c.field).toBe('baseMin');
  });
  it('추가 요금이 있는데 단위 시간이 없으면 오류', () => {
    const c = checkFee(fee({ baseMin: '30', baseFee: '1000', unitFee: '500' }));
    expect(!c.ok && c.field).toBe('unitMin');
  });
  it('하루 최대가 기본 요금보다 작으면 오류', () => {
    const c = checkFee(fee({ baseMin: '60', baseFee: '3000', dayMax: '2000' }));
    expect(!c.ok && c.field).toBe('dayMax');
  });
  it('추가 요금만으로도 계산(10분마다 500원)', () => {
    const c = checkFee(fee({ unitMin: '10', unitFee: '500' }));
    expect(c.ok).toBe(true);
    if (c.ok) expect(estimateFee(25, c.rule)).toBe(1500);
  });
  it('저장 → 입력칸 되돌리기', () => {
    const c = checkFee(fee({ freeMin: '30', baseMin: '30', baseFee: '1000', unitMin: '10', unitFee: '500', dayMax: '20000' }));
    expect(c.ok && ruleToInput(c.rule)).toEqual(fee({ freeMin: '30', baseMin: '30', baseFee: '1000', unitMin: '10', unitFee: '500', dayMax: '20000' }));
  });
});

describe('요금 계산', () => {
  const r = rule({});
  it('0분은 0원, 들어가자마자 기본 요금', () => {
    expect(rawFee(0, r)).toBe(0);
    expect(estimateFee(0, r)).toBe(0);
    expect(estimateFee(1, r)).toBe(1000);
    expect(estimateFee(30, r)).toBe(1000);
  });
  it('추가 단위는 올림(31분 = 한 단위)', () => {
    expect(estimateFee(31, r)).toBe(1500);
    expect(estimateFee(40, r)).toBe(1500);
    expect(estimateFee(41, r)).toBe(2000);
    expect(estimateFee(125, r)).toBe(1000 + 10 * 500);
  });
  it('추가 요금이 없으면 기본 요금만', () => {
    expect(estimateFee(300, rule({ unitMin: 0, unitFee: 0 }))).toBe(1000);
  });
  it('무료 시간(넘으면 처음부터)', () => {
    const g = rule({ freeMin: 30 });
    expect(estimateFee(30, g)).toBe(0);
    expect(chargedMin(31, g)).toBe(31);
    expect(estimateFee(31, g)).toBe(1500);
  });
  it('무료 시간(빼고 계산)', () => {
    const d = rule({ freeMin: 30, freeMode: 'deduct' });
    expect(estimateFee(30, d)).toBe(0);
    expect(chargedMin(31, d)).toBe(1);
    expect(estimateFee(31, d)).toBe(1000);
    expect(estimateFee(90, d)).toBe(1000 + 3 * 500);
  });
  it('하루 최대 요금', () => {
    const m = rule({ dayMax: 20000 });
    expect(estimateFee(600, m)).toBe(20000); // 원래 1,000 + 57×500 = 29,500
    expect(estimateFee(100, m)).toBe(4500);
  });
  it('하루를 넘기면 24시간마다 최대 요금 + 남은 시간', () => {
    const m = rule({ dayMax: 20000 });
    expect(estimateFee(1440, m)).toBe(20000);
    expect(estimateFee(1440 + 30, m)).toBe(21000);
    expect(estimateFee(2 * 1440 + 600, m)).toBe(60000);
  });
  it('하루 최대가 계산 요금보다 크면 계산 요금', () => {
    expect(estimateFee(40, rule({ dayMax: 50000 }))).toBe(1500);
  });
  it('다음 요금까지 남은 분', () => {
    expect(nextStepIn(0, r)).toBe(1);
    expect(nextStepIn(25, r)).toBe(6);
    expect(nextStepIn(31, r)).toBe(10);
    expect(nextStepIn(20, rule({ freeMin: 30 }))).toBe(11);
    expect(nextStepIn(500, rule({ dayMax: 20000 }))).toBeGreaterThan(1);
    expect(nextStepIn(10, rule({ unitMin: 0, unitFee: 0 }))).toBeNull();
  });
  it('요금표 한 줄', () => {
    expect(ruleLine(rule({ freeMin: 30, dayMax: 20000 }))).toBe('30분 안에 나가면 무료 · 기본 30분 1,000원 · 10분마다 500원 · 하루 최대 20,000원');
    expect(ruleLine(rule({ freeMin: 60, freeMode: 'deduct', unitMin: 0, unitFee: 0 }))).toBe('60분 무료(빼고 계산) · 기본 30분 1,000원');
  });
  it('안내 문구는 예상임을 밝힌다', () => {
    expect(FEE_LABEL).toBe('직접 입력한 요금 기준 예상');
  });
});

describe('위치 글', () => {
  it('층 표시', () => {
    expect(floorLabel('B3')).toBe('B3층');
    expect(floorLabel('b2')).toBe('B2층');
    expect(floorLabel('2')).toBe('2층');
    expect(floorLabel('옥상')).toBe('옥상');
    expect(floorLabel('')).toBe('');
  });
  it('직접 입력한 층 정리', () => {
    expect(normalizeFloor('지하 2층')).toBe('B2');
    expect(normalizeFloor('b3')).toBe('B3');
    expect(normalizeFloor('3층')).toBe('3');
    expect(normalizeFloor(' 옥상 주차장 ')).toBe('옥상 주차장');
  });
  it('구역 정리·길이 제한', () => {
    expect(cleanZone('  c-12 ')).toBe('C-12');
    expect(cleanZone('a'.repeat(30)).length).toBe(12);
    expect(clean('파란  기둥\n옆', 40)).toBe('파란 기둥 옆');
    expect(Array.from(clean('가'.repeat(60), 40)).length).toBe(40);
  });
  it('위치 한 줄', () => {
    expect(spotWhere({ floor: 'B3', zone: 'c-12' })).toBe('B3층 C-12');
    expect(spotWhere({ floor: '', zone: '' })).toBe('');
  });
  it('가족에게 보낼 글', () => {
    const s = spot({ floor: 'B3', zone: 'C-12', memo: '파란 기둥 옆' });
    expect(shareLine(s, at('15:00'))).toBe('B3층 C-12 (파란 기둥 옆), 14:05 주차');
    expect(shareLine({ ...s, place: '하늘몰' }, at('15:00'))).toBe('하늘몰 B3층 C-12 (파란 기둥 옆), 14:05 주차');
    expect(shareLine(spot(), at('15:00'))).toBe('위치 메모 없음, 14:05 주차');
    expect(shareMessage(s, at('15:00'))).toBe('내 차 여기 있어요: B3층 C-12 (파란 기둥 옆), 14:05 주차');
  });
});

describe('주차·기록', () => {
  it('지금 예상 요금(요금표 없으면 null)', () => {
    expect(spotFee(spot(), at('16:00'))).toBeNull();
    const s = spot({ fee: fee({ baseMin: '30', baseFee: '1000', unitMin: '10', unitFee: '500' }) });
    expect(spotFee(s, at('15:00'))).toBe(2500);
  });
  it('출차 완료 → 기록(주차 시간·요금 고정)', () => {
    const s = spot({ zone: ' c-12 ', fee: fee({ baseMin: '30', baseFee: '1000' }) });
    const r = endSpot(s, at('16:10'));
    expect(r.minutes).toBe(125);
    expect(r.feeWon).toBe(1000);
    expect(r.zone).toBe('C-12');
    expect(recordLine(r)).toBe('12월 6일 (일) 14:05 · 2시간 5분');
  });
  it('시계가 뒤로 가 있어도 음수 시간이 없다', () => {
    const r = endSpot(spot(), at('13:00'));
    expect(r.minutes).toBe(0);
    expect(r.endedAt).toBe(r.parkedAt);
  });
  it('기록은 최근 20개만, 새 것이 맨 앞', () => {
    let list: Rec[] = [];
    for (let i = 0; i < 25; i++) list = addRecord(list, endSpot(spot({ id: `r${i}`, parkedAt: at('10:00') + i * 60_000 }), at('18:00')));
    expect(list.length).toBe(MAX_RECORDS);
    expect(list[0].id).toBe('r24');
    expect(list[19].id).toBe('r5');
  });
  it('같은 id는 한 번만, 하나 지우기', () => {
    const r = endSpot(spot(), at('15:00'));
    const list = addRecord(addRecord([], r), r);
    expect(list.length).toBe(1);
    expect(removeById(list, 's1')).toEqual([]);
    expect(removeById(list, 'none').length).toBe(1);
  });
  it('날짜별 묶기(자정 넘긴 기록 포함)', () => {
    const a = endSpot(spot({ id: 'a', parkedAt: at('23:50') }), at('01:00', '2026-12-07'));
    const b = endSpot(spot({ id: 'b', parkedAt: at('10:00', '2026-12-07') }), at('11:00', '2026-12-07'));
    const c = endSpot(spot({ id: 'c', parkedAt: at('09:00') }), at('10:00'));
    const g = groupByDay([c, a, b]);
    expect(g.map((x) => x.day)).toEqual(['2026-12-07', '2026-12-06']);
    expect(g[1].items.map((x) => x.id)).toEqual(['a', 'c']);
  });
  it('저장할 때 글 정리', () => {
    const s = finalizeSpot(spot({ place: '  홈플러스  ', floor: '지하1층', zone: 'd 3', memo: ' 엘리베이터  앞 ' }));
    expect([s.place, s.floor, s.zone, s.memo]).toEqual(['홈플러스', 'B1', 'D 3', '엘리베이터 앞']);
  });
});

describe('자주 가는 곳', () => {
  const p = (place: string, id = place): Preset => ({ id, place, floor: 'B2', fee: fee({ baseMin: '60', baseFee: '2000' }) });
  it('같은 이름은 고쳐 쓰고 맨 앞으로', () => {
    let list = upsertPreset([], p('회사'));
    list = upsertPreset(list, p('마트'));
    list = upsertPreset(list, { ...p(' 회사 ', 'x'), floor: 'B4' });
    expect(list.map((x) => x.place)).toEqual(['회사', '마트']);
    expect(list[0].id).toBe('회사');
    expect(list[0].floor).toBe('B4');
  });
  it('이름이 없으면 저장 안 함, 최대 10곳', () => {
    expect(upsertPreset([], p('   '))).toEqual([]);
    let list: Preset[] = [];
    for (let i = 0; i < 13; i++) list = upsertPreset(list, p(`곳${i}`));
    expect(list.length).toBe(MAX_PRESETS);
    expect(list[0].place).toBe('곳12');
  });
  it('찾기(대소문자 무시)와 새 주차에 채우기', () => {
    const list = upsertPreset([], p('IFC Mall'));
    expect(findPreset(list, 'ifc mall')?.place).toBe('IFC Mall');
    expect(findPreset(list, '')).toBeUndefined();
    const s = newSpot(at('12:00'), list[0]);
    expect([s.place, s.floor, s.fee.baseFee]).toEqual(['IFC Mall', 'B2', '2000']);
    s.fee.baseFee = '1';
    expect(list[0].fee.baseFee).toBe('2000'); // 프리셋은 그대로
  });
});

describe('저장·복원', () => {
  it('빈 값 → 빈 데이터', () => {
    expect(restore(null)).toEqual({ data: emptyData(), keep: null });
  });
  it('깨진 값·모르는 버전은 backup으로', () => {
    expect(restore('{oops').keep).toBe('{oops');
    expect(restore('{"v":2}').keep).toBe('{"v":2}');
    expect(STORE_KEY).not.toBe(BACKUP_KEY);
  });
  it('저장 → 복원이 같다', () => {
    const d = emptyData();
    d.current = spot({ floor: 'B3', zone: 'C-12', exit: '18:00', fee: fee({ baseMin: '30', baseFee: '1000', freeMode: 'deduct', freeMin: '10' }) });
    d.records = [endSpot(spot({ id: 'r1' }), at('15:00'))];
    d.presets = [{ id: 'p1', place: '회사', floor: 'B2', fee: emptyFee() }];
    expect(restore(serialize(d))).toEqual({ data: d, keep: null });
  });
  it('이상한 값은 걸러 낸다', () => {
    const raw = JSON.stringify({
      v: 1,
      current: { id: 'x', parkedAt: 'yesterday' },
      records: [{ id: 'a', parkedAt: at('10:00'), endedAt: at('09:00') }, { id: 'b', parkedAt: at('10:00'), endedAt: at('11:00'), feeWon: -5, memo: 3 }, { id: 'b', parkedAt: at('10:00'), endedAt: at('11:00') }, null],
      presets: [{ id: 'p', place: '' }, { id: 'q', place: '마트', fee: { baseFee: '12a00', freeMode: 'weird' } }],
    });
    const { data } = restore(raw);
    expect(data.current).toBeNull();
    expect(data.records.map((r) => [r.id, r.minutes, r.feeWon, r.memo])).toEqual([['b', 60, null, '']]);
    expect(data.presets.map((p) => [p.place, p.fee.baseFee, p.fee.freeMode])).toEqual([['마트', '1200', 'grace']]);
  });
  it('잘못된 출차 예정 시각은 비운다', () => {
    const d = emptyData();
    d.current = spot({ exit: '25:00' });
    expect(restore(serialize(d)).data.current?.exit).toBe('');
  });
});

describe('정책·호환 점검(소스 검사)', () => {
  const files = (dir: string): [string, string][] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_preview' ? [] : files(join(dir, e.name))) : /\.(tsx?|css)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [[e.name, readFileSync(join(dir, e.name), 'utf8')] as [string, string]] : []));
  const src = files(join(__dirname, '..'));
  const all = src.map(([, s]) => s).join('\n');
  it('서버 전송·광고·결제·로그인 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame/);
  });
  it('위치·카메라·사진 권한을 쓰지 않는다', () => {
    expect(all).not.toMatch(/geolocation|getCurrentLocation|startUpdateLocation|openCamera|fetchAlbumPhotos|getUserMedia|setClipboardText/);
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('요금은 예상이라고 밝힌다', () => {
    const app = src.find(([n]) => n === 'App.tsx')![1];
    expect(app).toContain('FEE_LABEL');
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'jucha-memo'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('jucha-memo');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'jucha-memo'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    expect(readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8')).toContain("'safari15'");
  });
});
