// 이름 궁합 계산: 두 이름 글자를 번갈아 놓고(남는 글자는 뒤에), 획수를 적은 뒤
// 이웃한 두 수를 더해 일의 자리만 남기는 일을 두 수가 남을 때까지 되풀이한다. 마지막 두 수 = 궁합 %.
import { isSyllable, nameStrokes } from './strokes';

export const NAME_MIN = 2;
export const NAME_MAX = 4;

// ---------- 입력 검증 ----------
export type NameCheck = { ok: true; name: string } | { ok: false; error: string };
export function checkName(raw: string): NameCheck {
  const name = raw.replace(/\s+/g, '');
  if (!name) return { ok: false, error: '이름을 적어 주세요.' };
  const chars = Array.from(name);
  if (!chars.every(isSyllable)) return { ok: false, error: '한글 이름만 적을 수 있어요. (예: 김하늘)' };
  if (chars.length < NAME_MIN) return { ok: false, error: '이름은 두 글자 이상 적어 주세요.' };
  if (chars.length > NAME_MAX) return { ok: false, error: '이름은 네 글자까지 적을 수 있어요.' };
  return { ok: true, name };
}

// ---------- 계산 ----------
export type Cell = { n: number; ch?: string; side?: 'a' | 'b' };

/** 첫 줄: A1 B1 A2 B2 … (한쪽이 길면 남은 글자를 뒤에 이어 붙인다) */
export function interleave(a: string, b: string): Cell[] {
  const ac = Array.from(a);
  const bc = Array.from(b);
  const as = nameStrokes(a);
  const bs = nameStrokes(b);
  const out: Cell[] = [];
  for (let i = 0; i < Math.max(ac.length, bc.length); i++) {
    if (i < ac.length) out.push({ n: as[i], ch: ac[i], side: 'a' });
    if (i < bc.length) out.push({ n: bs[i], ch: bc[i], side: 'b' });
  }
  return out;
}

/** 한 줄 줄이기: 이웃끼리 더해 일의 자리만 */
export const reduceRow = (row: number[]) => row.slice(1).map((v, i) => (row[i] + v) % 10);

/** 획수 피라미드 전체(첫 줄 → 두 수가 남은 마지막 줄) */
export function pyramid(first: number[]): number[][] {
  const rows = [first];
  while (rows[rows.length - 1].length > 2) rows.push(reduceRow(rows[rows.length - 1]));
  return rows;
}

/** 마지막 두 수 → %. '00'은 100%로 읽는다(한 바퀴 돈 만점). */
export const toPercent = (d1: number, d2: number) => (d1 === 0 && d2 === 0 ? 100 : d1 * 10 + d2);

export type Match = { first: Cell[]; rows: number[][]; pct: number };
export function calcMatch(a: string, b: string): Match {
  const first = interleave(a, b);
  const rows = pyramid(first.map((c) => c.n));
  const last = rows[rows.length - 1];
  return { first, rows, pct: toPercent(last[0], last[1]) };
}

// ---------- 관계 ----------
export type RelId = 'lover' | 'friend' | 'coworker' | 'family' | 'crush';
export const RELS: { id: RelId; label: string; flavor: string }[] = [
  { id: 'lover', label: '연인', flavor: '설렘' },
  { id: 'friend', label: '친구', flavor: '우정' },
  { id: 'coworker', label: '동료', flavor: '팀워크' },
  { id: 'family', label: '가족', flavor: '온기' },
  { id: 'crush', label: '짝사랑', flavor: '두근두근' },
];
export const relById = (id: string | null | undefined) => RELS.find((r) => r.id === id) ?? null;

/** 0~9%: 0구간 … 90~100%: 9구간 */
export const bandOf = (pct: number) => Math.min(9, Math.max(0, Math.floor(pct / 10)));

