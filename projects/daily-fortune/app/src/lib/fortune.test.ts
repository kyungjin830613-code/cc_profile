import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findBanned } from './banned';
import { ADVICE, LUCKY_COLORS, LUCKY_THINGS, TIME_SLOTS, TIME_TIPS } from './content/extras';
import { FIELDS, FIELD_IDS } from './content/fields';
import { TOTAL, TONES } from './content/total';
import { addDays, dayNum, kstDay, weekDays } from './dates';
import { fortuneOf, half, minutesToPreview, starsOf, subjectOf, tomorrowOpen, weekFlow, type Fortune, type Tab } from './fortune';
import { FRIEND_MAX, type Data, addFriend, emptyData, markChecked, restore, serialize, streak } from './store';
import { SIGNS, TTI, birthProblem, goodTti, lichunDay, signOf, todaysMatch, ttiOf } from './zodiac';
import { popTarget } from './nav';

const kst = (iso: string) => new Date(`${iso}+09:00`).getTime();
const ALL_TOTAL = TONES.flatMap((t) => TOTAL[t]);
// 시험용 생년월일 여러 개(띠 12개·별자리 12개가 모두 나오게)
const BIRTHS = Array.from({ length: 48 }, (_, i) => addDays('1960-01-07', i * 523));

describe('띠(입춘 기준)', () => {
  it('입춘 표: 2024·2026은 2월 4일, 2025·2021은 2월 3일', () => {
    expect(lichunDay(2024)).toBe(4);
    expect(lichunDay(2026)).toBe(4);
    expect(lichunDay(2025)).toBe(3);
    expect(lichunDay(2021)).toBe(3);
  });
  it('입춘 전날은 지난해 띠, 입춘 당일부터 새 띠(2024 갑진년 용띠)', () => {
    expect(TTI[ttiOf('2024-02-03').tti]).toBe('토끼');
    expect(TTI[ttiOf('2024-02-04').tti]).toBe('용');
    expect(ttiOf('2024-02-04').onLichun).toBe(true);
  });
  it('설날(2024-02-10) 전이라도 입춘이 지났으면 새 띠', () => {
    expect(TTI[ttiOf('2024-02-08').tti]).toBe('용');
  });
  it('1월생은 지난해 띠(1990-01-15 → 1989년 뱀띠), 3월생은 그해 띠(1990 말띠)', () => {
    expect(ttiOf('1990-01-15')).toMatchObject({ year: 1989, tti: 5 });
    expect(ttiOf('1990-03-01')).toMatchObject({ year: 1990, tti: 6 });
  });
  it('2025년 입춘(2월 3일) 경계: 2/2 용띠, 2/3 뱀띠', () => {
    expect(TTI[ttiOf('2025-02-02').tti]).toBe('용');
    expect(TTI[ttiOf('2025-02-03').tti]).toBe('뱀');
  });
  it('입춘 표가 실제 절입 시각(한국 시간)과 맞다: 1984 2/5 0:19, 2021 2/3 23:59, 2024 2/4 17:27, 2025 2/3 23:10', () => {
    // 출처: 한국천문연구원 역서 기반 절입 시각 표, 일본 국립천문대 역요항(2021·2025), 천문 계산(1920~2040 전 구간 일치 확인)
    expect(lichunDay(1984)).toBe(5);
    expect(TTI[ttiOf('1984-02-04').tti]).toBe('돼지');
    expect(TTI[ttiOf('1984-02-05').tti]).toBe('쥐');
    expect(lichunDay(2021)).toBe(3);
    expect(TTI[ttiOf('2021-02-03').tti]).toBe('소');
    expect(lichunDay(2024)).toBe(4);
    expect(lichunDay(2025)).toBe(3);
  });
  it('12띠가 12년마다 돈다(2020 쥐 ~ 2031 돼지)', () => {
    expect(Array.from({ length: 12 }, (_, i) => TTI[ttiOf(`${2020 + i}-06-01`).tti])).toEqual(TTI);
  });
});

