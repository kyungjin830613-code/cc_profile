import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TESTS, resultById, testById } from './tests';
import { bestOf, codeOf, josa, linkQuery, pairLine, parseEffect, parseShared, resultOf, tierOf, validAnswers, worstOf } from './engine';
import { BASE_DAY, addDays, daysBetween, kstDay, newIndex, nextOpenIn, openCount, openDay, prettyDay } from './schedule';
import { emptyData, lastWeek, recordResult, recordVisit, restore, seenCount, serialize, streak } from './store';
import { charSvg } from './art';
import { BANNED, NOTICE, findBanned } from './banned';

/** 모든 답 조합을 하나씩 만든다(4^10 = 약 105만 개) */
function* allAnswers(sizes: number[]): Generator<number[]> {
  const a = sizes.map(() => 0);
  while (true) {
    yield a;
    let i = sizes.length - 1;
    while (i >= 0 && ++a[i] === sizes[i]) a[i--] = 0;
    if (i < 0) return;
  }
}

describe('테스트 8개 데이터', () => {
  it('테스트는 8개, id·제목이 겹치지 않는다', () => {
    expect(TESTS).toHaveLength(8);
    expect(new Set(TESTS.map((t) => t.id)).size).toBe(8);
    expect(new Set(TESTS.map((t) => t.title)).size).toBe(8);
  });

  it.each(TESTS.map((t) => [t.id, t] as const))('%s: 질문 8~12개, 보기 2~4개, 보기마다 축 점수가 있다', (_, t) => {
    expect(t.questions.length).toBeGreaterThanOrEqual(8);
    expect(t.questions.length).toBeLessThanOrEqual(12);
    for (const q of t.questions) {
      expect(q.q.length).toBeGreaterThan(4);
      expect(q.o.length).toBeGreaterThanOrEqual(2);
      expect(q.o.length).toBeLessThanOrEqual(4);
      expect(new Set(q.o.map((o) => o[0])).size).toBe(q.o.length);
      for (const [label, fx] of q.o) {
        expect(label.trim().length).toBeGreaterThan(0);
        expect(fx).toMatch(/^([abc]-?\d)( [abc]-?\d)*$/);
        const e = parseEffect(fx);
        expect(Math.abs(e.a) + Math.abs(e.b) + Math.abs(e.c)).toBeGreaterThan(0);
      }
    }
  });

  it.each(TESTS.map((t) => [t.id, t] as const))('%s: 결과 8~16개, 코드 8가지가 빠짐없이 하나씩, 특징 4~5개', (_, t) => {
    expect(t.results.length).toBeGreaterThanOrEqual(8);
    expect(t.results.length).toBeLessThanOrEqual(16);
    const codes = t.results.map((r) => r.code).sort();
    expect(codes).toEqual(['000', '001', '010', '011', '100', '101', '110', '111']);
    expect(new Set(t.results.map((r) => r.id)).size).toBe(t.results.length);
    expect(new Set(t.results.map((r) => r.name)).size).toBe(t.results.length);
    for (const r of t.results) {
      expect(r.traits.length).toBeGreaterThanOrEqual(4);
      expect(r.traits.length).toBeLessThanOrEqual(5);
      expect(new Set(r.traits).size).toBe(r.traits.length);
      expect(r.summary.length).toBeGreaterThan(8);
      expect(r.says.length).toBeGreaterThan(2);
    }
  });

  it('축마다 + 쪽과 - 쪽 보기가 모두 있다(한쪽으로 쏠리지 않음)', () => {
    for (const t of TESTS)
      for (const k of ['a', 'b', 'c'] as const) {
        const vals = t.questions.flatMap((q) => q.o.map((o) => parseEffect(o[1])[k]));
        expect(vals.some((v) => v > 0)).toBe(true);
        expect(vals.some((v) => v < 0)).toBe(true);
      }
  });
});