/** 관계 5개 × 구간 10개 = 50문구. 낮은 숫자도 놀림 없이 '반전 매력'으로. */
export const READINGS: Record<RelId, string[]> = {
  lover: [
    '숫자는 수줍어도 반전 매력은 최고! 서로를 알아 갈 이야기가 가장 많이 남은 사이예요.',
    '아직 서로 낯가림 중인 숫자예요. 천천히 알아 가는 재미가 쏠쏠한 사이!',
    '티격태격이 곧 애정 표현인 사이. 다른 점이 많아서 대화거리가 끊이지 않아요.',
    '서로 다른 색이 섞여 새로운 색이 나오는 중! 함께할수록 둘만의 무늬가 생겨요.',
    '밀고 당기기의 고수들. 딱 반만 닮아서 서로가 늘 궁금한 사이예요.',
    '반은 닮고 반은 달라서 균형이 좋아요. 서로의 빈칸을 채워 주는 사이!',
    '말 안 해도 반쯤은 통하는 사이. 작은 배려가 크게 돌아오는 숫자예요.',
    '같은 노래를 동시에 흥얼거릴 것 같은 사이! 웃음 박자가 잘 맞아요.',
    '눈빛만 봐도 메뉴가 정해지는 사이. 서로의 하루를 환하게 만들어 줘요.',
    '이름 글자끼리도 손을 꼭 잡았어요! 함께 있으면 시간이 순식간에 가는 사이.',
  ],
  friend: [
    '숫자는 소박해도 반전 매력이 숨은 사이! 같이 있으면 의외의 웃음이 터져요.',
    '서로의 새로운 모습을 아직 발견 중! 알면 알수록 재밌는 친구예요.',
    '취향은 달라도 수다는 끝이 없는 사이. 서로에게 새 세계를 보여 줘요.',
    '가끔 엉뚱하게 엇갈려도 그게 또 웃긴 사이. 추억 만드는 솜씨가 뛰어나요.',
    '적당한 거리에서 오래 가는 사이. 필요할 때 꼭 나타나는 친구예요.',
    '반반 섞인 찰떡 조합! 한 명이 계획하면 한 명이 분위기를 띄워요.',
    '말 한마디에 무슨 뜻인지 바로 아는 사이. 같이 있으면 마음이 편해요.',
    '웃음 코드가 거의 일치! 같은 장면에서 동시에 빵 터지는 친구예요.',
    '오래 연락 못 해도 어색하지 않은 사이. 만나면 어제 본 것처럼 반가워요.',
    '이름부터 단짝! 서로의 기쁜 일을 제일 먼저 알리고 싶은 친구예요.',
  ],
  coworker: [
    '숫자는 겸손해도 반전 매력 가득! 뜻밖의 순간에 서로에게 큰 힘이 돼요.',
    '서로의 일하는 방식을 아직 알아 가는 중. 알고 나면 손발이 척척 맞아요.',
    '생각하는 길이 달라서 아이디어가 두 배로 나오는 사이예요.',
    '한 명은 꼼꼼, 한 명은 과감! 서로 다른 장점이 빛나는 조합이에요.',
    '적당한 거리에서 서로를 믿는 사이. 맡기면 끝까지 해내는 짝꿍이에요.',
    '반은 닮고 반은 달라 회의가 즐거운 사이. 서로의 생각을 넓혀 줘요.',
    '눈짓 한 번에 다음 할 일을 아는 사이. 함께하면 일이 술술 풀려요.',
    '점심 메뉴 고르기부터 손발이 맞는 사이! 바쁜 날 든든한 동료예요.',
    '서로의 빈 곳을 말없이 채워 주는 사이. 같이 하면 마감도 덜 무서워요.',
    '이름 글자까지 협업 중! 함께하면 어려운 일도 재밌어지는 짝꿍이에요.',
  ],
  family: [
    '숫자는 수줍어도 반전 매력 만점! 서로에게 아직 들려줄 이야기가 많은 사이예요.',
    '가까워서 오히려 몰랐던 모습이 많아요. 새로 알아 가는 재미가 있어요.',
    '티격태격해도 결국 같은 편! 다른 점이 많아 서로를 키워 주는 사이예요.',
    '성격은 달라도 웃음소리는 닮은 사이. 같이 있으면 집이 시끌벅적해요.',
    '말은 적어도 마음은 가득한 사이. 작은 표현이 큰 선물이 돼요.',
    '닮은 점 반, 다른 점 반! 서로를 비추는 거울 같은 사이예요.',
    '말 안 해도 서로의 기분을 아는 사이. 함께 있으면 마음이 놓여요.',
    '같은 장면에서 같이 웃는 사이! 식탁에 이야기꽃이 피어요.',
    '서로의 하루를 제일 먼저 궁금해하는 사이. 든든함이 숫자로 보여요.',
    '이름 글자끼리도 꼭 안았어요! 서로에게 가장 편한 쉼터 같은 사이예요.',
  ],
  crush: [
    '숫자는 수줍어도 반전 매력이 기다리고 있어요! 이야기는 이제부터 시작이에요.',
    '아직 서로를 알아 가는 첫 페이지. 가벼운 인사 한마디가 좋은 시작이에요.',
    '다른 점이 많아서 궁금한 게 많은 사이! 질문 하나로 대화가 열려요.',
    '엉뚱한 공통점이 숨어 있을지도! 좋아하는 노래를 물어보는 건 어때요?',
    '딱 반만 닮아서 더 궁금해지는 사이. 천천히 다가가도 괜찮아요.',
    '반은 닮고 반은 달라서 이야기할 거리가 가득! 밝게 인사해 봐요.',
    '말이 잘 통할 것 같은 예감! 좋아하는 것 하나를 같이 이야기해 봐요.',
    '웃는 박자가 닮은 사이! 재밌는 이야기를 하나 나눠 보세요.',
    '마음의 주파수가 꽤 비슷해요. 따뜻한 한마디가 잘 전해질 거예요.',
    '이름 글자끼리 벌써 반가워하는 중! 오늘 용기 내서 먼저 인사해 봐요.',
  ],
};
export const reading = (rel: RelId, pct: number) => READINGS[rel][bandOf(pct)];