describe('별자리 경계 12개', () => {
  const cases: [string, string, string][] = [
    ['03-20', '03-21', '양자리'],
    ['04-19', '04-20', '황소자리'],
    ['05-20', '05-21', '쌍둥이자리'],
    ['06-21', '06-22', '게자리'],
    ['07-22', '07-23', '사자자리'],
    ['08-22', '08-23', '처녀자리'],
    ['09-22', '09-23', '천칭자리'],
    ['10-22', '10-23', '전갈자리'],
    ['11-22', '11-23', '사수자리'],
    ['12-21', '12-22', '염소자리'],
    ['01-19', '01-20', '물병자리'],
    ['02-18', '02-19', '물고기자리'],
  ];
  for (const [before, start, name] of cases) {
    it(`${name}는 ${start}부터(전날 ${before}은 앞 별자리)`, () => {
      const i = SIGNS.findIndex((s) => s.name === name);
      expect(SIGNS[signOf(`1995-${start}`)].name).toBe(name);
      expect(signOf(`1995-${before}`)).toBe((i + 11) % 12);
    });
  }
  it('윤년 2월 29일은 물고기자리', () => {
    expect(SIGNS[signOf('2000-02-29')].name).toBe('물고기자리');
  });
});

describe('문구 풀', () => {
  it('총운 200개 이상, 결마다 84개, 중복 없음', () => {
    expect(ALL_TOTAL.length).toBeGreaterThanOrEqual(200);
    for (const t of TONES) expect(TOTAL[t].length).toBe(84);
    expect(new Set(ALL_TOTAL).size).toBe(ALL_TOTAL.length);
  });
  it('분야 4개 모두 있고 분야마다 120개 이상, 중복 없음', () => {
    expect(FIELD_IDS).toEqual(['mind', 'money', 'work', 'body']);
    for (const f of FIELD_IDS) {
      expect(FIELDS[f].length).toBeGreaterThanOrEqual(120);
      expect(new Set(FIELDS[f]).size).toBe(FIELDS[f].length);
    }
    const all = FIELD_IDS.flatMap((f) => FIELDS[f]);
    expect(new Set(all).size).toBe(all.length);
  });
  it('모든 운세 문장은 두 문장(흐름 + 해 볼 행동)이고 ~요로 끝난다', () => {
    for (const s of [...ALL_TOTAL, ...FIELD_IDS.flatMap((f) => FIELDS[f])]) {
      expect(s.split('. ').length, s).toBeGreaterThanOrEqual(2);
      expect(s, s).toMatch(/(요|세요)\.$/);
    }
  });
  it('조언 120개 이상·행운 색 24·물건 60 이상·시간대 8칸 × 6문구, 중복 없음', () => {
    expect(ADVICE.length).toBeGreaterThanOrEqual(120);
    expect(new Set(ADVICE).size).toBe(ADVICE.length);
    expect(LUCKY_COLORS.length).toBe(24);
    expect(LUCKY_THINGS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(LUCKY_THINGS).size).toBe(LUCKY_THINGS.length);
    expect(TIME_SLOTS.length).toBe(8);
    expect(TIME_TIPS.every((t) => t.length === 6)).toBe(true);
  });
  it('같은 틀이 되풀이되지 않는다: 풀마다 첫 문장 "~날이에요."·둘째 문장 "~보세요."가 70% 이하', () => {
    const pools = [...TONES.map((t) => TOTAL[t]), ...FIELD_IDS.map((f) => FIELDS[f])];
    for (const pool of pools) {
      const first = pool.filter((s) => s.slice(0, s.indexOf('. ') + 1).endsWith('날이에요.')).length;
      const rest = pool.filter((s) => s.endsWith('보세요.')).length;
      expect(first / pool.length, pool[0]).toBeLessThanOrEqual(0.7);
      expect(rest / pool.length, pool[0]).toBeLessThanOrEqual(0.7);
    }
  });
  it('뜬구름·예언 말투가 없다(행동 없이 "좋은 일이 생겨요"류, 오타)', () => {
    const text = [...ALL_TOTAL, ...FIELD_IDS.flatMap((f) => FIELDS[f]), ...ADVICE].join('\n');
    for (const w of ['예정된', '좋은 일이 생길', '찾아와요.\n', '한 번 씩', '쿠키 같은', '순풍이에요', '답이 와요', '주인공이 되는']) expect(text, w).not.toContain(w);
  });
  it('띠 탭과 별자리 탭은 서로 다른 절반을 쓴다', () => {
    for (const t of TONES) {
      const a = new Set(half(TOTAL[t], 'tti'));
      expect(half(TOTAL[t], 'star').some((s) => a.has(s))).toBe(false);
      expect(Math.min(a.size, half(TOTAL[t], 'star').length)).toBeGreaterThanOrEqual(30);
    }
  });
});