describe('답 → 결과', () => {
  it.each(TESTS.map((t) => [t.id, t] as const))('%s: 모든 답 조합이 정의된 결과로 가고, 결과 8개 모두 나온다', (_, t) => {
    const sizes = t.questions.map((q) => q.o.length);
    const hit = new Map<string, number>();
    let n = 0;
    for (const a of allAnswers(sizes)) {
      const code = codeOf(t, a);
      hit.set(code, (hit.get(code) ?? 0) + 1);
      n++;
    }
    expect(n).toBe(sizes.reduce((x, y) => x * y, 1));
    expect([...hit.keys()].sort()).toEqual(t.results.map((r) => r.code).sort());
    // 어느 결과도 너무 드물지 않다(전체 조합의 3% 이상)
    for (const c of hit.values()) expect(c / n).toBeGreaterThan(0.03);
  }, 60_000);

  it('같은 답은 늘 같은 결과', () => {
    for (const t of TESTS) {
      let s = 7;
      for (let k = 0; k < 200; k++) {
        const a = t.questions.map((q) => {
          s = (s * 9301 + 49297) % 233280;
          return Math.floor((s / 233280) * q.o.length);
        });
        expect(resultOf(t, a)?.id).toBe(resultOf(t, [...a])?.id);
        expect(resultOf(t, a)).not.toBeNull();
      }
    }
  });

  it('점수가 0으로 같으면 그 축을 마지막으로 움직인 답을 따른다', () => {
    const t = testById('animal')!;
    // a축 질문은 1·4·7·10번
    const tie = [1, 0, 0, 2, 0, 0, 0, 0, 0, 3]; // a: +1 -1 +2 -2 = 0, 마지막 -2 → '0'
    expect(validAnswers(t, tie)).toBe(true);
    expect(codeOf(t, tie)[0]).toBe('0');
    const tie2 = [3, 0, 0, 0, 0, 0, 2, 0, 0, 1]; // a: -2 +2(+b1) -1 +1(+b1) = 0, 마지막 +1 → '1'
    expect(codeOf(t, tie2)[0]).toBe('1');
  });

  it('잘못된 답(길이·범위)은 결과를 내지 않는다', () => {
    const t = TESTS[0];
    expect(resultOf(t, [])).toBeNull();
    expect(resultOf(t, t.questions.map(() => 0).slice(1))).toBeNull();
    expect(resultOf(t, t.questions.map(() => 4))).toBeNull();
    expect(resultOf(t, t.questions.map(() => -1))).toBeNull();
    expect(resultOf(t, t.questions.map(() => 0.5))).toBeNull();
  });
});

describe('궁합', () => {
  it('찰떡·티격태격 표가 대칭이고 빠진 칸이 없다', () => {
    for (const t of TESTS)
      for (const a of t.results) {
        const b = bestOf(t, a);
        const w = worstOf(t, a);
        expect(b).toBeDefined();
        expect(w).toBeDefined();
        expect(b.id).not.toBe(a.id);
        expect(w.id).not.toBe(a.id);
        expect(w.id).not.toBe(b.id);
        expect(bestOf(t, b).id).toBe(a.id);
        expect(worstOf(t, w).id).toBe(a.id);
        for (const c of t.results) {
          expect(tierOf(t, a, c)).toBe(tierOf(t, c, a));
          expect(pairLine(t, a, c)).toBe(pairLine(t, c, a));
          expect(pairLine(t, a, c).length).toBeGreaterThan(10);
        }
      }
  });

  it('유형마다 찰떡 1개, 티격태격 1개, 거울 1개, 편안 5개', () => {
    for (const t of TESTS)
      for (const a of t.results) {
        const tiers = t.results.map((c) => tierOf(t, a, c));
        expect(tiers.filter((x) => x === 'same')).toHaveLength(1);
        expect(tiers.filter((x) => x === 'best')).toHaveLength(1);
        expect(tiers.filter((x) => x === 'worst')).toHaveLength(1);
        expect(tiers.filter((x) => x === 'good')).toHaveLength(5);
      }
  });

  it('조사가 받침에 맞게 붙는다', () => {
    expect(josa('수달', '와과')).toBe('수달과');
    expect(josa('리트리버', '와과')).toBe('리트리버와');
    expect(josa('고양이', '는은')).toBe('고양이는');
    expect(josa('곰', '가이')).toBe('곰이');
    expect(pairLine(TESTS[0], TESTS[0].results[0], TESTS[0].results[1])).toContain('리트리버와');
  });
});

