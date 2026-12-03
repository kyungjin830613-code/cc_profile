import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GOAL_MAX,
  SPARE_MAX,
  addSpare,
  almostLines,
  bingoCount,
  centerOf,
  cleanGoal,
  completedLines,
  doneCount,
  duplicateOf,
  emptyBoard,
  fillRecommended,
  filledCount,
  goalKey,
  isAllDone,
  isDoneAt,
  linesOf,
  newLines,
  resizeBoard,
  seeded,
  setCellText,
  setFree,
  shuffleBoard,
  slotCount,
  swapCells,
  toggleDone,
  type Board,
  type Size,
} from './bingo';
import { CATEGORIES, CATEGORY_IDS, GOALS, categoryOfText, goalsOf } from './goals';
import { fitText, roughUnit, wrapWords } from './fit';
import { daysBetween, isDay, kstDay, msToMidnight, phaseLine, phaseOf } from './dates';
import { STORE_KEY, emptyData, restore, serialize, syncCelebrated } from './store';
import { BOARD_SIDE, CARD_H, CARD_W, cardFont, cardLayout, cardMessage, cardTexts, textBox } from './shareCard';

const DAY = '2027-03-14';
/** 글을 차례로 채운 판 */
function filled(size: Size, free = false): Board {
  let b = emptyBoard(size, free);
  for (let i = 0; i < size * size; i++) b = setCellText(b, i, `목표 ${i + 1}`);
  return b;
}
const mark = (b: Board, idx: number[]) => idx.reduce((acc, i) => toggleDone(acc, i, DAY), b);

describe('빙고 줄', () => {
  it.each([3, 4, 5] as Size[])('%i칸 판은 가로·세로 %i개씩 + 대각선 2개', (n) => {
    const lines = linesOf(n);
    expect(lines).toHaveLength(n * 2 + 2);
    expect(lines.filter((l) => l.kind === 'row')).toHaveLength(n);
    expect(lines.filter((l) => l.kind === 'col')).toHaveLength(n);
    for (const l of lines) {
      expect(l.cells).toHaveLength(n);
      expect(new Set(l.cells).size).toBe(n);
      for (const c of l.cells) expect(c >= 0 && c < n * n).toBe(true);
    }
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
  });

  it('대각선 칸 번호가 맞다(5x5)', () => {
    const d = linesOf(5).filter((l) => l.kind === 'diag');
    expect(d[0].cells).toEqual([0, 6, 12, 18, 24]);
    expect(d[1].cells).toEqual([4, 8, 12, 16, 20]);
  });

  it('4x4 대각선은 가운데를 지나지 않는다', () => {
    const d = linesOf(4).filter((l) => l.kind === 'diag');
    expect(d[0].cells).toEqual([0, 5, 10, 15]);
    expect(d[1].cells).toEqual([3, 6, 9, 12]);
  });

  it('가로·세로·대각선 하나씩 완성을 알아본다(모든 크기)', () => {
    for (const n of [3, 4, 5] as Size[]) {
      for (const line of linesOf(n)) {
        const b = mark(filled(n), line.cells);
        expect(completedLines(b).map((l) => l.id)).toEqual([line.id]);
      }
    }
  });

  it('빈 판·한 칸 모자란 줄은 빙고가 아니다', () => {
    expect(bingoCount(emptyBoard(3))).toBe(0);
    const b = mark(filled(4), [0, 1, 2]);
    expect(bingoCount(b)).toBe(0);
    expect(almostLines(b)).toBe(1);
  });

  it('글이 없는 칸은 달성 표시가 안 된다', () => {
    const b = toggleDone(emptyBoard(3), 0, DAY);
    expect(b.cells[0].done).toBe(false);
    expect(isDoneAt(b, 0)).toBe(false);
  });

  it('여러 줄이 겹쳐도 각각 센다(가로+세로+대각선 둘)', () => {
    const b = mark(filled(3), [0, 1, 2, 3, 6, 4, 8]);
    expect(completedLines(b).map((l) => l.id).sort()).toEqual(['c0', 'd0', 'd1', 'r0']);
  });

  it('모두 달성하면 올빙고, 줄은 2n+2개', () => {
    for (const n of [3, 4, 5] as Size[]) {
      const b = mark(filled(n), Array.from({ length: n * n }, (_, i) => i));
      expect(isAllDone(b)).toBe(true);
      expect(bingoCount(b)).toBe(2 * n + 2);
    }
  });

  it('새로 완성된 줄만 돌려준다', () => {
    const a = mark(filled(3), [0, 1]);
    const b = toggleDone(a, 2, DAY);
    expect(newLines(a, b).map((l) => l.id)).toEqual(['r0']);
    expect(newLines(b, b)).toEqual([]);
    const c = toggleDone(b, 2, DAY); // 취소
    expect(newLines(b, c)).toEqual([]);
    expect(bingoCount(c)).toBe(0);
  });
});

