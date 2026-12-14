import { describe, expect, it } from 'vitest';
import {
  addPractice,
  barDone,
  beatOf,
  bumpBest,
  clampBeats,
  clampBpm,
  cleanName,
  emptyData,
  fmtDur,
  kstKey,
  last7,
  makeSong,
  restore,
  serialize,
  stepSec,
  tapBpm,
  tempoName,
  tickKind,
  trainerBpm,
} from './metro';

const NOW = Date.parse('2026-12-15T09:00:00+09:00');

describe('BPM 범위', () => {
  it('30~250 정수로 맞춘다', () => {
    expect(clampBpm(10)).toBe(30);
    expect(clampBpm(300)).toBe(250);
    expect(clampBpm(99.6)).toBe(100);
    expect(clampBpm(Number.NaN)).toBe(30);
  });
  it('박 수는 1~12', () => {
    expect(clampBeats(0)).toBe(1);
    expect(clampBeats(20)).toBe(12);
    expect(clampBeats(5)).toBe(5);
  });
});

describe('빠르기 이름', () => {
  it.each([
    [40, '라르고'],
    [59, '라르고'],
    [60, '아다지오'],
    [90, '안단테'],
    [110, '모데라토'],
    [120, '알레그로'],
    [168, '프레스토'],
    [250, '프레스토'],
  ])('%i → %s', (bpm, it_) => expect(tempoName(bpm).it).toBe(it_));
});

describe('간격', () => {
  it('60BPM은 1초, 120BPM은 0.5초', () => {
    expect(stepSec(60, 1)).toBe(1);
    expect(stepSec(120, 1)).toBe(0.5);
  });
  it('쪼개기는 한 박을 나눈다', () => {
    expect(stepSec(60, 2)).toBe(0.5);
    expect(stepSec(60, 3)).toBeCloseTo(1 / 3);
    expect(stepSec(60, 4)).toBe(0.25);
  });
});

describe('칸 종류', () => {
  it('4/4 쪼개기 없음: 첫 박만 강조', () => {
    expect([0, 1, 2, 3, 4].map((t) => tickKind(t, 4, 1, true))).toEqual(['accent', 'beat', 'beat', 'beat', 'accent']);
  });
  it('강조 끄면 모두 박', () => {
    expect(tickKind(0, 4, 1, false)).toBe('beat');
  });
  it('1박자는 강조하지 않는다', () => {
    expect(tickKind(0, 1, 1, true)).toBe('beat');
  });
  it('8분 쪼개기: 사이 칸은 sub', () => {
    expect([0, 1, 2, 3].map((t) => tickKind(t, 2, 2, true))).toEqual(['accent', 'sub', 'beat', 'sub']);
  });
  it('셋잇단 3/4: 9칸이 한 마디', () => {
    expect(tickKind(9, 3, 3, true)).toBe('accent');
    expect(tickKind(4, 3, 3, true)).toBe('sub');
    expect(tickKind(6, 3, 3, true)).toBe('beat');
  });
  it('몇 번째 박인지', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((t) => beatOf(t, 4, 2))).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 0]);
  });
  it('마디 끝', () => {
    expect(barDone(3, 4, 1)).toBe(true);
    expect(barDone(4, 4, 1)).toBe(false);
    expect(barDone(7, 4, 2)).toBe(true);
  });
});

describe('탭으로 재기', () => {
  it('0.5초 간격이면 120', () => {
    expect(tapBpm([0, 500, 1000, 1500])).toBe(120);
  });
  it('탭 1번은 계산 안 함', () => {
    expect(tapBpm([1000])).toBeNull();
    expect(tapBpm([])).toBeNull();
  });
  it('2초 넘게 쉬면 앞 탭은 버린다', () => {
    expect(tapBpm([0, 600, 5000, 5750, 6500])).toBe(80);
  });
  it('쉰 뒤 한 번만 누르면 null', () => {
    expect(tapBpm([0, 500, 4000])).toBeNull();
  });
  it('최근 9번(간격 8개)만 쓴다', () => {
    const t = [0, 1000, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000];
    expect(tapBpm(t)).toBe(120);
  });
  it('범위 밖은 끝값', () => {
    expect(tapBpm([0, 100, 200])).toBe(250);
  });
});