describe('날짜 고정과 비반복', () => {
  it('같은 사람·같은 날이면 몇 번을 열어도 같은 운세', () => {
    const s = subjectOf('1990-05-03', 'tti');
    expect(fortuneOf(s, '2026-12-03')).toEqual(fortuneOf(subjectOf('1990-05-03', 'tti'), '2026-12-03'));
    expect(fortuneOf(s, '2026-12-03')).not.toEqual(fortuneOf(s, '2026-12-04'));
  });
  it('같은 띠라도 태어난 해가 다르면 다른 운세, 같은 별자리면 같은 별자리 운세', () => {
    expect(subjectOf('1990-05-03', 'tti').key).not.toBe(subjectOf('2002-05-03', 'tti').key);
    expect(fortuneOf(subjectOf('1990-05-03', 'star'), '2026-12-03')).toEqual(fortuneOf(subjectOf('1984-05-10', 'star'), '2026-12-03'));
  });
  it('같은 사람이 30일 안에 같은 총운을 다시 보지 않는다(48명 × 두 탭 × 1년 내내)', () => {
    for (const b of BIRTHS)
      for (const tab of ['tti', 'star'] as Tab[]) {
        const s = subjectOf(b, tab);
        const seq = Array.from({ length: 395 }, (_, i) => fortuneOf(s, addDays('2026-12-01', i)).total);
        for (let i = 0; i + 30 <= seq.length; i += 1) expect(new Set(seq.slice(i, i + 30)).size, `${b} ${tab} ${i}`).toBe(30);
      }
  });
  it('총운뿐 아니라 조언·분야 4개·행운 물건도 30일 안에 되풀이되지 않는다', () => {
    for (const b of BIRTHS.slice(0, 12))
      for (const tab of ['tti', 'star'] as Tab[]) {
        const s = subjectOf(b, tab);
        const seq = Array.from({ length: 120 }, (_, i) => fortuneOf(s, addDays('2026-12-20', i)));
        const slots = [(f: Fortune) => f.advice, (f: Fortune) => f.thing, ...FIELD_IDS.map((id) => (f: Fortune) => f.fields[id])];
        for (const get of slots)
          for (let i = 0; i + 30 <= seq.length; i++) expect(new Set(seq.slice(i, i + 30).map(get)).size).toBe(30);
      }
  });
  it('친구끼리 비교: 같은 해 같은 띠·같은 별자리는 같은 운세, 다른 띠·별자리끼리는 거의 겹치지 않는다', () => {
    // 같은 90년생 말띠 둘(생일이 달라도) = 같은 띠 운세
    expect(fortuneOf(subjectOf('1990-03-01', 'tti'), '2026-12-03')).toEqual(fortuneOf(subjectOf('1990-11-30', 'tti'), '2026-12-03'));
    // 별자리 12개를 1년 동안 하루씩 짝지어 비교: 총운이 같은 짝은 3% 미만
    const people = Array.from({ length: 12 }, (_, i) => subjectOf(`1990-${String(i + 1).padStart(2, '0')}-10`, 'star'));
    let pairs = 0;
    let same = 0;
    for (let d = 0; d < 365; d++) {
      const fs = people.map((p) => fortuneOf(p, addDays('2026-12-01', d)).total);
      for (let a = 0; a < 12; a++)
        for (let b = a + 1; b < 12; b++) {
          pairs++;
          if (fs[a] === fs[b]) same++;
        }
    }
    expect(same / pairs).toBeLessThan(0.03);
  });
  it('같은 날 띠 탭과 별자리 탭의 총운은 서로 다르다', () => {
    for (const b of BIRTHS.slice(0, 20))
      for (let i = 0; i < 60; i++) {
        const d = addDays('2026-12-01', i);
        expect(fortuneOf(subjectOf(b, 'tti'), d).total).not.toBe(fortuneOf(subjectOf(b, 'star'), d).total);
      }
  });
  it('별은 2~5개, 결에 맞는 수(쉬어 가는 날 2~3, 반짝이는 날 4~5)', () => {
    const seen = new Set<number>();
    for (const b of BIRTHS)
      for (let i = 0; i < 40; i++) {
        const f = fortuneOf(subjectOf(b, 'tti'), addDays('2026-12-01', i));
        seen.add(f.stars);
        if (f.tone === 'gentle') expect(f.stars).toBeLessThanOrEqual(3);
        if (f.tone === 'bright') expect(f.stars).toBeGreaterThanOrEqual(4);
      }
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });
  it('분야 4개·행운 4가지·시간대가 모두 채워진다', () => {
    const f = fortuneOf(subjectOf('1977-11-30', 'star'), '2027-01-01');
    for (const id of FIELD_IDS) expect(f.fields[id].length).toBeGreaterThan(10);
    expect(LUCKY_COLORS).toContainEqual(f.color);
    expect(f.number).toBeGreaterThanOrEqual(1);
    expect(f.number).toBeLessThanOrEqual(30);
    expect(f.direction).toMatch(/쪽$/);
    expect(TIME_SLOTS).toContain(f.slot);
  });
});