describe('자유 칸', () => {
  it('3x3·5x5만 가운데가 있고 4x4는 자유 칸을 켤 수 없다', () => {
    expect(centerOf(3)).toBe(4);
    expect(centerOf(5)).toBe(12);
    expect(centerOf(4)).toBe(-1);
    expect(emptyBoard(4, true).free).toBe(false);
  });

  it('자유 칸은 늘 달성으로 쳐서 대각선 빙고를 돕는다', () => {
    const b = mark(filled(5, true), [0, 6, 18, 24]);
    expect(isDoneAt(b, 12)).toBe(true);
    expect(completedLines(b).map((l) => l.id)).toEqual(['d0']);
    expect(slotCount(b)).toBe(24);
    expect(filledCount(b)).toBe(24);
  });

  it('자유 칸은 글·달성·자리 바꾸기가 안 된다', () => {
    const b = filled(3, true);
    expect(setCellText(b, 4, '안 됨')).toBe(b);
    expect(toggleDone(b, 4, DAY)).toBe(b);
    expect(swapCells(b, 4, 0)).toBe(b);
  });

  it('켤 때 가운데 목표는 빈 칸으로 옮기고, 빈 칸이 없으면 밀려난 목표로 돌려준다', () => {
    let b = setCellText(emptyBoard(3), 4, '가운데 목표');
    let r = setFree(b, true);
    expect(r.board.free).toBe(true);
    expect(r.board.cells.some((c) => c.text === '가운데 목표')).toBe(true);
    expect(r.bumped).toEqual([]);
    b = filled(3);
    r = setFree(b, true);
    expect(r.bumped).toEqual(['목표 5']);
    expect(filledCount(r.board)).toBe(8);
    expect(setFree(r.board, false).board.free).toBe(false);
  });
});

describe('칸 고치기·자리 바꾸기', () => {
  it('글 다듬기: 줄바꿈·연속 공백·제어 문자 정리, 20자 제한(이모지도 한 글자)', () => {
    expect(cleanGoal('  책\n12권   읽기 ')).toBe('책 12권 읽기');
    expect(cleanGoal('a‮b\u0007c')).toBe('abc');
    expect([...cleanGoal('가'.repeat(30))]).toHaveLength(GOAL_MAX);
    expect([...cleanGoal('🏃'.repeat(25))]).toHaveLength(GOAL_MAX);
    expect(cleanGoal('   ')).toBe('');
  });

  it('글이 바뀌면 달성 표시를 지우고, 띄어쓰기만 고치면 그대로 둔다', () => {
    let b = toggleDone(setCellText(emptyBoard(3), 0, '책 읽기'), 0, DAY);
    expect(b.cells[0].done).toBe(true);
    b = setCellText(b, 0, '책읽기');
    expect(b.cells[0]).toMatchObject({ text: '책읽기', done: true });
    b = setCellText(b, 0, '운동하기');
    expect(b.cells[0].done).toBe(false);
    b = setCellText(b, 0, '');
    expect(b.cells[0]).toEqual({ text: '', done: false });
  });

  it('같은 목표 찾기는 띄어쓰기·대소문자를 무시하고 자기 칸은 뺀다', () => {
    const b = setCellText(setCellText(emptyBoard(3), 0, 'Yoga 10번'), 1, '책 읽기');
    expect(duplicateOf(b, 'yoga10번')).toBe(0);
    expect(duplicateOf(b, '책읽기', 1)).toBe(-1);
    expect(duplicateOf(b, '')).toBe(-1);
    expect(goalKey(' A b ')).toBe('ab');
  });

  it('자리 바꾸기는 달성 표시까지 함께 옮긴다', () => {
    const b = toggleDone(filled(3), 0, DAY);
    const s = swapCells(b, 0, 8);
    expect(s.cells[8]).toMatchObject({ text: '목표 1', done: true, doneAt: DAY });
    expect(s.cells[0].text).toBe('목표 9');
    expect(swapCells(b, 0, 0)).toBe(b);
    expect(swapCells(b, -1, 3)).toBe(b);
    expect(swapCells(b, 0, 9)).toBe(b);
  });

  it('빈 칸과도 자리를 바꿀 수 있다', () => {
    const b = setCellText(emptyBoard(4), 0, '하나');
    expect(swapCells(b, 0, 15).cells[15].text).toBe('하나');
  });

  it('섞기는 목표·달성 수를 그대로 두고 자유 칸은 움직이지 않는다', () => {
    const b = mark(filled(5, true), [0, 3, 7]);
    const s = shuffleBoard(b, seeded(9));
    expect(s.cells.map((c) => c.text).sort()).toEqual(b.cells.map((c) => c.text).sort());
    expect(doneCount(s)).toBe(3);
    expect(s.cells[12].text).toBe('');
    expect(s.free).toBe(true);
  });
});

