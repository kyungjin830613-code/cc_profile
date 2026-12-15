import { describe, expect, it } from 'vitest';
import {
  addPoint,
  canUndo,
  cleanName,
  compute,
  emptyData,
  midSwapNow,
  nextSet,
  preset,
  restore,
  serialize,
  setWinner,
  setsToWin,
  toRecord,
  undo,
  whenText,
  type Match,
  type Side,
  type SportId,
} from './score';

const NOW = Date.parse('2026-12-15T20:00:00+09:00');
const mk = (sport: SportId, first: Side = 0, patch: Partial<Match['rule']> = {}): Match => ({ rule: { ...preset(sport), ...patch }, names: ['A팀', 'B팀'], first, points: [[]], startedAt: NOW });
/** 점수 순서대로 넣기 */
const play = (m: Match, seq: Side[]): Match => seq.reduce((x, s) => addPoint(x, s), m);
const rep = (s: Side, n: number): Side[] => Array(n).fill(s);
/** a:b 까지 번갈아 비슷하게 넣기(끝나지 않게) */
const toScore = (m: Match, a: number, b: number): Match => {
  const seq: Side[] = [];
  let x = 0;
  let y = 0;
  while (x < a || y < b) {
    if (x < a && (x <= y || y >= b)) {
      seq.push(0);
      x++;
    } else {
      seq.push(1);
      y++;
    }
  }
  return play(m, seq);
};

describe('세트 승자', () => {
  it('목표 + 2점 차', () => {
    expect(setWinner(21, 19, 21, 2, 30)).toBe(0);
    expect(setWinner(21, 20, 21, 2, 30)).toBeNull();
    expect(setWinner(22, 20, 21, 2, 30)).toBe(0);
  });
  it('최대 점수(배드민턴 30)', () => {
    expect(setWinner(30, 29, 21, 2, 30)).toBe(0);
    expect(setWinner(29, 30, 21, 2, 30)).toBe(1);
  });
  it('1점 차 규칙', () => {
    expect(setWinner(15, 14, 15, 1, null)).toBe(0);
  });
  it('이기려면 필요한 세트', () => {
    expect([1, 3, 5, 7].map(setsToWin)).toEqual([1, 2, 3, 4]);
  });
});

describe('배드민턴', () => {
  it('21점 + 2점 차로 세트가 끝난다', () => {
    const s = compute(toScore(mk('badminton'), 21, 19));
    expect(s.setOver).toBe(0);
    expect(s.won).toEqual([1, 0]);
  });
  it('20:20 듀스 → 22:20', () => {
    let m = toScore(mk('badminton'), 20, 20);
    expect(compute(m).status).toEqual({ kind: 'deuce' });
    m = play(m, [0]);
    expect(compute(m).status).toEqual({ kind: 'set', side: 0 });
    m = play(m, [0]);
    expect(compute(m).setOver).toBe(0);
  });
  it('29:29에서 30점이면 끝', () => {
    const m = play(toScore(mk('badminton'), 29, 29), [1]);
    expect(compute(m).setOver).toBe(1);
  });
  it('서브는 득점한 쪽', () => {
    const m = mk('badminton', 1);
    expect(compute(m).server).toBe(1);
    expect(compute(play(m, [0])).server).toBe(0);
    expect(compute(play(m, [0, 1])).server).toBe(1);
  });
  it('다음 세트 첫 서브는 앞 세트 이긴 쪽', () => {
    const m = nextSet(play(mk('badminton', 0), rep(1, 21)));
    expect(compute(m).setNo).toBe(1);
    expect(compute(m).server).toBe(1);
  });
  it('2세트 연속 이기면 경기 끝(매치 포인트 표시)', () => {
    let m = nextSet(play(mk('badminton'), rep(0, 21)));
    m = play(m, rep(0, 20));
    expect(compute(m).status).toEqual({ kind: 'match', side: 0 });
    m = play(m, [0]);
    const s = compute(m);
    expect(s.matchOver).toBe(0);
    expect(s.done).toEqual([{ a: 21, b: 0, winner: 0 }]);
    expect(s.cur).toEqual([21, 0]);
  });
  it('끝난 세트·경기에는 점수가 더해지지 않는다', () => {
    const m = play(mk('badminton'), rep(0, 21));
    expect(addPoint(m, 1)).toBe(m);
  });
  it('마지막 세트 11점에 코트 바꾸기', () => {
    let m = nextSet(play(mk('badminton'), rep(0, 21)));
    m = nextSet(play(m, rep(1, 21)));
    const before = compute(toScore(m, 10, 7));
    const after = compute(play(toScore(m, 10, 7), [0]));
    expect(midSwapNow(before, after, m.rule)).toBe(true);
    expect(midSwapNow(compute(toScore(m, 11, 7)), compute(toScore(m, 12, 7)), m.rule)).toBe(false);
  });
  it('마지막 세트가 아니면 코트 바꾸기 안내 없음', () => {
    const m = mk('badminton');
    expect(midSwapNow(compute(toScore(m, 10, 0)), compute(toScore(m, 11, 0)), m.rule)).toBe(false);
  });
});

