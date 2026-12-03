import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { canPlace, clearLines, emptyBoard, fitsAnywhere, fullLines, idx, place, placements, previewLines, SIZE } from './board';
import { addDays, addRecord, type Streak, bestDaily, bumpStreak, canPlayScored, currentStreak, daysBetween, EMPTY_STREAK, kstDateKey, msUntilKstMidnight, prettyDate } from './daily';
import { openDaily, openFree, withGame } from './flow';
import { canContinue, comboMultiplier, continueGame, dealSet, firstMove, hasMove, isValidGame, lineBonus, newGame, placeFromTray, scoreFor, COMBO_GRACE, type GameState } from './game';
import { isUnlocked, newlyUnlocked, PALETTES, progress, reqText, unlockedIds } from './palettes';
import { PIECES, pieceById, PIECES_SMALL_FIRST } from './pieces';
import { dailySeed, hashString, nextRandom, Rng } from './rng';
import { defaultSave, finishGame, parseSave, SAVE_KEY } from './store';
import { cardLayout, cardMessage, cardTexts } from './shareLayout';

const P = (id: string) => pieceById(id)!;
/** 판 그림: '#' 찬 칸, '.' 빈칸 (8줄) */
function boardFrom(art: string): number[] {
  const rows = art.trim().split('\n').map((l) => l.trim());
  const b = emptyBoard();
  rows.forEach((line, r) => [...line].forEach((ch, c) => (b[idx(r, c)] = ch === '#' ? 1 : 0)));
  return b;
}
function gameWith(board: number[], tray: GameState['tray'], extra: Partial<GameState> = {}): GameState {
  return { ...newGame('free', 1, '2026-12-03'), board, tray, ...extra };
}
/** 자동 플레이: firstMove로 끝까지 */
function autoplay(g: GameState, limit = 5000): GameState {
  let s = g;
  for (let i = 0; i < limit && !s.over; i++) {
    const m = firstMove(s);
    if (!m) break;
    s = placeFromTray(s, m.slot, m.r, m.c)!.state;
  }
  return s;
}