describe('추천으로 채우기', () => {
  it('빈 칸만, 중복 없이, 기존 목표와 겹치지 않게 채운다', () => {
    let b = setCellText(emptyBoard(5), 3, GOALS[0].text);
    b = setCellText(b, 7, '내가 쓴 목표');
    const r = fillRecommended(b, seeded(1));
    expect(r.filled).toHaveLength(23);
    expect(r.filled).not.toContain(3);
    expect(r.board.cells[7].text).toBe('내가 쓴 목표');
    const keys = r.board.cells.map((c) => goalKey(c.text));
    expect(new Set(keys).size).toBe(25);
    expect(keys.filter((k) => k === goalKey(GOALS[0].text))).toHaveLength(1);
  });

  it('분야를 번갈아 고르게 채운다(25칸이면 분야마다 3~4개)', () => {
    const r = fillRecommended(emptyBoard(5), seeded(7));
    const counts = new Map<string, number>();
    for (const c of r.board.cells) counts.set(categoryOfText(c.text)!, (counts.get(categoryOfText(c.text)!) ?? 0) + 1);
    expect(counts.size).toBe(7);
    for (const v of counts.values()) expect(v === 3 || v === 4).toBe(true);
  });

  it('고른 분야에서만 채운다', () => {
    const r = fillRecommended(emptyBoard(3), seeded(3), ['health', 'money']);
    for (const c of r.board.cells) expect(['health', 'money']).toContain(categoryOfText(c.text));
  });

  it('분야 추천이 모자라면 남은 칸은 비워 둔다', () => {
    const pool = goalsOf('health').slice(0, 5);
    const r = fillRecommended(emptyBoard(3), seeded(3), ['health'], pool);
    expect(r.filled).toHaveLength(5);
    expect(filledCount(r.board)).toBe(5);
  });

  it('보관함 목표(avoid)는 추천하지 않는다', () => {
    const pool = goalsOf('mind').slice(0, 10);
    const r = fillRecommended(emptyBoard(3), seeded(5), ['mind'], pool, [pool[0].text, pool[1].text]);
    expect(r.board.cells.map((c) => c.text)).not.toContain(pool[0].text);
    expect(r.filled).toHaveLength(8);
  });

  it('다 찬 판은 그대로, 자유 칸은 채우지 않는다', () => {
    expect(fillRecommended(filled(3), seeded(1)).filled).toEqual([]);
    const r = fillRecommended(emptyBoard(5, true), seeded(1));
    expect(r.filled).toHaveLength(24);
    expect(r.board.cells[12].text).toBe('');
  });

  it('씨앗이 같으면 같은 결과, 다르면 대체로 다른 결과', () => {
    const a = fillRecommended(emptyBoard(4), seeded(42)).board.cells.map((c) => c.text);
    const b = fillRecommended(emptyBoard(4), seeded(42)).board.cells.map((c) => c.text);
    const c = fillRecommended(emptyBoard(4), seeded(43)).board.cells.map((c) => c.text);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('여러 번 연달아 채워도 겹치지 않는다(무작위 200번)', () => {
    for (let s = 1; s <= 200; s++) {
      let b = emptyBoard(5);
      b = setCellText(b, s % 25, GOALS[s % GOALS.length].text);
      const r = fillRecommended(b, seeded(s));
      const keys = r.board.cells.map((c) => goalKey(c.text));
      expect(new Set(keys).size).toBe(25);
    }
  });
});

describe('크기 바꾸기', () => {
  it('키울 때 (줄, 칸) 자리와 달성 표시를 지킨다', () => {
    const b = toggleDone(filled(3), 4, DAY);
    const r = resizeBoard(b, 5);
    expect(r.dropped).toEqual([]);
    expect(r.board.size).toBe(5);
    expect(r.board.cells[0].text).toBe('목표 1');
    expect(r.board.cells[2].text).toBe('목표 3');
    expect(r.board.cells[5].text).toBe('목표 4');
    expect(r.board.cells[6]).toMatchObject({ text: '목표 5', done: true });
    expect(r.board.cells[12].text).toBe('목표 9');
    expect(filledCount(r.board)).toBe(9);
  });

  it('줄일 때 밖으로 나간 목표를 빈 칸에 먼저 넣는다', () => {
    let b = emptyBoard(5);
    b = setCellText(b, 0, '안쪽');
    b = setCellText(b, 24, '바깥');
    const r = resizeBoard(b, 3);
    expect(r.dropped).toEqual([]);
    expect(r.board.cells[0].text).toBe('안쪽');
    expect(r.board.cells[1].text).toBe('바깥');
  });

  it('줄일 때 넘치는 목표는 dropped로 돌려준다(목표 수 보존)', () => {
    const b = filled(5);
    const r = resizeBoard(b, 4);
    expect(filledCount(r.board)).toBe(16);
    expect(r.dropped).toHaveLength(9);
    const all = [...r.board.cells.map((c) => c.text), ...r.dropped.map((c) => c.text)].sort();
    expect(all).toEqual(b.cells.map((c) => c.text).sort());
  });

  it('같은 크기는 그대로', () => {
    const b = filled(4);
    expect(resizeBoard(b, 4).board).toBe(b);
  });

  it('자유 칸: 5→3은 새 가운데를 비워 두고, 4로 가면 자유 칸이 꺼진다', () => {
    const b = filled(5, true);
    const r3 = resizeBoard(b, 3);
    expect(r3.board.free).toBe(true);
    expect(r3.board.cells[4].text).toBe('');
    expect(filledCount(r3.board)).toBe(8);
    expect(r3.dropped).toHaveLength(16);
    const r4 = resizeBoard(b, 4);
    expect(r4.board.free).toBe(false);
    expect(filledCount(r4.board)).toBe(16);
    expect(r4.dropped).toHaveLength(8);
  });

  it('3→5→3 왕복하면 처음 판으로 돌아온다', () => {
    const b = mark(filled(3), [0, 4, 8]);
    const back = resizeBoard(resizeBoard(b, 5).board, 3);
    expect(back.dropped).toEqual([]);
    expect(back.board.cells).toEqual(b.cells);
  });
});

describe('보관함', () => {
  it('중복·빈 글을 빼고 최신이 앞, 30개까지', () => {
    expect(addSpare(['가'], ['나', ' 가 ', ''])).toEqual(['나', '가']);
    const many = addSpare([], Array.from({ length: 40 }, (_, i) => `목표${i}`));
    expect(many).toHaveLength(SPARE_MAX);
  });
});

describe('추천 목표 모음', () => {
  it('150개, 7분야, 분야마다 20개 이상', () => {
    expect(GOALS).toHaveLength(150);
    expect(CATEGORIES.map((c) => c.id)).toEqual(CATEGORY_IDS);
    for (const id of CATEGORY_IDS) expect(goalsOf(id).length).toBeGreaterThanOrEqual(20);
  });

  it('모두 20자 이하, 다듬어도 그대로, 서로 겹치지 않는다', () => {
    const keys = new Set<string>();
    for (const g of GOALS) {
      expect([...g.text].length).toBeLessThanOrEqual(GOAL_MAX);
      expect(cleanGoal(g.text)).toBe(g.text);
      expect(keys.has(goalKey(g.text))).toBe(false);
      keys.add(goalKey(g.text));
    }
  });

  it('의료·투자 권유·종교·정치·경쟁 표현이 없다', () => {
    const banned = /다이어트 약|살 빼|주식|코인|투자|대출|교회|절에|기도|예배|템플|선거|정당|1등|순위|점수|이기기|금연약|처방/;
    for (const g of GOALS) expect(g.text).not.toMatch(banned);
  });
});

describe('칸 글자 맞추기', () => {
  const unit = roughUnit;
  it('띄어쓰기 단위로 줄을 바꾼다(낱말 중간에서 자르지 않음)', () => {
    const lines = wrapWords((s) => unit(s) * 10, '매달 책 두 권 읽기', 45);
    expect(lines).toEqual(['매달 책', '두 권', '읽기']);
    for (const l of lines) expect(unit(l) * 10).toBeLessThanOrEqual(45);
  });

  it('너무 긴 낱말은 글자 단위로 자른다', () => {
    const lines = wrapWords((s) => unit(s) * 10, '가나다라마바사아자차', 35);
    expect(lines.every((l) => unit(l) * 10 <= 35)).toBe(true);
    expect(lines.join('')).toBe('가나다라마바사아자차');
  });

  it('짧은 목표는 가장 큰 글씨, 긴 목표는 작아지며 상자 안에 들어간다', () => {
    const o = { max: 16, min: 10, lineHeight: 1.2 };
    const short = fitText(unit, '수영', 60, 60, o);
    expect(short.size).toBe(16);
    const long = fitText(unit, '하루 물 여섯 잔 마시기 꼭', 60, 60, o);
    expect(long.size).toBeLessThan(16);
    expect(long.clipped).toBe(false);
    expect(long.lines.length * long.size * 1.2).toBeLessThanOrEqual(60.01);
    for (const l of long.lines) expect(unit(l) * long.size).toBeLessThanOrEqual(60);
  });

  it('추천 목표 150개 모두 5x5 칸(56px)에 잘리지 않고 들어간다', () => {
    for (const g of GOALS) {
      const f = fitText(unit, g.text, 56, 56, { max: 15, min: 10, lineHeight: 1.18 });
      expect(f.clipped, g.text).toBe(false);
    }
  });

  it('최소 글씨로도 안 들어가면 …으로 줄인다', () => {
    const f = fitText(unit, '가'.repeat(20), 20, 12, { max: 12, min: 10, lineHeight: 1.2 });
    expect(f.clipped).toBe(true);
    expect(f.lines[f.lines.length - 1].endsWith('…')).toBe(true);
    expect(f.lines.length).toBe(1);
  });

  it('빈 글은 줄이 없다', () => {
    expect(fitText(unit, '  ', 50, 50, { max: 12, min: 10, lineHeight: 1.2 }).lines).toEqual([]);
  });
});

describe('공유 카드 배치', () => {
  it.each([3, 4, 5] as Size[])('%i칸: 칸이 정사각형이고 카드 안, 서로 겹치지 않는다', (n) => {
    const L = cardLayout(n);
    expect(L.cells).toHaveLength(n * n);
    for (const r of L.cells) {
      expect(r.w).toBeCloseTo(r.h);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(CARD_W);
      expect(r.y + r.h).toBeLessThanOrEqual(L.footY - 40);
    }
    const last = L.cells[n * n - 1];
    expect(last.x + last.w).toBeCloseTo(L.board.x + BOARD_SIDE);
    expect(last.y + last.h).toBeCloseTo(L.board.y + BOARD_SIDE);
    expect(L.board.x).toBeCloseTo(CARD_W - L.board.x - BOARD_SIDE); // 가운데 정렬
    expect(L.subY).toBeLessThan(L.board.y);
    expect(L.footY).toBeLessThan(CARD_H);
    for (let i = 1; i < n; i++) expect(L.cells[i].x - (L.cells[i - 1].x + L.cells[i - 1].w)).toBeCloseTo(L.gap);
  });

  it('카드 글자: 추천 목표 150개가 모든 크기 카드 칸에 들어간다', () => {
    for (const n of [3, 4, 5] as Size[]) {
      const L = cardLayout(n);
      const box = textBox(L.cells[0], L.pad);
      const f = cardFont(n);
      for (const g of GOALS) expect(fitText(roughUnit, g.text, box.w, box.h, { ...f, lineHeight: 1.22 }).clipped).toBe(false);
    }
  });

  it('계획판과 진행판 문구', () => {
    let b = setCellText(emptyBoard(3), 0, '책 읽기');
    expect(cardTexts(b, 'plan').title).toBe('2027 나의 빙고');
    expect(cardTexts(b, 'plan').sub).toBe('목표 1개 · 빈칸 8개는 채워 갈게요');
    b = filled(3);
    expect(cardTexts(b, 'plan').sub).toBe('아직 비어 있는 빙고판 · 목표 9개');
    expect(cardTexts(b, 'progress').sub).toBe('0/9칸 달성 · 첫 빙고를 향해');
    b = mark(b, [0, 1, 2, 4]);
    expect(cardTexts(b, 'progress').sub).toBe('4/9칸 달성 · 빙고 1줄');
    b = mark(b, [3, 5, 6, 7, 8]);
    expect(cardTexts(b, 'progress').sub).toBe('올빙고! 한 해를 다 채웠어요');
  });

  it('공유 문구에 목표 글·개인정보가 들어가지 않는다', () => {
    const b = setCellText(emptyBoard(3), 0, '비밀 목표');
    const m = cardMessage(b, 'progress');
    expect(m).not.toContain('비밀 목표');
    expect(m).toContain('2027 나의 빙고');
  });
});

describe('날짜', () => {
  it('KST 날짜·자정까지 남은 시간(기기 시간대 무관)', () => {
    const ms = Date.parse('2026-12-31T23:59:50+09:00');
    expect(kstDay(ms)).toBe('2026-12-31');
    expect(msToMidnight(ms)).toBe(10_000);
    expect(kstDay(ms + 10_000)).toBe('2027-01-01');
    expect(kstDay(Date.parse('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
  });

  it('12월에는 새해까지 D-day, 2027년에는 n일째, 지나면 돌아보기', () => {
    expect(phaseOf('2026-12-03')).toEqual({ kind: 'before', dday: 29 });
    expect(phaseLine(phaseOf('2026-12-03'))).toBe('2027년까지 D-29');
    expect(phaseLine(phaseOf('2026-12-31'))).toBe('내일이면 2027년이에요');
    expect(phaseLine(phaseOf('2027-01-01'))).toBe('2027년 첫날이에요');
    expect(phaseOf('2027-03-14')).toEqual({ kind: 'during', dayOfYear: 73, left: 292 });
    expect(phaseLine(phaseOf('2027-12-31'))).toBe('2027년 마지막 날이에요');
    expect(phaseOf('2028-01-01').kind).toBe('after');
  });

  it('날짜 검사와 날 수', () => {
    expect(isDay('2027-02-29')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay(20270101)).toBe(false);
    expect(daysBetween('2027-01-01', '2027-12-31')).toBe(364);
  });
});

describe('저장·복원', () => {
  it('저장했다가 그대로 복원된다', () => {
    const d = { ...emptyData(), onboarded: true, started: true, board: mark(filled(4), [0, 1, 2, 3]), spare: ['보관 목표'], celebrated: ['r0'] };
    const r = restore(serialize(d));
    expect(r).toEqual(d);
    expect(STORE_KEY).toBe('saehae-bingo-2027.v1');
  });

  it('깨진 값·모르는 버전은 빈 데이터', () => {
    expect(restore('{')).toEqual(emptyData());
    expect(restore('null')).toEqual(emptyData());
    expect(restore(JSON.stringify({ v: 2, onboarded: true }))).toEqual(emptyData());
    expect(restore(null)).toEqual(emptyData());
  });

  it('잘못된 판(크기·칸 수)은 버리고, 칸 글은 다듬고 중복은 지운다', () => {
    expect(restore(JSON.stringify({ v: 1, started: true, board: { size: 6, cells: [] } })).started).toBe(false);
    expect(restore(JSON.stringify({ v: 1, board: { size: 3, cells: [1, 2] } })).board).toEqual(emptyBoard(5));
    const cells = [{ text: '  책  읽기 ', done: true, doneAt: '2027-13-01' }, { text: '책읽기', done: true }, { text: 5 }, null, {}, {}, {}, {}, {}];
    const r = restore(JSON.stringify({ v: 1, started: true, board: { size: 3, cells, free: false } }));
    expect(r.board.cells[0]).toEqual({ text: '책 읽기', done: true });
    expect(r.board.cells[1].text).toBe('');
    expect(filledCount(r.board)).toBe(1);
  });

  it('축하한 줄은 지금 완성된 줄만 남긴다', () => {
    const d = { ...emptyData(), board: mark(filled(3), [0, 1, 2]), celebrated: ['r0', 'r1', 'c2'] };
    expect(syncCelebrated(d)).toEqual(['r0']);
    expect(restore(serialize(d)).celebrated).toEqual(['r0']);
  });
});

describe('검수 점검(소스 전체)', () => {
  const root = join(__dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|css)$/.test(f) && !f.endsWith('.test.ts')) files.push(p);
    }
  };
  walk(root);
  const src = files.map((f) => readFileSync(f, 'utf8')).join('\n');

  it('서버로 보내는 코드가 없다', () => {
    expect(src).not.toMatch(/\bfetch\(\s*['"`]http|XMLHttpRequest|sendBeacon|WebSocket\(/);
  });

  it('게임처럼 보이는 말(점수·순위·보상·레벨·경품)이 없다', () => {
    expect(src).not.toMatch(/점수|순위|랭킹|보상|레벨|경품|포인트 지급/);
  });
});
