// 한글 따라쓰기 규칙: 글자 묶음, 따라 쓴 모양 살펴보기(덮은 정도·벗어난 정도), 써 본 기록, 저장.
// 점수는 만들지 않는다. 살펴보기 결과는 '잘 썼어요 / 조금 더 / 선 밖' 세 가지 말로만 보여 준다.

export type SetId = 'consonant' | 'vowel' | 'syllable' | 'word';
export type Item = { ch: string; word?: string; pos?: number };
const WORDS = ['엄마', '아빠', '나무', '우유', '하늘', '바다', '친구', '사랑'];
export const SETS: { id: SetId; name: string; items: Item[] }[] = [
  { id: 'consonant', name: '자음', items: [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'].map((ch) => ({ ch })) },
  { id: 'vowel', name: '모음', items: [...'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'].map((ch) => ({ ch })) },
  { id: 'syllable', name: '글자', items: [...'가나다라마바사아자차카타파하'].map((ch) => ({ ch })) },
  { id: 'word', name: '낱말', items: WORDS.flatMap((w) => [...w].map((ch, pos) => ({ ch, word: w, pos }))) },
];
export const setOf = (id: SetId) => SETS.find((s) => s.id === id) ?? SETS[0];
export const itemKey = (set: SetId, idx: number) => `${set}:${idx}`;
export const clampIdx = (set: SetId, idx: number) => {
  const n = setOf(set).items.length;
  return Math.min(n - 1, Math.max(0, Math.floor(Number.isFinite(idx) ? idx : 0)));
};
/** 다음·이전 글자(끝에서 처음으로 돈다) */
export const stepIdx = (set: SetId, idx: number, d: 1 | -1) => {
  const n = setOf(set).items.length;
  return (((idx + d) % n) + n) % n;
};

// ───────── 모양 살펴보기 ─────────
/** RGBA 그림을 N×N 칸으로 줄인 0/1 칸판. 칸 안에서 진하게 칠한 점의 비율이 minFrac 이상이면 1 */
export function toGrid(rgba: ArrayLike<number>, w: number, h: number, n: number, minFrac = 0.01): Uint8Array {
  const out = new Uint8Array(n * n);
  const counts = new Uint32Array(n * n);
  const totals = new Uint32Array(n * n);
  for (let y = 0; y < h; y++) {
    const gy = Math.min(n - 1, Math.floor((y * n) / h));
    for (let x = 0; x < w; x++) {
      const gx = Math.min(n - 1, Math.floor((x * n) / w));
      const k = gy * n + gx;
      totals[k]++;
      if (rgba[(y * w + x) * 4 + 3] > 96) counts[k]++;
    }
  }
  for (let k = 0; k < n * n; k++) if (totals[k] && counts[k] / totals[k] >= minFrac && counts[k] > 0) out[k] = 1;
  return out;
}

/** 칸판을 r칸만큼 넓힌다(정사각 이웃) */
export function dilate(m: Uint8Array, n: number, r: number): Uint8Array {
  if (r <= 0) return m.slice();
  const out = new Uint8Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!m[y * n + x]) continue;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < n && xx >= 0 && xx < n) out[yy * n + xx] = 1;
        }
    }
  return out;
}

export const countOn = (m: Uint8Array) => m.reduce((a, b) => a + b, 0);

/** 덮은 정도(글자 칸 중 손으로 칠한 곳 근처인 비율)와 벗어난 정도(손으로 칠한 칸 중 글자에서 먼 비율) */
export function compare(glyph: Uint8Array, ink: Uint8Array, n: number, tol = 1): { cover: number; outside: number; inked: number } {
  const g = countOn(glyph);
  const inked = countOn(ink);
  if (!g || !inked) return { cover: 0, outside: 0, inked };
  const inkWide = dilate(ink, n, tol);
  const glyphWide = dilate(glyph, n, tol + 1);
  let cov = 0;
  let out = 0;
  for (let k = 0; k < n * n; k++) {
    if (glyph[k] && inkWide[k]) cov++;
    if (ink[k] && !glyphWide[k]) out++;
  }
  return { cover: cov / g, outside: out / inked, inked };
}