describe('난수(mulberry32)·씨앗', () => {
  it('같은 씨앗은 같은 수열', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
  });
  it('다른 씨앗은 다른 수열', () => {
    expect(new Rng(1).next()).not.toEqual(new Rng(2).next());
  });
  it('값은 0 이상 1 미만', () => {
    const r = new Rng(7);
    for (let i = 0; i < 2000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('상태를 저장했다 이어도 같은 수열(nextRandom 순수)', () => {
    const r = new Rng(99);
    r.next();
    r.next();
    const saved = r.state;
    const x = r.next();
    expect(nextRandom(saved).value).toBe(x);
  });
  it('가중치 0인 항목은 안 뽑힘', () => {
    const r = new Rng(3);
    for (let i = 0; i < 500; i++) expect(r.weighted([0, 1, 0, 2])).not.toBe(0);
  });
  it('날짜 씨앗: 같은 날 같음, 다른 날 다름', () => {
    expect(dailySeed('2026-12-03')).toBe(dailySeed('2026-12-03'));
    expect(dailySeed('2026-12-03')).not.toBe(dailySeed('2026-12-04'));
    expect(hashString('')).toBe(0x811c9dc5);
  });
});

describe('조각 모양', () => {
  it('20개 이상, id 중복 없음, 칸 2~9개', () => {
    expect(PIECES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(PIECES.map((p) => p.id)).size).toBe(PIECES.length);
    for (const p of PIECES) {
      expect(p.cells.length).toBeGreaterThanOrEqual(2);
      expect(p.cells.length).toBeLessThanOrEqual(9);
      expect(p.weight).toBeGreaterThan(0);
    }
  });
  it('모든 칸이 크기 안, 첫 줄·첫 칸에 천이 있음(왼쪽 위 기준이 맞음)', () => {
    for (const p of PIECES) {
      for (const [r, c] of p.cells) {
        expect(r).toBeLessThan(p.rows);
        expect(c).toBeLessThan(p.cols);
      }
      expect(p.cells.some(([r]) => r === 0)).toBe(true);
      expect(p.cells.some(([, c]) => c === 0)).toBe(true);
    }
  });
  it('모든 조각은 이어져 있음', () => {
    for (const p of PIECES) {
      const set = new Set(p.cells.map(([r, c]) => `${r},${c}`));
      const seen = new Set<string>([`${p.cells[0][0]},${p.cells[0][1]}`]);
      const q = [p.cells[0]];
      while (q.length) {
        const [r, c] = q.pop()!;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = `${r + dr},${c + dc}`;
          if (set.has(k) && !seen.has(k)) {
            seen.add(k);
            q.push([r + dr, c + dc]);
          }
        }
      }
      expect(seen.size, p.id).toBe(p.cells.length);
    }
  });
  it('같은 모양 중복 없음', () => {
    const keys = PIECES.map((p) => p.cells.map(([r, c]) => `${r}${c}`).sort().join('|'));
    expect(new Set(keys).size).toBe(PIECES.length);
  });
  it('작은 조각 먼저 정렬의 첫 조각은 2칸', () => {
    expect(PIECES_SMALL_FIRST[0].cells.length).toBe(2);
  });
});

describe('놓기(판)', () => {
  it('네 모서리에 놓기', () => {
    const b = emptyBoard();
    const sq = P('sq2');
    expect(canPlace(b, sq, 0, 0)).toBe(true);
    expect(canPlace(b, sq, 0, 6)).toBe(true);
    expect(canPlace(b, sq, 6, 0)).toBe(true);
    expect(canPlace(b, sq, 6, 6)).toBe(true);
  });
  it('판 밖으로 나가면 안 됨', () => {
    const b = emptyBoard();
    expect(canPlace(b, P('sq2'), 7, 7)).toBe(false);
    expect(canPlace(b, P('d5h'), 0, 4)).toBe(false);
    expect(canPlace(b, P('d5v'), 4, 0)).toBe(false);
    expect(canPlace(b, P('d2h'), -1, 0)).toBe(false);
    expect(canPlace(b, P('d2h'), 0.5, 0)).toBe(false);
  });
  it('겹치면 안 됨, 빈칸(.)은 겹쳐도 됨', () => {
    const b = emptyBoard();
    b[idx(0, 1)] = 1;
    expect(canPlace(b, P('d2h'), 0, 0)).toBe(false);
    // k3b '#.\n##' 의 (0,1)은 빈칸이라 찬 칸 위에 걸쳐도 된다
    expect(canPlace(b, P('k3b'), 0, 0)).toBe(true);
  });
  it('place는 색을 칠하고 원본은 그대로', () => {
    const b = emptyBoard();
    const n = place(b, P('t4'), 2, 3, 5)!;
    expect(n.filter((v) => v === 5)).toHaveLength(4);
    expect(n[idx(2, 4)]).toBe(5);
    expect(n[idx(2, 3)]).toBe(0);
    expect(b.every((v) => v === 0)).toBe(true);
    expect(place(n, P('t4'), 2, 3, 1)).toBeNull();
  });
  it('빈 판 자리 수 = (8-높이+1)×(8-너비+1)', () => {
    for (const p of PIECES) expect(placements(emptyBoard(), p)).toHaveLength((SIZE - p.rows + 1) * (SIZE - p.cols + 1));
  });
});

describe('줄 바느질(지우기)', () => {
  it('가로 한 줄', () => {
    const b = boardFrom(`
      ########
      ........
      ........
      ........
      ........
      ........
      ........
      ........`);
    expect(fullLines(b)).toEqual({ rows: [0], cols: [] });
    const { board, cleared } = clearLines(b, [0], []);
    expect(board.every((v) => v === 0)).toBe(true);
    expect(cleared).toHaveLength(8);
  });
  it('가로+세로 동시 → 겹친 칸은 한 번만(15칸)', () => {
    const b = emptyBoard();
    for (let i = 0; i < 8; i++) {
      b[idx(3, i)] = 1;
      b[idx(i, 5)] = 2;
    }
    expect(fullLines(b)).toEqual({ rows: [3], cols: [5] });
    expect(clearLines(b, [3], [5]).cleared).toHaveLength(15);
  });
  it('조각 하나로 가로 2줄 + 세로 2줄', () => {
    // 3,4행과 3,4열이 큰 네모 자리(3..4)만 비어 있음
    const b = emptyBoard();
    for (let i = 0; i < 8; i++) for (const k of [3, 4]) {
      b[idx(k, i)] = 1;
      b[idx(i, k)] = 1;
    }
    for (const r of [3, 4]) for (const c of [3, 4]) b[idx(r, c)] = 0;
    const g = gameWith(b, [{ id: 'sq2', color: 2 }, null, null]);
    const res = placeFromTray(g, 0, 3, 3)!;
    expect(res.rows).toEqual([3, 4]);
    expect(res.cols).toEqual([3, 4]);
    expect(res.cleared).toHaveLength(28);
    expect(res.state.lines).toBe(4);
    expect(res.emptied).toBe(true);
    expect(res.state.board.every((v) => v === 0)).toBe(true);
  });
  it('모서리 조각으로 오른쪽 아래 가로·세로 동시', () => {
    const b = emptyBoard();
    for (let i = 0; i < 7; i++) {
      b[idx(7, i)] = 1;
      b[idx(i, 7)] = 1;
    }
    b[idx(6, 7)] = 0;
    b[idx(7, 6)] = 0;
    // k3d '.#\n##' 를 (6,6)에: (6,7),(7,6),(7,7)
    const res = placeFromTray(gameWith(b, [{ id: 'k3d', color: 3 }, null, null]), 0, 6, 6)!;
    expect(res.rows).toEqual([7]);
    expect(res.cols).toEqual([7]);
    expect(res.cleared).toHaveLength(15);
  });
  it('미리보기: 완성될 줄을 알려 주고, 판은 바꾸지 않음', () => {
    const b = boardFrom(`
      ######..
      ........
      ........
      ........
      ........
      ........
      ........
      ........`);
    expect(previewLines(b, P('d2h'), 0, 6)).toEqual({ rows: [0], cols: [] });
    expect(previewLines(b, P('d2h'), 0, 5)).toEqual({ rows: [], cols: [] });
    expect(b[idx(0, 6)]).toBe(0);
  });
  it('지운 칸의 원래 색을 돌려줌(바느질 효과용)', () => {
    const b = emptyBoard();
    for (let i = 0; i < 6; i++) b[idx(0, i)] = 4;
    const res = placeFromTray(gameWith(b, [{ id: 'd2h', color: 6 }, null, null]), 0, 0, 6)!;
    expect(res.cleared.map((x) => x.color)).toEqual([4, 4, 4, 4, 4, 4, 6, 6]);
  });
});

describe('점수·연속', () => {
  it('줄 점수 표: 1→20, 2→60, 3→120, 4→200', () => {
    expect([0, 1, 2, 3, 4].map(lineBonus)).toEqual([0, 20, 60, 120, 200]);
  });
  it('연속 배율: 1단계 1배, 단계마다 +0.5, 최대 4배', () => {
    expect([0, 1, 2, 3, 7, 30].map(comboMultiplier)).toEqual([1, 1, 1.5, 2, 4, 4]);
  });
  it('놓기만 하면 칸 수만큼', () => {
    const res = placeFromTray(gameWith(emptyBoard(), [{ id: 't4', color: 1 }, null, null]), 0, 0, 0)!;
    expect(res.score.total).toBe(4);
  });
  it('빈 보자기 보너스는 줄을 지워 판이 비었을 때만', () => {
    expect(scoreFor(2, 1, 1, true).total).toBe(2 + 20 + 100);
    expect(scoreFor(2, 0, 0, true).emptyBonus).toBe(0);
  });
  it('연속 바느질이 쌓이고, 3번 연속 못 지우면 끊김', () => {
    // 0행, 1행을 각각 한 칸 남겨 두고 연속으로 채운다
    const b = emptyBoard();
    for (let c = 0; c < 6; c++) {
      b[idx(0, c)] = 1;
      b[idx(2, c)] = 1;
    }
    let g = gameWith(b, [{ id: 'd2h', color: 1 }, { id: 'd2h', color: 1 }, { id: 'd2v', color: 1 }]);
    let r = placeFromTray(g, 0, 0, 6)!;
    expect(r.combo).toBe(1);
    g = r.state;
    r = placeFromTray(g, 1, 2, 6)!;
    expect(r.combo).toBe(2);
    expect(r.score.bonus).toBe(30);
    g = r.state;
    // 못 지우는 놓기 3번
    g = { ...g, tray: [{ id: 'd2v', color: 1 }, { id: 'd2v', color: 1 }, { id: 'd2v', color: 1 }] };
    for (let i = 0; i < COMBO_GRACE; i++) {
      r = placeFromTray(g, i, 4, i)!;
      g = r.state;
      if (i < COMBO_GRACE - 1) expect(g.combo).toBe(2);
    }
    expect(g.combo).toBe(0);
  });
  it('점수는 계속 쌓임', () => {
    const g = autoplay(newGame('free', 123, '2026-12-03'));
    expect(g.score).toBeGreaterThan(0);
    expect(g.placed).toBeGreaterThan(3);
  });
});

describe('조각 나눠 주기·공정성', () => {
  it('빈 판: 3개, 모두 목록에 있는 모양, 색 1~6', () => {
    const set = dealSet(emptyBoard(), new Rng(5));
    expect(set).toHaveLength(3);
    for (const t of set) {
      expect(pieceById(t.id)).toBeTruthy();
      expect(t.color).toBeGreaterThanOrEqual(1);
      expect(t.color).toBeLessThanOrEqual(6);
    }
  });
  it('같은 판·같은 씨앗 = 같은 조각', () => {
    expect(dealSet(emptyBoard(), new Rng(77))).toEqual(dealSet(emptyBoard(), new Rng(77)));
  });
  it('두 칸 띠 자리만 남은 판: 씨앗 300개 모두 들어가는 조각이 하나 이상', () => {
    // 빈칸은 (7,6),(7,7) 두 칸뿐(가로 두 칸 띠만 들어감)
    const b = new Array(64).fill(1);
    b[idx(7, 6)] = 0;
    b[idx(7, 7)] = 0;
    for (let s = 0; s < 300; s++) {
      const set = dealSet(b, new Rng(s));
      expect(set.some((t) => fitsAnywhere(b, P(t.id))), `seed ${s}`).toBe(true);
    }
  });
  it('어떤 조각도 안 들어가는 판이면 보정 없이 그대로(→ 끝)', () => {
    const b = new Array(64).fill(1);
    b[idx(0, 0)] = 0; // 한 칸만 빔 → 2칸 이상 조각은 못 넣음
    const set = dealSet(b, new Rng(1));
    expect(set.some((t) => fitsAnywhere(b, P(t.id)))).toBe(false);
  });
  it('트레이를 다 쓰면 새 3개를 받음', () => {
    let g = gameWith(emptyBoard(), [{ id: 'd2h', color: 1 }, null, null]);
    const r = placeFromTray(g, 0, 0, 0)!;
    expect(r.dealt).toBe(true);
    expect(r.state.tray.every((t) => t !== null)).toBe(true);
    expect(r.state.sets).toBe(g.sets + 1);
    g = r.state;
    expect(g.rng).not.toBe(newGame('free', 1, '2026-12-03').rng);
  });
  it('남은 조각이 있으면 새로 안 받음', () => {
    const r = placeFromTray(gameWith(emptyBoard(), [{ id: 'd2h', color: 1 }, { id: 'd3h', color: 1 }, null]), 0, 0, 0)!;
    expect(r.dealt).toBe(false);
    expect(r.state.tray[0]).toBeNull();
  });
});

describe('놓을 곳 없음(끝)', () => {
  it('남은 조각이 안 들어가면 끝', () => {
    const b = new Array(64).fill(1);
    // 떨어진 빈칸들 + (5,6)(5,7) 두 칸
    for (const [r, c] of [[0, 0], [1, 3], [2, 6], [3, 1], [4, 4], [6, 2], [7, 5], [5, 6], [5, 7]]) b[idx(r, c)] = 0;
    const g = gameWith(b, [{ id: 'd2h', color: 1 }, { id: 'sq2', color: 1 }, null]);
    expect(hasMove(g.board, g.tray)).toBe(true);
    const r = placeFromTray(g, 0, 5, 6)!;
    expect(r.rows).toEqual([5]);
    expect(r.cols).toEqual([7]);
    expect(r.dealt).toBe(false);
    expect(r.state.over).toBe(true);
  });
  it('끝난 판에서는 더 못 놓음', () => {
    const g = { ...gameWith(emptyBoard(), [{ id: 'd2h', color: 1 }, null, null]), over: true };
    expect(placeFromTray(g, 0, 0, 0)).toBeNull();
  });
  it('빈 슬롯·잘못된 자리는 null', () => {
    const g = gameWith(emptyBoard(), [{ id: 'd2h', color: 1 }, null, null]);
    expect(placeFromTray(g, 1, 0, 0)).toBeNull();
    expect(placeFromTray(g, 0, 0, 7)).toBeNull();
  });
  it('hasMove: 빈 트레이는 false', () => {
    expect(hasMove(emptyBoard(), [null, null, null])).toBe(false);
  });
  it('자동 플레이는 언젠가 끝나고, 끝났을 때 정말 놓을 곳이 없음', () => {
    for (const seed of [1, 2, 3]) {
      const g = autoplay(newGame('free', seed, '2026-12-03'));
      expect(g.over).toBe(true);
      expect(firstMove(g)).toBeNull();
    }
  });
});

describe('광고 보고 이어하기(규칙)', () => {
  const overBoard = () => {
    const b = new Array(64).fill(1);
    b[idx(3, 3)] = 0;
    b[idx(3, 4)] = 0;
    return b;
  };
  it('끝난 판 + 들어갈 모양이 있으면 가능, 새 조각은 모두 들어감', () => {
    const g = gameWith(overBoard(), [{ id: 'sq3', color: 1 }, null, null], { over: true });
    expect(canContinue(g)).toBe(true);
    const n = continueGame(g)!;
    expect(n.over).toBe(false);
    expect(n.continued).toBe(true);
    expect(n.tray.every((t) => t && fitsAnywhere(n.board, P(t.id)))).toBe(true);
  });
  it('한 판에 한 번만', () => {
    const g = gameWith(overBoard(), [null, null, null], { over: true, continued: true });
    expect(canContinue(g)).toBe(false);
    expect(continueGame(g)).toBeNull();
  });
  it('아직 안 끝났거나 들어갈 모양이 없으면 불가', () => {
    expect(canContinue(newGame('free', 1, '2026-12-03'))).toBe(false);
    const full = new Array(64).fill(1);
    full[0] = 0;
    expect(canContinue(gameWith(full, [null, null, null], { over: true }))).toBe(false);
  });
});

describe('오늘의 보자기: 같은 날 같은 순서', () => {
  it('같은 날짜 = 같은 첫 조각, 같은 수를 두면 같은 결과', () => {
    const a = autoplay(newGame('daily', dailySeed('2026-12-03'), '2026-12-03'));
    const b = autoplay(newGame('daily', dailySeed('2026-12-03'), '2026-12-03'));
    expect(a.score).toBe(b.score);
    expect(a.board).toEqual(b.board);
  });
  it('다른 날짜는 다른 조각', () => {
    const days = ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
    const firsts = days.map((d) => JSON.stringify(newGame('daily', dailySeed(d), d).tray));
    expect(new Set(firsts).size).toBeGreaterThan(1);
  });
  it('저장 → 복원 후 이어 두어도 같은 결과', () => {
    let g = newGame('daily', dailySeed('2026-12-03'), '2026-12-03');
    for (let i = 0; i < 5; i++) {
      const m = firstMove(g)!;
      g = placeFromTray(g, m.slot, m.r, m.c)!.state;
    }
    const restored = JSON.parse(JSON.stringify(g));
    expect(isValidGame(restored)).toBe(true);
    expect(autoplay(restored).score).toBe(autoplay(g).score);
  });
});

describe('날짜(KST)', () => {
  it('UTC 14:59는 같은 날, 15:00은 다음 날(KST 자정)', () => {
    expect(kstDateKey(Date.UTC(2026, 11, 3, 14, 59, 59))).toBe('2026-12-03');
    expect(kstDateKey(Date.UTC(2026, 11, 3, 15, 0, 0))).toBe('2026-12-04');
  });
  it('기기 시간대와 상관없음(같은 순간 = 같은 날짜)', () => {
    const t = new Date('2026-12-31T23:30:00-08:00'); // LA 밤 = 서울 1/1 16:30
    expect(kstDateKey(t)).toBe('2027-01-01');
  });
  it('날짜 더하기·차이: 월말·연말·윤년', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });
  it('자정까지 남은 시간', () => {
    expect(msUntilKstMidnight(Date.UTC(2026, 11, 3, 14, 59, 0))).toBe(60_000);
  });
  it('표시용 날짜', () => {
    expect(prettyDate('2026-12-03')).toBe('12월 3일 (목)');
  });
});