describe('탁구', () => {
  it('서브는 2점마다 교대', () => {
    const m = mk('tabletennis', 0);
    const servers = [];
    let x = m;
    for (let i = 0; i < 8; i++) {
      servers.push(compute(x).server);
      x = play(x, [i % 3 === 0 ? 0 : 1]);
    }
    expect(servers).toEqual([0, 0, 1, 1, 0, 0, 1, 1]);
  });
  it('10:10부터는 1점마다 교대, 첫 서버부터', () => {
    let m = toScore(mk('tabletennis', 1), 10, 10);
    expect(compute(m).status).toEqual({ kind: 'deuce' });
    expect(compute(m).server).toBe(1);
    m = play(m, [0]);
    expect(compute(m).server).toBe(0);
    m = play(m, [1]);
    expect(compute(m).server).toBe(1);
    m = play(m, [1]);
    expect(compute(m).server).toBe(0);
  });
  it('11점에 끝, 다음 세트 첫 서브는 번갈아', () => {
    let m = play(mk('tabletennis', 0), rep(1, 11));
    expect(compute(m).setOver).toBe(1);
    m = nextSet(m);
    expect(compute(m).server).toBe(1);
    m = nextSet(play(m, rep(0, 11)));
    expect(compute(m).server).toBe(0);
  });
  it('5세트 3선승', () => {
    let m = mk('tabletennis');
    for (let i = 0; i < 2; i++) m = nextSet(play(m, rep(0, 11)));
    m = play(m, rep(0, 11));
    expect(compute(m).matchOver).toBe(0);
    expect(nextSet(m)).toBe(m);
  });
});

describe('배구', () => {
  it('25점 세트, 마지막(5세트)은 15점', () => {
    let m = mk('volleyball');
    for (const s of [0, 1, 0, 1] as Side[]) m = nextSet(play(m, rep(s, 25)));
    expect(compute(m).setNo).toBe(4);
    m = play(m, rep(1, 15));
    expect(compute(m).matchOver).toBe(1);
  });
  it('3세트 경기는 3세트가 15점', () => {
    let m = mk('volleyball', 0, { bestOf: 3 });
    m = nextSet(play(m, rep(0, 25)));
    m = nextSet(play(m, rep(1, 25)));
    m = play(m, rep(0, 14));
    expect(compute(m).status).toEqual({ kind: 'match', side: 0 });
  });
  it('24:24 듀스', () => {
    expect(compute(toScore(mk('volleyball'), 24, 24)).status).toEqual({ kind: 'deuce' });
  });
});

describe('직접 정하기', () => {
  it('1점 차·n점마다 교대', () => {
    const m = mk('custom', 0, { target: 7, winBy: 1, serve: { kind: 'every', n: 3 } });
    expect(compute(play(m, [0, 0, 0])).server).toBe(1);
    expect(compute(toScore(m, 7, 6)).setOver).toBe(0);
  });
});