describe('공유 링크', () => {
  it('모든 결과가 링크로 오가며 같은 결과로 돌아온다', () => {
    for (const t of TESTS)
      for (const r of t.results) {
        const s = parseShared(linkQuery(t.id, r.id));
        expect(s?.t.id).toBe(t.id);
        expect(s?.r.id).toBe(r.id);
      }
  });

  it('잘못된 값은 거절한다', () => {
    for (const q of ['', '?t=animal', '?r=otter', '?t=nope&r=otter', '?t=animal&r=leader', '?t=animal&r=', '?t=%E0%A4%A&r=x', `?t=${'a'.repeat(30)}&r=otter`, '?t=__proto__&r=constructor', '?t=animal&r=toString'])
      expect(parseShared(q)).toBeNull();
  });
});

describe('주간 공개 일정', () => {
  it('처음 4개 → 매주 월요일 1개씩 → 8개에서 멈춤', () => {
    expect(openCount('2026-11-01')).toBe(4);
    expect(openCount(BASE_DAY)).toBe(4);
    expect(openCount('2026-12-06')).toBe(4);
    expect(openCount('2026-12-07')).toBe(5);
    expect(openCount('2026-12-14')).toBe(6);
    expect(openCount('2026-12-21')).toBe(7);
    expect(openCount('2026-12-28')).toBe(8);
    expect(openCount('2027-06-01')).toBe(8);
    for (let i = 4; i < 8; i++) expect(new Date(`${openDay(i)}T00:00:00Z`).getUTCDay()).toBe(1);
  });

  it('다음 테스트 D-n, 이번 주 새 테스트 배지', () => {
    expect(nextOpenIn('2026-12-02')).toEqual({ index: 4, days: 5, day: '2026-12-07' });
    expect(nextOpenIn('2026-12-06')?.days).toBe(1);
    expect(nextOpenIn('2026-12-07')).toEqual({ index: 5, days: 7, day: '2026-12-14' });
    expect(nextOpenIn('2026-12-28')).toBeNull();
    expect(newIndex('2026-12-02')).toBe(3);
    expect(newIndex('2026-12-07')).toBe(4);
    expect(newIndex('2027-01-03')).toBe(7);
    expect(newIndex('2027-01-04')).toBe(-1);
  });

  it('한국 시간 자정 경계', () => {
    expect(kstDay(Date.parse('2026-12-06T14:59:59Z'))).toBe('2026-12-06');
    expect(kstDay(Date.parse('2026-12-06T15:00:00Z'))).toBe('2026-12-07');
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(prettyDay('2026-12-07')).toBe('12월 7일 (월)');
  });
});