describe('하루 1번·연속 일수', () => {
  it('오늘 기록이 없으면 점수 도전 가능, 있으면 불가', () => {
    expect(canPlayScored([], '2026-12-03')).toBe(true);
    expect(canPlayScored([{ dateKey: '2026-12-03', score: 1, lines: 0 }], '2026-12-03')).toBe(false);
    expect(canPlayScored([{ dateKey: '2026-12-02', score: 1, lines: 0 }], '2026-12-03')).toBe(true);
  });
  it('같은 날 두 번째 기록은 무시(1일 1회)', () => {
    const h = addRecord([{ dateKey: '2026-12-03', score: 10, lines: 0 }], { dateKey: '2026-12-03', score: 999, lines: 0 });
    expect(h).toHaveLength(1);
    expect(h[0].score).toBe(10);
  });
  it('기록은 최근 60일만, 최신순', () => {
    let h: ReturnType<typeof addRecord> = [];
    for (let i = 0; i < 70; i++) h = addRecord(h, { dateKey: addDays('2026-01-01', i), score: i, lines: 0 });
    expect(h).toHaveLength(60);
    expect(h[0].dateKey).toBe(addDays('2026-01-01', 69));
    expect(bestDaily(h)).toBe(69);
  });
  it('이어지는 날: 1 → 2 → 3, 같은 날 두 번은 그대로', () => {
    let s = bumpStreak(EMPTY_STREAK, '2026-12-01');
    s = bumpStreak(s, '2026-12-02');
    s = bumpStreak(s, '2026-12-02');
    s = bumpStreak(s, '2026-12-03');
    expect(s).toEqual({ count: 3, last: '2026-12-03', best: 3 });
  });
  it('하루 빠지면 1부터, 최고 기록은 유지', () => {
    let s: Streak = { count: 5, last: '2026-12-01', best: 5 };
    s = bumpStreak(s, '2026-12-03');
    expect(s).toEqual({ count: 1, last: '2026-12-03', best: 5 });
  });
  it('연말을 넘어도 이어짐', () => {
    const s = bumpStreak({ count: 4, last: '2026-12-31', best: 4 }, '2027-01-01');
    expect(s.count).toBe(5);
  });
  it('보여 주는 연속: 어제까지 했으면 유지, 이틀 비면 0', () => {
    const s = { count: 4, last: '2026-12-02', best: 4 };
    expect(currentStreak(s, '2026-12-02')).toBe(4);
    expect(currentStreak(s, '2026-12-03')).toBe(4);
    expect(currentStreak(s, '2026-12-04')).toBe(0);
    expect(currentStreak(EMPTY_STREAK, '2026-12-04')).toBe(0);
  });
  it('지난 날짜 기록은 연속을 되돌리지 않음', () => {
    const s = { count: 3, last: '2026-12-05', best: 3 };
    expect(bumpStreak(s, '2026-12-01')).toBe(s);
  });
});

