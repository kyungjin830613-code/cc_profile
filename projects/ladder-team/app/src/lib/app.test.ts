import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CODE_ALPHABET, SEED_MAX, codeOf, makeSeed, prettyCode, rng, seedOf } from './rng';
import { DUTY, LADDER_MAX, PASS, buildLadder, labelsFor, outcomes, rowsFor, trace } from './ladder';
import { TEAM_LOOK, checkTeams, livePairs, makeOrder, makeTeams, teamCount, teamName, type TeamSet } from './teams';
import { EXAMPLE_NAMES, NAMES_MAX, addNames, cleanName, josa, namesSummary } from './names';
import { BACKUP_KEY, LISTS_MAX, STORE_KEY, emptyData, restore, saveList, serialize, sigOf, type Data } from './store';
import { CODE_NOTE, FAIR_NOTE, ladderText, orderText, teamsText } from './share';
import { PERSON_COLORS } from './look';

const six = [...EXAMPLE_NAMES];
const isPerm = (xs: number[], n: number) => [...xs].sort((a, b) => a - b).join(',') === Array.from({ length: n }, (_, i) => i).join(',');
const team = (p: Partial<TeamSet> = {}): TeamSet => ({ by: 'count', count: 2, size: 3, pairs: [], ...p });
const flat = (t: string[][]) => t.flat().sort();

afterEach(() => vi.restoreAllMocks());