describe('저장(도감·연속 방문)', () => {
  it('결과 저장 → 글로 바꿔 → 다시 읽으면 같다', () => {
    let d = emptyData();
    d = { ...d, onboarded: true };
    d = recordResult(d, 'animal', 'otter', '2026-12-01');
    d = recordResult(d, 'animal', 'cat', '2026-12-02');
    d = recordResult(d, 'animal', 'otter', '2026-12-02');
    d = recordResult(d, 'food', 'toast', '2026-12-02');
    d = recordVisit(d, '2026-12-01');
    d = recordVisit(d, '2026-12-02');
    d = { ...d, friend: { t: 'love', r: 'sofa' } };
    const back = restore(serialize(d));
    expect(back).toEqual(d);
    expect(back.results.animal).toEqual({ r: 'otter', day: '2026-12-02', seen: ['otter', 'cat'] });
    expect(seenCount(back)).toBe(3);
  });

  it('깨진 값·모르는 테스트·모르는 결과는 버린다', () => {
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨짐')).toEqual(emptyData());
    expect(restore('[]')).toEqual(emptyData());
    const d = restore(JSON.stringify({ onboarded: 'yes', results: { nope: { r: 'x', day: '2026-12-01', seen: [] }, animal: { r: 'leader', day: '2026-12-01' }, food: { r: 'egg', day: 'x' }, office: { r: 'ace', day: '2026-12-01', seen: ['ace', 'zzz', 3] } }, visits: ['2026-12-01', 'bad', '2026-12-01'], friend: { t: 'animal', r: 'ace' } }));
    expect(d.onboarded).toBe(false);
    expect(Object.keys(d.results)).toEqual(['office']);
    expect(d.results.office.seen).toEqual(['ace']);
    expect(d.visits).toEqual(['2026-12-01']);
    expect(d.friend).toBeNull();
  });

  it('연속 방문: 오늘까지 이어진 날 수, 하루 빠지면 다시 1', () => {
    expect(streak([], '2026-12-02')).toBe(0);
    expect(streak(['2026-11-30', '2026-12-01', '2026-12-02'], '2026-12-02')).toBe(3);
    expect(streak(['2026-11-30', '2026-12-01'], '2026-12-02')).toBe(2);
    expect(streak(['2026-11-28', '2026-12-01', '2026-12-02'], '2026-12-02')).toBe(2);
    expect(streak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
    const w = lastWeek(['2026-12-02', '2026-11-29'], '2026-12-02');
    expect(w).toHaveLength(7);
    expect(w[6]).toEqual({ day: '2026-12-02', on: true });
    expect(w.filter((x) => x.on)).toHaveLength(2);
    let d = emptyData();
    for (let i = 0; i < 100; i++) d = recordVisit(d, addDays('2026-01-01', i));
    expect(d.visits.length).toBe(60);
    expect(recordVisit(d, d.visits[59])).toBe(d);
  });
});

describe('그림', () => {
  it('결과 64개 그림이 모두 다르고, 글자가 없다', () => {
    const all = TESTS.flatMap((t) => t.results.map((r) => r.art));
    expect(all).toHaveLength(64);
    expect(new Set(all.map((a) => JSON.stringify(a))).size).toBe(64);
    const svgs = all.map(charSvg);
    expect(new Set(svgs).size).toBe(64);
    for (const s of svgs) {
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/<text|<tspan|[가-힣]/);
      expect(s).not.toContain('undefined');
      expect(s).not.toContain('NaN');
    }
  });
});

describe('검수 주의(금지어)', () => {
  it('금지어 목록이 충분하고 하단 고지는 예외로 통과', () => {
    expect(BANNED.length).toBeGreaterThan(40);
    expect(findBanned(NOTICE)).toEqual([]);
    expect(findBanned('당신은 우울 유형')).toContain('우울');
  });

  it('테스트 데이터 전체(제목·질문·보기·결과)에 금지어가 없다', () => {
    const texts = TESTS.flatMap((t) => [t.title, t.blurb, ...t.questions.flatMap((q) => [q.q, ...q.o.map((o) => o[0])]), ...t.results.flatMap((r) => [r.name, r.summary, r.says, ...r.traits])]);
    const bad = texts.flatMap((s) => findBanned(s).map((w) => `${w} ← ${s}`));
    expect(bad).toEqual([]);
  });

  it('화면 소스 전체에 금지어가 없다(CSS 단위 % 제외)', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|html)$/.test(f) && !/banned\.ts$|\.test\.ts$/.test(f)) files.push(p);
      }
    };
    walk(join(__dirname, '..'));
    walk(join(__dirname, '..', '..', 'index.html').replace(/index\.html$/, 'public'));
    files.push(join(__dirname, '..', '..', 'index.html'));
    expect(files.length).toBeGreaterThan(8);
    const bad: string[] = [];
    for (const f of files) {
      const words = findBanned(readFileSync(f, 'utf8')).filter((w) => w !== '%');
      for (const w of words) bad.push(`${f}: ${w}`);
    }
    expect(bad).toEqual([]);
  });

  it('결과 문구에 지어낸 비율·숫자 통계가 없다', () => {
    for (const t of TESTS) for (const r of t.results) for (const s of [r.summary, ...r.traits]) expect(s).not.toMatch(/\d+\s*(%|퍼센트|명 중)/);
  });

  it('결과 id로 찾기', () => {
    expect(resultById(TESTS[0], 'otter')?.name).toContain('수달');
    expect(resultById(TESTS[0], 'nope')).toBeUndefined();
    expect(testById('nope')).toBeUndefined();
  });
});