describe('점점 빠르게', () => {
  const tr = { on: true, bars: 4, step: 2, target: 120 };
  it('4마디마다 +2', () => {
    expect(trainerBpm(100, 3, tr)).toBe(100);
    expect(trainerBpm(100, 4, tr)).toBe(102);
    expect(trainerBpm(102, 8, tr)).toBe(104);
  });
  it('목표를 넘지 않는다', () => {
    expect(trainerBpm(119, 4, tr)).toBe(120);
    expect(trainerBpm(120, 4, tr)).toBe(120);
  });
  it('꺼져 있으면 그대로', () => {
    expect(trainerBpm(100, 4, { ...tr, on: false })).toBe(100);
  });
  it('0마디에는 안 올린다', () => {
    expect(trainerBpm(100, 0, tr)).toBe(100);
  });
});

describe('곡', () => {
  it('이름 20자, 줄바꿈 정리', () => {
    expect(cleanName('가나다\n라마')).toBe('가나다 라마');
    expect([...cleanName('가'.repeat(30))].length).toBe(20);
  });
  it('지금 설정으로 저장', () => {
    const d = { ...emptyData(), bpm: 132, beats: 3, sub: 3 as const };
    const s = makeSong(d, '  캐논 변주곡 ', NOW);
    expect(s).toMatchObject({ name: '캐논 변주곡', bpm: 132, beats: 3, sub: 3, best: 132 });
    expect(makeSong(d, '   ', NOW).name).toBe('이름 없는 곡');
  });
  it('최고 빠르기는 올라갈 때만', () => {
    const s = makeSong(emptyData(), 'a', NOW);
    expect(bumpBest([s], s.id, 140)[0].best).toBe(140);
    expect(bumpBest([s], s.id, 80)[0].best).toBe(100);
    expect(bumpBest([s], null, 200)[0].best).toBe(100);
  });
});

describe('연습 시간(한국 시간)', () => {
  it('KST 날짜 키', () => {
    expect(kstKey(Date.parse('2026-12-14T15:30:00Z'))).toBe('2026-12-15');
    expect(kstKey(Date.parse('2026-12-14T14:59:00Z'))).toBe('2026-12-14');
  });
  it('더하기와 60일 지난 기록 정리', () => {
    const p = addPractice({ '2026-10-01': 100, '2026-12-14': 60 }, '2026-12-15', 30);
    expect(p).toEqual({ '2026-12-14': 60, '2026-12-15': 30 });
  });
  it('최근 7일', () => {
    const w = last7({ '2026-12-15': 90, '2026-12-09': 30, '2026-12-08': 999 }, NOW);
    expect(w.map((x) => x.sec)).toEqual([30, 0, 0, 0, 0, 0, 90]);
    expect(w[6].key).toBe('2026-12-15');
  });
  it('시간 글', () => {
    expect(fmtDur(0)).toBe('0분');
    expect(fmtDur(40)).toBe('40초');
    expect(fmtDur(720)).toBe('12분');
    expect(fmtDur(3900)).toBe('1시간 5분');
    expect(fmtDur(7200)).toBe('2시간');
  });
});

describe('저장 복원', () => {
  it('빈 값은 기본값', () => {
    expect(restore(null).data).toEqual(emptyData());
  });
  it('깨진 값은 broken', () => {
    expect(restore('{nope').broken).toBe(true);
    expect(restore('{"v":2}').broken).toBe(true);
  });
  it('왕복', () => {
    const d = { ...emptyData(), bpm: 88, songs: [makeSong(emptyData(), '곡', NOW)], practice: { '2026-12-15': 300 } };
    d.cur = d.songs[0].id;
    expect(restore(serialize(d), NOW).data).toEqual(d);
  });
  it('이상한 값은 고치거나 버린다', () => {
    const raw = JSON.stringify({
      v: 1,
      bpm: 999,
      beats: -3,
      unit: 3,
      sub: 7,
      sound: 'drum',
      volume: 5,
      trainer: { on: true, bars: 100, step: 0, target: 10 },
      songs: [{ id: 'a', name: 'x', bpm: 50 }, { id: 'a', name: 'dup', bpm: 60 }, { id: 'b' }, null, { id: 'c', name: '', bpm: 400, best: 10 }],
      practice: { '2026-12-15': 50, nope: 3, '2026-12-14': -1 },
      cur: 'zzz',
    });
    const { data, broken } = restore(raw, NOW);
    expect(broken).toBe(false);
    expect(data).toMatchObject({ bpm: 250, beats: 1, unit: 4, sub: 1, sound: 'wood', volume: 1, cur: null });
    expect(data.trainer).toEqual({ on: true, bars: 16, step: 1, target: 30 });
    expect(data.songs.map((s) => s.id)).toEqual(['a', 'c']);
    expect(data.songs[1]).toMatchObject({ name: '이름 없는 곡', bpm: 250, best: 250 });
    expect(data.practice).toEqual({ '2026-12-15': 50 });
  });
});