describe('결과 코드·난수', () => {
  it('코드 ↔ 시작값이 서로 돌아온다', () => {
    for (const s of [0, 1, 31, 32, 123456, SEED_MAX - 1]) expect(seedOf(codeOf(s))).toBe(s);
  });
  it('코드는 6글자, 헷갈리는 글자(0·O·1·I) 없음', () => {
    expect(codeOf(987654321)).toHaveLength(6);
    expect(CODE_ALPHABET).toHaveLength(32);
    expect(CODE_ALPHABET).not.toMatch(/[01OI]/);
  });
  it('소문자·하이픈·공백도 읽는다', () => {
    const c = codeOf(424242);
    expect(seedOf(prettyCode(c).toLowerCase())).toBe(424242);
    expect(seedOf(` ${c.slice(0, 3)} ${c.slice(3)} `)).toBe(424242);
    expect(prettyCode('K7M2QX')).toBe('K7M-2QX');
  });
  it('잘못된 코드는 null', () => {
    expect(seedOf('')).toBeNull();
    expect(seedOf('ABCDE')).toBeNull();
    expect(seedOf('ABCDEFG')).toBeNull();
    expect(seedOf('ABCDE0')).toBeNull();
    expect(seedOf('가나다라마바')).toBeNull();
  });
  it('같은 시작값 → 같은 수열, 다른 salt → 다른 수열', () => {
    const a = rng(77), b = rng(77), c = rng(77, 9);
    const sa = [a.u32(), a.u32(), a.u32()];
    expect([b.u32(), b.u32(), b.u32()]).toEqual(sa);
    expect([c.u32(), c.u32(), c.u32()]).not.toEqual(sa);
  });
  it('int(n)은 0..n-1, 고르게', () => {
    const r = rng(5);
    const cnt = [0, 0, 0];
    for (let k = 0; k < 9000; k++) {
      const v = r.int(3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(3);
      cnt[v]++;
    }
    for (const c of cnt) expect(Math.abs(c - 3000)).toBeLessThan(250);
    expect(r.int(1)).toBe(0);
  });
  it('shuffle은 원본을 바꾸지 않고 같은 것들을 섞는다', () => {
    const src = [1, 2, 3, 4, 5];
    const out = rng(3).shuffle(src);
    expect(src).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual(src);
  });
  it('새 시작값은 crypto.getRandomValues에서', () => {
    const spy = vi.spyOn(globalThis.crypto, 'getRandomValues');
    const s = makeSeed();
    expect(spy).toHaveBeenCalled();
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThan(SEED_MAX);
  });
  it('crypto가 없어도 범위 안의 값', () => {
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(() => {
      throw new Error('x');
    });
    const s = makeSeed();
    expect(Number.isInteger(s) && s >= 0 && s < SEED_MAX).toBe(true);
  });
});

describe('사다리', () => {
  it('같은 코드면 같은 사다리(공유한 결과가 그대로 나온다)', () => {
    expect(buildLadder(6, 1234)).toEqual(buildLadder(6, 1234));
    expect(buildLadder(6, 1234)).not.toEqual(buildLadder(6, 1235));
  });
  it('가로줄은 옆 칸과 붙지 않고, 모든 칸 사이에 하나 이상', () => {
    for (let s = 0; s < 300; s++) {
      for (const n of [2, 3, 7, 12]) {
        const l = buildLadder(n, s * 7919);
        for (const row of l.rungs) for (let g = 1; g < row.length; g++) expect(row[g] && row[g - 1]).toBe(false);
        for (let g = 0; g < n - 1; g++) expect(l.rungs.some((row) => row[g])).toBe(true);
      }
    }
  });
  it('사람 수는 2~12로 맞춘다', () => {
    expect(buildLadder(1, 1).n).toBe(2);
    expect(buildLadder(20, 1).n).toBe(LADDER_MAX);
    expect(rowsFor(3)).toBeLessThan(rowsFor(12));
    expect(buildLadder(5, 8).rows).toBe(buildLadder(5, 8).rungs.length);
  });
  it('결과는 겹치지 않는다(한 사람에 한 칸)', () => {
    for (let s = 0; s < 200; s++) {
      const l = buildLadder(12, s);
      expect(isPerm(outcomes(l), 12)).toBe(true);
      expect(isPerm(l.bottom, 12)).toBe(true);
    }
  });
  it('줄 따라가기: 위에서 시작해 맨 아래에서 끝난다', () => {
    const l = buildLadder(5, 99);
    const t = trace(l, 2);
    expect(t.path[0]).toEqual([2, -1]);
    expect(t.path[t.path.length - 1]).toEqual([t.end, l.rows]);
    // 가로로 움직일 때는 한 칸씩
    for (let k = 1; k < t.path.length; k++) expect(Math.abs(t.path[k][0] - t.path[k - 1][0])).toBeLessThanOrEqual(1);
  });
  it('공정함: 어느 자리에서 출발해도 각 결과가 나올 확률이 같다(4명 × 8000번)', () => {
    const N = 4, R = 8000;
    const cnt = Array.from({ length: N }, () => Array(N).fill(0));
    for (let s = 0; s < R; s++) outcomes(buildLadder(N, s * 2654435761 % SEED_MAX)).forEach((o, i) => cnt[i][o]++);
    for (const row of cnt) for (const c of row) expect(Math.abs(c / R - 1 / N)).toBeLessThan(0.025);
  });
  it('결과 칸: 당번 정하기(기본 1명)', () => {
    expect(labelsFor({ preset: 'duty', duty: 1, labels: [] }, 5)).toEqual([DUTY, PASS, PASS, PASS, PASS]);
    expect(labelsFor({ preset: 'duty', duty: 9, labels: [] }, 3)).toEqual([DUTY, DUTY, PASS]);
    expect(labelsFor({ preset: 'duty', duty: 0, labels: [] }, 3)).toEqual([DUTY, PASS, PASS]);
  });
  it('결과 칸: 순서·직접 쓰기(빈 칸은 통과)', () => {
    expect(labelsFor({ preset: 'order', duty: 1, labels: [] }, 3)).toEqual(['1번', '2번', '3번']);
    expect(labelsFor({ preset: 'custom', duty: 1, labels: ['청소', ' ', '발표'] }, 4)).toEqual(['청소', PASS, '발표', PASS]);
  });
  it('사람 색 12개 모두 다르다', () => {
    expect(new Set(PERSON_COLORS).size).toBe(12);
  });
});

describe('팀 나누기', () => {
  it('2팀: 모두 한 번씩, 인원 차이 1 이하', () => {
    const r = makeTeams(six.concat('유나'), team(), 11);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    expect(flat(r.teams)).toEqual([...six, '유나'].sort());
    expect(r.teams.map((t) => t.length)).toEqual([4, 3]);
  });
  it('n명씩: 10명 4명씩 → 3팀(4·3·3)', () => {
    const names = Array.from({ length: 10 }, (_, i) => `사람${i}`);
    expect(teamCount(10, team({ by: 'size', size: 4 }))).toBe(3);
    const r = makeTeams(names, team({ by: 'size', size: 4 }), 3);
    expect(r.kind === 'ok' && r.teams.map((t) => t.length)).toEqual([4, 3, 3]);
  });
  it('같은 코드 → 같은 팀', () => {
    expect(makeTeams(six, team({ count: 3 }), 500)).toEqual(makeTeams(six, team({ count: 3 }), 500));
  });
  it('같은 팀 금지를 지킨다(300번)', () => {
    const set = team({ count: 3, pairs: [{ a: '지수', b: '하늘', kind: 'apart' }, { a: '도윤', b: '민지', kind: 'apart' }] });
    for (let s = 0; s < 300; s++) {
      const r = makeTeams(six, set, s);
      if (r.kind !== 'ok') throw new Error(r.msg);
      for (const t of r.teams) {
        expect(t.includes('지수') && t.includes('하늘')).toBe(false);
        expect(t.includes('도윤') && t.includes('민지')).toBe(false);
      }
    }
  });
  it('꼭 같은 팀을 지킨다(이어진 묶음도)', () => {
    const set = team({ count: 2, pairs: [{ a: '지수', b: '하늘', kind: 'together' }, { a: '하늘', b: '도윤', kind: 'together' }] });
    for (let s = 0; s < 200; s++) {
      const r = makeTeams(six, set, s);
      if (r.kind !== 'ok') throw new Error(r.msg);
      expect(r.teams.some((t) => ['지수', '하늘', '도윤'].every((x) => t.includes(x)))).toBe(true);
    }
  });
  it('조건이 서로 부딪히면 이유를 알린다', () => {
    const r = makeTeams(six, team({ pairs: [{ a: '지수', b: '하늘', kind: 'together' }, { a: '지수', b: '하늘', kind: 'apart' }] }), 1);
    expect(r.kind === 'err' && r.msg).toMatch(/함께 걸려/);
  });
  it('꼭 같은 팀 묶음이 한 팀보다 크면 알린다', () => {
    const r = makeTeams(['가', '나', '다', '라'], team({ pairs: [{ a: '가', b: '나', kind: 'together' }, { a: '나', b: '다', kind: 'together' }] }), 1);
    expect(r.kind === 'err' && r.msg).toMatch(/한 팀 인원\(2명\)보다 많아요/);
  });
  it('지킬 수 없는 금지 조건(셋이 서로 금지, 2팀)은 알린다', () => {
    const r = makeTeams(['가', '나', '다', '라'], team({ pairs: [{ a: '가', b: '나', kind: 'apart' }, { a: '나', b: '다', kind: 'apart' }, { a: '가', b: '다', kind: 'apart' }] }), 1);
    expect(r.kind === 'err' && r.msg).toMatch(/조건을 모두 지키며/);
  });
  it('인원·팀 수 확인', () => {
    expect(checkTeams(['가', '나', '다'], team())?.msg).toMatch(/4명 이상/);
    expect(checkTeams(six, team({ by: 'size', size: 6 }))?.msg).toMatch(/한 팀뿐/);
    expect(checkTeams(Array.from({ length: 18 }, (_, i) => `p${i}`), team({ by: 'size', size: 2 }))?.msg).toMatch(/8개까지/);
    expect(checkTeams(six, team({ count: 7 }))?.msg).toMatch(/만들 수 없어요/);
    expect(checkTeams(six, team({ count: 3 }))).toBeNull();
  });
  it('공정함: 조건이 없으면 한 사람이 1팀에 들어갈 확률이 반반', () => {
    let first = 0;
    const R = 4000;
    for (let s = 0; s < R; s++) {
      const r = makeTeams(six, team(), s * 7 + 1);
      if (r.kind === 'ok' && r.teams[0].includes('지수')) first++;
    }
    expect(Math.abs(first / R - 0.5)).toBeLessThan(0.03);
  });
  it('명단에 없는 사람·같은 짝은 조건에서 뺀다', () => {
    const lp = livePairs(['가', '나', '다'], [
      { a: '가', b: '나', kind: 'apart' },
      { a: '나', b: '가', kind: 'apart' },
      { a: '가', b: '없음', kind: 'apart' },
      { a: '다', b: '다', kind: 'together' },
    ]);
    expect(lp).toEqual([{ a: '가', b: '나', kind: 'apart' }]);
  });
  it('팀 이름·색 8개', () => {
    expect(teamName(0)).toBe('1팀 호랑이');
    expect(TEAM_LOOK).toHaveLength(8);
    expect(new Set(TEAM_LOOK.map((t) => t.emoji)).size).toBe(8);
  });
});

describe('순서 정하기', () => {
  it('모두 한 번씩, 같은 코드면 같은 순서', () => {
    const o = makeOrder(six, 42);
    expect([...o].sort()).toEqual([...six].sort());
    expect(makeOrder(six, 42)).toEqual(o);
  });
  it('공정함: 1번이 될 확률이 모두 같다', () => {
    const cnt: Record<string, number> = {};
    const R = 6000;
    for (let s = 0; s < R; s++) {
      const f = makeOrder(six, s)[0];
      cnt[f] = (cnt[f] ?? 0) + 1;
    }
    for (const nm of six) expect(Math.abs(cnt[nm] / R - 1 / 6)).toBeLessThan(0.02);
  });
});

describe('이름 넣기', () => {
  it('쉼표·줄바꿈으로 여러 명(이름 안 띄어쓰기는 살림)', () => {
    expect(addNames([], '김 지수, 이 하늘\n도윤').added).toEqual(['김 지수', '이 하늘', '도윤']);
  });
  it('쉼표가 없으면 띄어쓰기로 나눈다', () => {
    expect(addNames([], '지수 하늘  도윤').names).toEqual(['지수', '하늘', '도윤']);
  });
  it('같은 이름은 빼고 알린다', () => {
    const r = addNames(['지수'], '지수, 하늘, 하늘');
    expect(r.names).toEqual(['지수', '하늘']);
    expect(r.dup).toEqual(['지수', '하늘']);
  });
  it('8자까지 자르고 알린다', () => {
    const r = addNames([], '아주아주긴이름입니다');
    expect(r.names).toEqual(['아주아주긴이름입']);
    expect(r.cut).toHaveLength(1);
  });
  it(`${NAMES_MAX}명까지`, () => {
    const many = Array.from({ length: 35 }, (_, i) => `p${i}`).join(',');
    const r = addNames([], many);
    expect(r.names).toHaveLength(NAMES_MAX);
    expect(r.full).toBe(true);
  });
  it('제어 문자·빈 이름은 버린다', () => {
    expect(cleanName('\u0007지수\t ')).toBe('지수');
    expect(addNames([], ' , ,, ').added).toEqual([]);
  });
  it('명단 요약', () => {
    expect(namesSummary(six)).toBe('지수·하늘·도윤 외 3명');
    expect(namesSummary(['가'])).toBe('가');
    expect(namesSummary([])).toBe('비어 있어요');
  });
  it('조사(은/는, 을/를)', () => {
    expect(josa('준호', '은', '는')).toBe('는');
    expect(josa('하늘', '은', '는')).toBe('은');
    expect(josa('Amy', '을', '를')).toBe('를');
    expect(josa('3', '은', '는')).toBe('은');
  });
});

describe('저장·복원', () => {
  it('키 이름', () => {
    expect(STORE_KEY).toBe('sadari-team.v1');
    expect(BACKUP_KEY).toBe('sadari-team.backup');
  });
  it('처음엔 빈 값, 사다리·당번 1명', () => {
    const r = restore(null);
    expect(r.keep).toBeNull();
    expect(r.data.mode).toBe('ladder');
    expect(r.data.ladder).toEqual({ preset: 'duty', duty: 1, labels: [] });
  });
  it('깨진 값은 백업으로 넘긴다', () => {
    expect(restore('{broken')).toEqual({ data: emptyData(), keep: '{broken' });
    expect(restore('[1,2]').keep).toBe('[1,2]');
  });
  it('모르는 버전은 백업으로 넘긴다', () => {
    const raw = JSON.stringify({ v: 2, names: ['가'] });
    expect(restore(raw)).toEqual({ data: emptyData(), keep: raw });
  });
  it('저장 → 복원이 그대로', () => {
    const d: Data = { ...emptyData(), mode: 'team', names: six, team: team({ count: 3, pairs: [{ a: '지수', b: '하늘', kind: 'apart' }] }), runs: { team: { seed: 7, sig: 'x' } }, lists: [{ id: 'l1', title: '친구 모임', names: six }] };
    expect(restore(serialize(d))).toEqual({ data: d, keep: null });
  });
  it('이상한 칸은 고치고 읽는다', () => {
    const raw = JSON.stringify({
      v: 1,
      mode: 'dance',
      names: ['지수', '지수', 3, '', '하늘'],
      ladder: { preset: 'x', duty: 99, labels: ['아주아주긴결과칸이름', 5] },
      team: { by: 'size', count: 99, size: 0, pairs: [{ a: '가', b: '가', kind: 'apart' }, { a: '가', b: '나', kind: 'love' }, { a: '가', b: '나', kind: 'together' }] },
      runs: { ladder: { seed: -1, sig: 'a' }, team: { seed: 5, sig: 'b' }, order: 'x' },
      lists: [{ id: 'l1', title: '', names: ['가'] }, { id: 'l1', title: '둘', names: ['나'] }, { id: '!', title: 'x', names: ['다'] }, { id: 'l2', title: '빈', names: [] }],
    });
    const { data } = restore(raw);
    expect(data.mode).toBe('ladder');
    expect(data.names).toEqual(['지수', '하늘']);
    expect(data.ladder).toEqual({ preset: 'duty', duty: 1, labels: ['아주아주긴결과칸', ''] });
    expect(data.team).toEqual({ by: 'size', count: 2, size: 3, pairs: [{ a: '가', b: '나', kind: 'together' }] });
    expect(data.runs).toEqual({ team: { seed: 5, sig: 'b' } });
    expect(data.lists).toEqual([{ id: 'l1', title: '내 명단', names: ['가'] }]);
  });
  it('명단 저장: 새로 더하기·같은 이름은 바꾸기·10개까지', () => {
    let d = emptyData();
    d = saveList(d, '가족', ['가', '나']).data;
    const r = saveList(d, '가족', ['다']);
    expect(r.replaced).toBe(true);
    expect(r.data.lists).toEqual([{ id: 'l1', title: '가족', names: ['다'] }]);
    for (let k = 0; k < 12; k++) d = saveList(d, `모임${k}`, ['가']).data;
    expect(d.lists).toHaveLength(LISTS_MAX);
    expect(d.lists[0].title).toBe('모임11');
    expect(saveList(emptyData(), '   ', ['가']).data.lists[0].title).toBe('내 명단');
  });
  it('결과 열쇠: 명단·결과 칸·설정이 바뀌면 달라진다', () => {
    const d = { ...emptyData(), names: six };
    const base = sigOf(d, 'ladder', ['당번', '통과']);
    expect(sigOf({ ...d, names: [...six].reverse() }, 'ladder', ['당번', '통과'])).not.toBe(base);
    expect(sigOf(d, 'ladder', ['청소', '통과'])).not.toBe(base);
    expect(sigOf({ ...d, team: team({ count: 3 }) }, 'team')).not.toBe(sigOf(d, 'team'));
    expect(sigOf(d, 'order')).not.toBe(sigOf(d, 'team'));
  });
  it('결과 열쇠: 명단에 없는 사람의 짝 조건은 영향 없음', () => {
    const d = { ...emptyData(), names: six };
    expect(sigOf({ ...d, team: team({ pairs: [{ a: '없음', b: '지수', kind: 'apart' }] }) }, 'team')).toBe(sigOf(d, 'team'));
  });
});

describe('공유 글', () => {
  it('사다리: 적게 받은 결과(당번)를 먼저, 코드·공정 안내 포함', () => {
    const t = ladderText(['지수', '하늘', '도윤'], ['당번', '통과', '통과'], [1, 0, 2], 0);
    const lines = t.split('\n');
    expect(lines[0]).toBe('사다리 결과 (3명)');
    expect(lines[2]).toBe('당번: 하늘');
    expect(lines[3]).toBe('통과: 지수, 도윤');
    expect(t).toContain('결과 코드 222-222');
    expect(t).toContain(CODE_NOTE);
    expect(t).toContain(FAIR_NOTE);
  });
  it('팀: 팀마다 한 줄', () => {
    const t = teamsText([['지수', '하늘'], ['도윤', '민지']], 1, 'https://x');
    expect(t).toContain('🐯 1팀 호랑이 (2명): 지수, 하늘');
    expect(t).toContain('🐳 2팀 고래 (2명): 도윤, 민지');
    expect(t.split('\n')[0]).toBe('팀 나누기 결과 (4명 · 2팀)');
    expect(t.endsWith('https://x')).toBe(true);
  });
  it('순서: 1번부터', () => {
    const t = orderText(['하늘', '지수'], 5);
    expect(t).toContain('1. 하늘\n2. 지수');
  });
});

describe('정책·호환 점검(소스 검사)', () => {
  const files = (dir: string): [string, string][] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_preview' ? [] : files(join(dir, e.name))) : /\.(tsx?|css)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [[e.name, readFileSync(join(dir, e.name), 'utf8')] as [string, string]] : []));
  const src = files(join(__dirname, '..'));
  const all = [...src.map(([, s]) => s), readFileSync(join(__dirname, '../../index.html'), 'utf8'), readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8')].join('\n');
  it('돈·내기 관련 말 없음(내기·벌금·도박·베팅·판돈·술값·원 걸기 등)', () => {
    expect(all).not.toMatch(/내기|벌금|도박|베팅|배팅|판돈|술값|원 ?걸기|돈 ?걸기|복불복|벌칙|당첨|꽝|상금|경품/);
  });
  it('게임처럼 보이는 말 없음(점수·레벨·랭킹·게임)', () => {
    expect(all).not.toMatch(/게임|점수|레벨|랭킹|순위표|보상/);
  });
  it('서버 전송·광고·결제·로그인·알림 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(\s*['"`]http|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame|requestNotification|Notification\./);
  });
  it('외부 링크 없음', () => {
    expect(all).not.toMatch(/href=["']https?:|window\.open\(|openURL/);
  });
  it('공정한 난수(crypto.getRandomValues)를 쓰고 안내한다', () => {
    expect(all).toContain('crypto.getRandomValues');
    expect(all).toContain('공정하게 섞었어요');
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'sadari-team'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('sadari-team');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'sadari-team'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    expect(readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8')).toContain("'safari15'");
  });
  it('예시 이름은 흔한 이름만', () => {
    expect(EXAMPLE_NAMES).toEqual(['지수', '하늘', '도윤', '민지', '준호', '서연']);
  });
});