describe('독립 검수: 공정성·문구·공개 경계', () => {
  /** 보기마다 축 하나만 움직여야 축끼리 얽히지 않는다 */
  it('보기 하나는 축 하나만 움직인다', () => {
    for (const t of TESTS)
      for (const q of t.questions)
        for (const [label, fx] of q.o) {
          const e = parseEffect(fx);
          expect([e.a, e.b, e.c].filter((v) => v !== 0), `${t.id}: ${label}`).toHaveLength(1);
        }
  });

  /** 사람들이 실제로 고를 법한 답 패턴에서도 결과가 고르게 나온다 */
  it.each(TESTS.map((t) => [t.id, t] as const))('%s: 무난한 보기(B·C)만 고르는 사람도 8유형이 고르게(각 8~18퍼센트) 나온다', (_, t) => {
    const hit = new Map<string, number>();
    const n = 2 ** t.questions.length;
    for (let m = 0; m < n; m++) {
      const a = t.questions.map((_, i) => 1 + ((m >> i) & 1));
      const c = codeOf(t, a);
      hit.set(c, (hit.get(c) ?? 0) + 1);
    }
    expect(hit.size).toBe(8);
    for (const v of hit.values()) {
      expect(v / n).toBeGreaterThan(0.08);
      expect(v / n).toBeLessThan(0.18);
    }
  });

  it('질문 글이 한 테스트 안에서 겹치지 않고, 보기 글은 테스트마다 모두 다르다', () => {
    for (const t of TESTS) {
      expect(new Set(t.questions.map((q) => q.q)).size).toBe(t.questions.length);
      const labels = t.questions.flatMap((q) => q.o.map((o) => o[0]));
      expect(new Set(labels).size, t.id).toBe(labels.length);
    }
  });

  it('결과 이름·요약·한마디가 64개 모두 다르다', () => {
    const all = TESTS.flatMap((t) => t.results);
    for (const k of ['name', 'summary', 'says'] as const) expect(new Set(all.map((r) => r[k])).size).toBe(all.length);
  });

  it('공개 경계: 12/7(월) 한국 시간 0시 전후, 12/28 이후 모두 열림', () => {
    const at = (iso: string) => openCount(kstDay(Date.parse(iso)));
    expect(at('2026-12-06T14:59:59Z')).toBe(4); // 12/6 23:59:59 KST
    expect(at('2026-12-06T15:00:00Z')).toBe(5); // 12/7 00:00 KST
    expect(at('2026-12-13T14:59:59Z')).toBe(5);
    expect(at('2026-12-13T15:00:00Z')).toBe(6);
    expect(at('2026-12-27T14:59:59Z')).toBe(7);
    expect(at('2026-12-27T15:00:00Z')).toBe(8);
    expect(at('2027-12-31T00:00:00Z')).toBe(8);
    expect(nextOpenIn(kstDay(Date.parse('2026-12-06T14:59:59Z')))).toEqual({ index: 4, days: 1, day: '2026-12-07' });
    expect(nextOpenIn(kstDay(Date.parse('2026-12-27T15:00:00Z')))).toBeNull();
    expect([4, 5, 6, 7].map(openDay)).toEqual(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
  });
});