/** 구간별 케미 키워드 3개 */
export const BAND_KEYWORDS: string[][] = [
  ['반전 매력', '새로운 발견', '첫 페이지'],
  ['알아 가는 재미', '천천히', '호기심'],
  ['티키타카', '새 세계', '대화거리'],
  ['엉뚱 콤비', '추억 만들기', '색다름'],
  ['밀당 고수', '적당한 거리', '믿음'],
  ['반반 조합', '균형', '빈칸 채우기'],
  ['척하면 척', '편안함', '배려'],
  ['웃음 코드', '같은 박자', '흥'],
  ['눈빛 통역', '든든함', '응원'],
  ['찰떡', '단짝 기운', '반짝임'],
];
/** 케미 키워드: 관계 키워드 1개 + 구간 키워드 3개 */
export const chemistry = (rel: RelId, pct: number) => [relById(rel)!.flavor, ...BAND_KEYWORDS[bandOf(pct)]];

export const ACTIVITIES: Record<RelId, string[]> = {
  lover: ['같이 걸으며 오늘 있었던 일 하나씩 말하기', '서로 좋아하는 노래 한 곡씩 바꿔 듣기', '처음 가 보는 동네 가게 한 곳 들르기', '같이 사진 한 장 남기기', '서로에게 고마운 점 한 가지 말하기', '같이 볼 영화 한 편 고르기', '따뜻한 음료 마시며 수다 떨기', '다음 주말 계획 같이 세우기'],
  friend: ['예전 사진 같이 꺼내 보기', '처음 보는 간식 하나 나눠 먹기', '요즘 꽂힌 노래 추천해 주기', '짧게 걸으며 수다 떨기', '서로에게 응원 메시지 보내기', '동네 카페 한 곳 탐방하기', '다음에 같이 할 일 목록 만들기', '서로의 요즘 관심사 들어 주기'],
  coworker: ['안 가 본 점심 메뉴 도전하기', '고마웠던 일 짧은 메시지로 전하기', '커피 한 잔 하며 5분 쉬기', '오늘 할 일 서로 응원해 주기', '작은 간식 나눠 먹기', '오늘 잘한 일 하나씩 칭찬하기', '퇴근 전 같이 기지개 켜기', '좋아하는 업무 꿀팁 하나 나누기'],
  family: ['저녁 식탁에서 오늘의 웃긴 일 나누기', '옛날 사진 같이 보기', '동네 한 바퀴 같이 걷기', '같이 요리 하나 만들기', '안부 전화 한 통 하기', '좋아하는 간식 사 들고 가기', '같은 프로그램 보며 수다 떨기', '고마운 마음 쪽지 남기기'],
  crush: ['가볍게 안부 인사 건네기', '좋아하는 노래 물어보기', '요즘 빠져 있는 것 이야기하기', '맛있는 간식 추천 주고받기', '공통 관심사 하나 찾아보기', '열심히 한 일을 알아봐 주는 한마디 건네기', '웃긴 이야기 하나 나누기', '다음에 가 보고 싶은 곳 이야기하기'],
};
/** 오늘 함께 하면 좋은 일: 같은 두 결과·같은 날이면 늘 같은 것 */
export function activityFor(rel: RelId, pct: number, rev: number, day: string): string {
  const list = ACTIVITIES[rel];
  const dayNum = Number(day.replace(/-/g, '')) || 0;
  return list[(pct * 7 + rev * 3 + dayNum) % list.length];
}

// ---------- 공유 ----------
/** 공유 링크 꼬리표: 이름은 넣지 않고 %와 관계만 */
export const shareQuery = (pct: number, rel: RelId) => `?r=${pct}&rel=${rel}`;
export function parseShare(search: string): { pct: number; rel: RelId } | null {
  try {
    const q = new URLSearchParams(search);
    const r = q.get('r');
    const rel = relById(q.get('rel'));
    if (!r || !/^\d{1,3}$/.test(r) || !rel) return null;
    const pct = Number(r);
    return pct >= 1 && pct <= 100 ? { pct, rel: rel.id } : null;
  } catch {
    return null;
  }
}

/** 이름 가리기: '김민수' → '김○○' */
export const maskName = (name: string) => {
  const c = Array.from(name);
  return c[0] + '○'.repeat(Math.max(0, c.length - 1));
};