describe('흐름: 오늘의 보자기 열기', () => {
  const today = '2026-12-03';
  it('처음: 점수판으로 시작', () => {
    const r = openDaily(defaultSave(), today);
    expect(r.game.practice).toBe(false);
    expect(r.game.seed).toBe(dailySeed(today));
    expect(r.save.games.daily).toBe(r.game);
  });
  it('진행 중이면 이어서', () => {
    const a = openDaily(defaultSave(), today);
    const m = firstMove(a.game)!;
    const g = placeFromTray(a.game, m.slot, m.r, m.c)!.state;
    const r = openDaily(withGame(a.save, g), today);
    expect(r.resumed).toBe(true);
    expect(r.game).toBe(g);
  });
  it('점수판을 끝내면 기록·연속 1, 다시 열면 연습판(같은 순서)', () => {
    const a = openDaily(defaultSave(), today);
    const done = autoplay(a.game);
    const f = finishGame(withGame(a.save, done), done);
    expect(f.recorded).toBe(true);
    expect(f.save.history[0]).toMatchObject({ dateKey: today, score: done.score });
    expect(f.save.streak.count).toBe(1);
    const again = openDaily(f.save, today);
    expect(again.game.practice).toBe(true);
    expect(again.game.tray).toEqual(a.game.tray);
  });
  it('연습판은 기록·연속을 바꾸지 않음', () => {
    const a = openDaily(defaultSave(), today);
    const done = autoplay(a.game);
    const s1 = finishGame(withGame(a.save, done), done).save;
    const p = openDaily(s1, today);
    const pd = autoplay(p.game);
    const f = finishGame(withGame(p.save, pd), pd);
    expect(f.recorded).toBe(false);
    expect(f.save.history).toHaveLength(1);
    expect(f.save.history[0].score).toBe(done.score);
    expect(f.save.stats.gamesPlayed).toBe(2);
  });
  it('어제 하다 만 점수판은 자정 뒤 열 때 어제 날짜로 마감', () => {
    const a = openDaily(defaultSave(), '2026-12-02');
    const m = firstMove(a.game)!;
    const g = placeFromTray(a.game, m.slot, m.r, m.c)!.state;
    const r = openDaily(withGame(a.save, g), today);
    expect(r.closedOld?.recorded).toBe(true);
    expect(r.save.history[0]).toMatchObject({ dateKey: '2026-12-02', score: g.score });
    expect(r.game.dateKey).toBe(today);
    expect(r.game.practice).toBe(false);
  });
  it('끝났는데 마감 전에 닫힌 점수판도 다시 열 때 기록', () => {
    const a = openDaily(defaultSave(), today);
    const done = autoplay(a.game);
    const r = openDaily(withGame(a.save, done), today);
    expect(r.save.history).toHaveLength(1);
    expect(r.game.practice).toBe(true);
  });
  it('어제 연습판(진행 중)은 버림', () => {
    const s = { ...defaultSave(), games: { daily: newGame('daily', dailySeed('2026-12-02'), '2026-12-02', true), free: null } };
    const r = openDaily(s, today);
    expect(r.closedOld).toBeNull();
    expect(r.game.dateKey).toBe(today);
  });
});