describe('시간 경계', () => {
  it('내일 미리보기: 20:59엔 닫힘, 21:00에 열림, 23:59 열림, 자정 00:00엔 다시 닫힘', () => {
    expect(tomorrowOpen(kst('2026-12-03T20:59:59'))).toBe(false);
    expect(tomorrowOpen(kst('2026-12-03T21:00:00'))).toBe(true);
    expect(tomorrowOpen(kst('2026-12-03T23:59:59'))).toBe(true);
    expect(tomorrowOpen(kst('2026-12-04T00:00:00'))).toBe(false);
    expect(minutesToPreview(kst('2026-12-03T20:10:00'))).toBe(50);
  });
  it('자정 갱신: KST 자정을 넘으면 오늘이 바뀌고, 어젯밤 미리 본 내일 운세가 오늘 운세가 된다', () => {
    expect(kstDay(kst('2026-12-03T23:59:59'))).toBe('2026-12-03');
    expect(kstDay(kst('2026-12-04T00:00:00'))).toBe('2026-12-04');
    // 기기 시간대가 UTC여도 한국 날짜(UTC 15:00 = KST 자정)
    expect(kstDay(Date.UTC(2026, 11, 3, 15, 0, 0))).toBe('2026-12-04');
    const s = subjectOf('1993-08-15', 'tti');
    const preview = fortuneOf(s, addDays(kstDay(kst('2026-12-03T21:30:00')), 1));
    expect(fortuneOf(s, kstDay(kst('2026-12-04T00:00:01')))).toEqual(preview);
  });
  it('이번 주 흐름: 월~일 7칸, 지난 날·오늘은 별, 내일은 밤 9시 뒤에만, 모레부터 비밀', () => {
    const s = subjectOf('1990-05-03', 'tti');
    expect(weekDays('2026-12-03')[0]).toBe('2026-11-30');
    expect(weekDays('2026-12-06')[6]).toBe('2026-12-06');
    const eve = weekFlow(s, '2026-12-03', kst('2026-12-03T20:00:00'));
    expect(eve.map((w) => w.stars === null)).toEqual([false, false, false, false, true, true, true]);
    const night = weekFlow(s, '2026-12-03', kst('2026-12-03T21:00:00'));
    expect(night[4].stars).toBe(starsOf(s.key, '2026-12-04'));
    expect(night[5].stars).toBeNull();
  });
  it('날짜 번호는 하루씩 늘어난다(연·윤년 넘김)', () => {
    expect(dayNum('2000-01-01')).toBe(0);
    expect(dayNum('2028-03-01') - dayNum('2028-02-28')).toBe(2);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('친구·가족과 저장', () => {
  it('친구는 5명까지, 6번째는 거절', () => {
    let d = emptyData();
    for (let i = 0; i < FRIEND_MAX; i++) {
      const r = addFriend(d, `친구${i}`, '1990-01-0' + (i + 1), '2026-12-03', `id${i}`);
      expect(r.error).toBeUndefined();
      d = r.data;
    }
    expect(d.friends.length).toBe(5);
    const r = addFriend(d, '여섯째', '1991-02-02', '2026-12-03', 'id6');
    expect(r.error).toBe('full');
    expect(r.data.friends.length).toBe(5);
  });
  it('이름 없음·미래 생일·없는 날짜는 거절, 이름은 8자', () => {
    const d = emptyData();
    expect(addFriend(d, '  ', '1990-01-01', '2026-12-03').error).toBe('name');
    expect(addFriend(d, '엄마', '2027-01-01', '2026-12-03').error).toBe('birth');
    expect(addFriend(d, '엄마', '1990-02-30', '2026-12-03').error).toBe('birth');
    expect(addFriend(d, '아주아주긴이름입니다', '1990-02-03', '2026-12-03', 'x').data.friends[0].name).toBe('아주아주긴이름입');
  });
  it('생년월일 안내: 덜 고름·오늘 이후·1920년 전을 가려낸다(오늘·100세 넘은 1920년생은 허용)', () => {
    expect(birthProblem('1990-00-00', '2026-12-03')).toBe('incomplete');
    expect(birthProblem('1990-02-30', '2026-12-03')).toBe('incomplete');
    expect(birthProblem('2026-12-04', '2026-12-03')).toBe('future');
    expect(birthProblem('1919-12-31', '2026-12-03')).toBe('too-old');
    expect(birthProblem('2026-12-03', '2026-12-03')).toBeNull();
    expect(birthProblem('1920-03-01', '2026-12-03')).toBeNull();
  });
  it('뒤로 가기: 안내 2장 → 1장, 생년월일을 넣은 뒤엔 안내 대신 홈(그 기록은 건너뜀)', () => {
    expect(popTarget({ screen: 'intro', step: 0 }, false)).toEqual({ screen: 'intro', step: 0, skip: false });
    expect(popTarget({ screen: 'intro' }, false)).toEqual({ screen: 'intro', step: 0, skip: false });
    expect(popTarget({ screen: 'intro', step: 1 }, false)).toEqual({ screen: 'intro', step: 1, skip: false });
    expect(popTarget({ screen: 'intro', step: 1 }, true)).toEqual({ screen: 'home', step: 0, skip: true });
    expect(popTarget({ screen: 'field', field: 'money' }, true)).toEqual({ screen: 'field', step: 0, skip: false });
    expect(popTarget(null, true)).toEqual({ screen: 'home', step: 0, skip: false });
  });
  it('오늘 잘 맞는 띠: 육합·삼합 3개 가운데 2개, 날마다 바뀐다', () => {
    expect(goodTti(6).sort((a, b) => a - b)).toEqual([2, 7, 10]); // 말 ↔ 양(육합), 호랑이·개(삼합)
    const days = new Set(Array.from({ length: 3 }, (_, i) => todaysMatch(6, i).join()));
    expect(days.size).toBe(3);
    for (let i = 0; i < 6; i++) expect(todaysMatch(6, i).length).toBe(2);
  });
  it('저장 → 복원하면 그대로(생년월일·친구·도장·탭), 깨진 값은 버린다', () => {
    let d: Data = { ...emptyData(), onboarded: true, birth: '1990-05-03', tab: 'star' };
    d = addFriend(d, '엄마', '1962-09-21', '2026-12-03', 'm').data;
    d = markChecked(markChecked(d, '2026-12-02'), '2026-12-03');
    expect(restore(serialize(d), '2026-12-03')).toEqual(d);
    expect(restore('{깨짐', '2026-12-03')).toEqual(emptyData());
    const bad = restore(JSON.stringify({ onboarded: true, birth: '2099-01-01', friends: [{ id: 'a', name: 'x', birth: 'nope' }, 1], checks: ['2026-13-01', '2026-12-01', '2030-01-01'] }), '2026-12-03');
    expect(bad).toMatchObject({ onboarded: false, birth: null, friends: [], checks: ['2026-12-01'] });
  });
  it('연속 확인: 오늘까지 이어진 날 수, 오늘 아직 안 봤으면 어제까지', () => {
    let d = emptyData();
    for (const day of ['2026-11-28', '2026-11-30', '2026-12-01', '2026-12-02']) d = markChecked(d, day);
    expect(streak(d, '2026-12-02')).toBe(3);
    expect(streak(d, '2026-12-03')).toBe(3);
    expect(streak(markChecked(d, '2026-12-03'), '2026-12-03')).toBe(4);
    expect(streak(d, '2026-12-05')).toBe(0);
    expect(markChecked(markChecked(d, '2026-12-03'), '2026-12-03').checks.filter((c) => c === '2026-12-03').length).toBe(1);
  });
});

describe('검수 금지어', () => {
  it('문구 풀 전체에 금지어(단정·공포·의료·투자·점수·순위·보상)가 없다', () => {
    const text = [...ALL_TOTAL, ...FIELD_IDS.flatMap((f) => FIELDS[f]), ...ADVICE, ...LUCKY_THINGS, ...TIME_TIPS.flat(), ...LUCKY_COLORS.map((c) => c.name)].join('\n');
    expect(findBanned(text)).toEqual([]);
  });
  it('화면 소스(ts·tsx) 전체에도 금지어가 없다(banned.ts 제외)', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(n) && !n.endsWith('.test.ts') && n !== 'banned.ts') files.push(p);
      }
    };
    walk(join(__dirname, '..'));
    expect(files.length).toBeGreaterThan(8);
    const hits = files.flatMap((f) => findBanned(readFileSync(f, 'utf8')).map((w) => `${f}: ${w}`));
    expect(hits).toEqual([]);
  });
});
