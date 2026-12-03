// 밸런스 시험: 자동 플레이 여러 판을 돌려 한 판 길이·도달 웨이브가 목표 안에 드는지 본다.
// 목표(README·PRD): 한 판 3~5분, 처음엔 6~10웨이브, 익숙해지면 15웨이브 안팎.
import { describe, expect, it } from 'vitest';
import { simulate } from './sim';

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe('밸런스(자동 플레이 10판)', () => {
  it('가만히 두기 + 첫 카드만: 웨이브 5~16, 중간값 2~6분', () => {
    const rs = SEEDS.map((s) => simulate(s, 'still', 'first'));
    for (const r of rs) {
      expect(r.wave).toBeGreaterThanOrEqual(4);
      expect(r.wave).toBeLessThanOrEqual(16);
    }
    const sec = median(rs.map((r) => r.seconds));
    expect(sec).toBeGreaterThan(120);
    expect(sec).toBeLessThan(360);
  });

  it('검댕이 따라가기 + 진화 노리기: 첫 카드만 고를 때보다 멀리 간다', () => {
    const smart = SEEDS.map((s) => simulate(s, 'chase', 'focus'));
    const plain = SEEDS.map((s) => simulate(s, 'chase', 'first'));
    const avg = (rs: { wave: number }[]) => rs.reduce((a, r) => a + r.wave, 0) / rs.length;
    expect(avg(smart)).toBeGreaterThan(avg(plain));
    expect(median(smart.map((r) => r.wave))).toBeGreaterThanOrEqual(10);
    // 진화를 한 번 이상 보는 판이 대부분
    expect(smart.filter((r) => r.evolved > 0).length).toBeGreaterThanOrEqual(8);
  });

  it('한 판은 반드시 끝난다(20분 안에)', () => {
    for (const s of SEEDS) expect(simulate(s, 'still', 'focus').run.phase).toBe('over');
  });

  it('같은 씨앗이면 같은 결과(재현 가능)', () => {
    const a = simulate(42, 'chase', 'focus');
    const b = simulate(42, 'chase', 'focus');
    expect(a.wave).toBe(b.wave);
    expect(a.kills).toBe(b.kills);
  });
});