describe('되돌리기', () => {
  it('마지막 점수를 뺀다', () => {
    const m = play(mk('badminton'), [0, 1, 1]);
    expect(compute(undo(m)).cur).toEqual([1, 1]);
  });
  it('새 세트 직후 되돌리면 세트 끝 화면으로', () => {
    const m = nextSet(play(mk('badminton'), rep(0, 21)));
    const u = undo(m);
    expect(compute(u).setOver).toBe(0);
    expect(compute(undo(u)).cur).toEqual([20, 0]);
  });
  it('처음엔 되돌릴 게 없다', () => {
    const m = mk('badminton');
    expect(canUndo(m)).toBe(false);
    expect(undo(m)).toEqual(m);
  });
});

describe('기록', () => {
  it('세트 점수와 승자', () => {
    let m = nextSet(play(mk('badminton'), [...rep(1, 5), ...rep(0, 21)]));
    m = play(m, rep(0, 21));
    const r = toRecord(m, NOW);
    expect(r.sets).toEqual([
      [21, 5],
      [21, 0],
    ]);
    expect(r.winner).toBe(0);
  });
  it('중간에 그만두면 승자 없음', () => {
    expect(toRecord(play(mk('tabletennis'), [0, 1, 0]), NOW)).toMatchObject({ sets: [[2, 1]], winner: null });
  });
  it('시간 글(한국 시간)', () => {
    expect(whenText(NOW, NOW)).toBe('오늘 오후 8:00');
    expect(whenText(NOW - 86400000, NOW)).toBe('어제 오후 8:00');
    expect(whenText(Date.parse('2026-03-02T10:00:00+09:00'), NOW)).toBe('3월 2일');
    expect(whenText(Date.parse('2025-03-02T10:00:00+09:00'), NOW)).toBe('2025년 3월 2일');
  });
  it('팀 이름 10자', () => {
    expect([...cleanName('가나다라마바사아자차카')].length).toBe(10);
  });
});

describe('저장 복원', () => {
  it('빈 값', () => {
    expect(restore(null).data).toEqual(emptyData());
  });
  it('깨진 값', () => {
    expect(restore('nope').broken).toBe(true);
  });
  it('왕복', () => {
    const m = nextSet(play(mk('tabletennis'), rep(0, 11)));
    const d = { ...emptyData(), match: play(m, [1, 1]), records: [toRecord(m, NOW)], setup: { sport: 'tabletennis' as const, names: ['민수', '지영'] as [string, string], bestOf: 5 as const, first: 1 as const, rule: preset('tabletennis') } };
    expect(restore(serialize(d)).data).toEqual(d);
  });
  it('끝난 세트 뒤에 붙은 점수는 정리', () => {
    const raw = JSON.stringify({ v: 1, match: { rule: preset('badminton'), names: ['a', 'b'], first: 0, points: [[...rep(0, 25)]], startedAt: NOW } });
    const { data } = restore(raw);
    expect(data.match!.points[0].length).toBe(21);
  });
  it('이상한 경기·기록은 버린다', () => {
    const raw = JSON.stringify({ v: 1, match: { rule: { sport: 'golf' }, names: ['a', 'b'], first: 0, points: [] }, records: [{ id: 'x', sport: 'badminton', names: ['a', 'b'], sets: [[21, 3], ['a', 1]], winner: 0, at: NOW }, { id: 'x' }, null] });
    const { data } = restore(raw);
    expect(data.match).toBeNull();
    expect(data.records).toHaveLength(1);
    expect(data.records[0].sets).toEqual([[21, 3]]);
  });
  it('규칙 값 범위', () => {
    const raw = JSON.stringify({ v: 1, match: { rule: { sport: 'custom', target: 999, winBy: 5, cap: 3, bestOf: 4, serve: { kind: 'every', n: 99 } }, names: ['', ''], first: 1, points: [[0, 2, 1]] } });
    const m = restore(raw).data.match!;
    expect(m.rule).toMatchObject({ target: 15, winBy: 2, cap: null, bestOf: 3, serve: { kind: 'every', n: 2 } });
    expect(m.names).toEqual(['A팀', 'B팀']);
    expect(m.points).toEqual([[0, 1]]);
  });
});