export type Verdict = 'empty' | 'good' | 'more' | 'outside';
export const COVER_OK = 0.75;
export const OUTSIDE_MAX = 0.35;
export function judge(r: { cover: number; outside: number; inked: number }): Verdict {
  if (r.inked === 0) return 'empty';
  if (r.outside > OUTSIDE_MAX) return 'outside';
  if (r.cover < COVER_OK) return 'more';
  return 'good';
}
export const VERDICT_TEXT: Record<Verdict, string> = {
  empty: '먼저 연한 글자 위를 손가락으로 따라 써 주세요',
  good: '잘 썼어요! 다음 글자도 써 볼까요?',
  more: '조금만 더 덮어 볼까요? 연한 부분이 남아 있어요',
  outside: '선 밖으로 많이 나갔어요. 지우고 천천히 다시 써 볼까요?',
};

// ───────── 획(손으로 그린 선) ─────────
export type Pt = [number, number];
export type Stroke = Pt[];
export const STROKE_MAX = 60;
export const POINT_MAX = 800;
/** 0~1 좌표로 자르고 너무 가까운 점은 건너뛴다 */
export function addPoint(s: Stroke, p: Pt, minGap = 0.004): Stroke {
  const q: Pt = [Math.min(1, Math.max(0, p[0])), Math.min(1, Math.max(0, p[1]))];
  const last = s[s.length - 1];
  if (last && Math.hypot(last[0] - q[0], last[1] - q[1]) < minGap) return s;
  if (s.length >= POINT_MAX) return s;
  return [...s, q];
}

// ───────── 크레용 색 ─────────
export type ColorId = 'blue' | 'red' | 'green' | 'purple' | 'brown';
export const COLORS: { id: ColorId; name: string; hex: string }[] = [
  { id: 'blue', name: '파랑', hex: '#1f63c6' },
  { id: 'red', name: '빨강', hex: '#d0342c' },
  { id: 'green', name: '초록', hex: '#1f8a4c' },
  { id: 'purple', name: '보라', hex: '#7b3fbf' },
  { id: 'brown', name: '갈색', hex: '#8a5a2b' },
];

// ───────── 써 본 기록·저장 ─────────
export type Data = { v: 1; set: SetId; idx: number; color: ColorId; guide: boolean; done: Record<string, number> };
export const emptyData = (): Data => ({ v: 1, set: 'consonant', idx: 0, color: 'blue', guide: true, done: {} });
export const serialize = (d: Data) => JSON.stringify(d);

export function markDone(done: Record<string, number>, key: string): Record<string, number> {
  return { ...done, [key]: Math.min(999, (done[key] ?? 0) + 1) };
}
export function doneCount(done: Record<string, number>, set: SetId): number {
  return setOf(set).items.filter((_, i) => (done[itemKey(set, i)] ?? 0) > 0).length;
}
/** 다음에 쓸 글자: 지금 글자 다음부터 아직 안 쓴 글자, 다 썼으면 그냥 다음 */
export function nextTodo(done: Record<string, number>, set: SetId, idx: number): number {
  const n = setOf(set).items.length;
  for (let k = 1; k <= n; k++) {
    const j = (idx + k) % n;
    if (!(done[itemKey(set, j)] > 0)) return j;
  }
  return stepIdx(set, idx, 1);
}

export function restore(raw: string | null): { data: Data; broken: boolean } {
  if (raw == null || raw === '') return { data: emptyData(), broken: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) throw new Error('bad');
    const set: SetId = SETS.some((s) => s.id === o.set) ? o.set : 'consonant';
    const done: Record<string, number> = {};
    if (o.done && typeof o.done === 'object')
      for (const [k, v] of Object.entries(o.done)) {
        const m = /^(consonant|vowel|syllable|word):(\d+)$/.exec(k);
        if (m && typeof v === 'number' && v > 0 && Number(m[2]) < setOf(m[1] as SetId).items.length) done[k] = Math.min(999, Math.floor(v));
      }
    return {
      data: {
        v: 1,
        set,
        idx: clampIdx(set, typeof o.idx === 'number' ? o.idx : 0),
        color: COLORS.some((c) => c.id === o.color) ? o.color : 'blue',
        guide: o.guide !== false,
        done,
      },
      broken: false,
    };
  } catch {
    return { data: emptyData(), broken: true };
  }
}