describe('흐름: 자유 모드', () => {
  it('새 판·이어하기·끝난 판은 마감 후 새 판', () => {
    const a = openFree(defaultSave(), '2026-12-03', 11);
    expect(a.resumed).toBe(false);
    expect(openFree(a.save, '2026-12-03', 12).resumed).toBe(true);
    const done = autoplay(a.game);
    const r = openFree(withGame(a.save, done), '2026-12-03', 13);
    expect(r.closedOld?.newBest).toBe(true);
    expect(r.save.stats.bestFree).toBe(done.score);
    expect(r.game.seed).toBe(13);
  });
  it('최고 기록보다 낮으면 newBest 아님', () => {
    const s = { ...defaultSave(), stats: { totalLines: 0, gamesPlayed: 0, bestFree: 999999 } };
    const g = autoplay(newGame('free', 5, '2026-12-03'));
    expect(finishGame(s, g).newBest).toBe(false);
  });
});

describe('무늬 모으기', () => {
  const zero = { totalLines: 0, bestStreak: 0, gamesPlayed: 0 };
  it('처음엔 기본 무늬 하나만', () => {
    expect(unlockedIds(zero)).toEqual(['spring']);
  });
  it('조건 경계: 29줄은 아직, 30줄에 열림', () => {
    const indigo = PALETTES.find((p) => p.id === 'indigo')!;
    expect(isUnlocked(indigo, { ...zero, totalLines: 29 })).toBe(false);
    expect(isUnlocked(indigo, { ...zero, totalLines: 30 })).toBe(true);
  });
  it('새로 열린 무늬만 알려 줌', () => {
    const got = newlyUnlocked({ ...zero, totalLines: 20 }, { totalLines: 120, bestStreak: 3, gamesPlayed: 1 }).map((p) => p.id);
    expect(got).toEqual(['indigo', 'lotus', 'obang']);
  });
  it('판을 끝내면 줄 수가 쌓여 무늬가 열림', () => {
    const s = { ...defaultSave(), stats: { totalLines: 28, gamesPlayed: 0, bestFree: 0 } };
    const g = { ...newGame('free', 1, '2026-12-03'), lines: 3 };
    expect(finishGame(s, g).unlocked.map((p) => p.id)).toContain('indigo');
  });
  it('모든 무늬: 색 6개(#rrggbb), 조건 글, 진행도 0~1', () => {
    for (const p of PALETTES) {
      expect(p.colors).toHaveLength(6);
      for (const c of p.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      expect(reqText(p.req).length).toBeGreaterThan(0);
      const pr = progress(p, { totalLines: 100, bestStreak: 2, gamesPlayed: 3 });
      expect(pr).toBeGreaterThanOrEqual(0);
      expect(pr).toBeLessThanOrEqual(1);
    }
  });
});

describe('저장·복원', () => {
  it('빈 값·깨진 JSON·다른 버전은 기본값', () => {
    expect(parseSave(null)).toEqual(defaultSave());
    expect(parseSave('{oops')).toEqual(defaultSave());
    expect(parseSave('{"v":2}')).toEqual(defaultSave());
  });
  it('왕복(저장 → 읽기)이 같음', () => {
    const a = openDaily(defaultSave(), '2026-12-03');
    const s = { ...a.save, onboarded: true, palette: 'indigo', haptics: false };
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });
  it('망가진 판은 버리고 나머지는 살림', () => {
    const s = defaultSave();
    const bad = { ...newGame('free', 1, '2026-12-03'), board: [1, 2, 3] };
    const p = parseSave(JSON.stringify({ ...s, onboarded: true, games: { daily: null, free: bad } }));
    expect(p.games.free).toBeNull();
    expect(p.onboarded).toBe(true);
  });
  it('없는 조각 id·색 범위 밖은 망가진 판', () => {
    const g = newGame('free', 1, '2026-12-03');
    expect(isValidGame({ ...g, tray: [{ id: 'nope', color: 1 }, null, null] })).toBe(false);
    expect(isValidGame({ ...g, tray: [{ id: 'd2h', color: 9 }, null, null] })).toBe(false);
    expect(isValidGame({ ...g, score: -1 })).toBe(false);
    expect(isValidGame({ ...g, board: g.board.map(() => 7) })).toBe(false);
  });
  it('모드가 슬롯과 다르면 버림, 모르는 무늬는 기본, 중복 기록 정리', () => {
    const g = newGame('free', 1, '2026-12-03');
    const p = parseSave(
      JSON.stringify({
        ...defaultSave(),
        palette: 'nope',
        games: { daily: g, free: null },
        history: [
          { dateKey: '2026-12-02', score: 5 },
          { dateKey: '2026-12-02', score: 9 },
          { dateKey: 'bad', score: 1 },
        ],
        streak: { count: 4, last: '2026-12-02', best: 2 },
      }),
    );
    expect(p.games.daily).toBeNull();
    expect(p.palette).toBe('spring');
    expect(p.history).toEqual([{ dateKey: '2026-12-02', score: 5, lines: 0 }]);
    expect(p.streak.best).toBe(4);
  });
  it('저장 키 이름', () => {
    expect(SAVE_KEY).toBe('jogakbo-puzzle.v1');
  });
});

describe('공유 카드 배치', () => {
  it('1080×1350, 판은 정사각·가운데·카드 안', () => {
    const L = cardLayout();
    expect([L.w, L.h]).toEqual([1080, 1350]);
    expect(L.board.size).toBeGreaterThan(500);
    expect(L.board.x + L.board.size / 2).toBeCloseTo(540, 0);
    expect(L.board.y + L.board.size).toBeLessThan(L.footY);
    expect(L.cell * 8 + L.gap * 7).toBeLessThanOrEqual(L.board.size);
  });
});

describe('공유 문구', () => {
  const base = { mode: 'daily' as const, practice: false, dateKey: '2026-12-03', score: 1234, lines: 9 };
  it('오늘의 보자기: 날짜·점수·연속', () => {
    const t = cardTexts(base, 4);
    expect(t.kicker).toBe('오늘의 보자기 · 2026.12.03');
    expect(t.score).toBe('1,234점');
    expect(t.meta).toBe('바느질 9줄 · 4일 연속');
  });
  it('연습판·자유 모드는 연속 일수 없음', () => {
    expect(cardTexts({ ...base, practice: true }, 4).kicker).toContain('(연습)');
    expect(cardTexts({ ...base, practice: true }, 4).meta).toBe('바느질 9줄');
    expect(cardTexts({ ...base, mode: 'free' }, 4).meta).toBe('바느질 9줄');
  });
  it('공유 글에 개인정보 자리 없음(점수·날짜만)', () => {
    const m = cardMessage(base, 2);
    expect(m).toContain('1,234점');
    expect(m).not.toMatch(/@|님/);
  });
});

describe('소스 검사', () => {
  const src = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? src(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [join(dir, e.name)] : []));
  const files = src(join(__dirname, '..'));
  const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  it('서버로 보내는 코드 없음(fetch·XHR·sendBeacon)', () => {
    // 공유 카드 dataURL → blob 변환용 fetch(data:)만 허용
    const fetches = all.match(/fetch\(([^)]*)\)/g) ?? [];
    for (const f of fetches) expect(f).toMatch(/fetch\(dataUrl\)/);
    expect(all).not.toMatch(/XMLHttpRequest|sendBeacon|WebSocket/);
  });
  it('실제 광고 ID 없음(adGroupId 빈 값)', () => {
    expect(all).not.toMatch(/ait-ad-test|adGroupId:\s*'[^']+'/);
  });
  it('현금·도박 연상 표현 없음(“뽑기·결제 없음” 안내 문구는 제외)', () => {
    expect(all.replace(/뽑기·결제 없음/g, '')).not.toMatch(/[0-9]+원|뽑기|확률|베팅|잭팟|룰렛|코인|현금/);
  });
});
