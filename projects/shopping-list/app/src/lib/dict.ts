// 코너(마트 구역)와 자주 사는 품목 사전. 상표·특정 마트 이름 없이 일반 이름만.
// 주의: 공유 링크가 사전 번호를 쓰므로 ITEMS는 **맨 뒤에만 덧붙인다**(순서를 바꾸거나 지우지 않는다).

export type CornerId = 'fruit' | 'veg' | 'meat' | 'fish' | 'dairy' | 'processed' | 'grain' | 'sauce' | 'snack' | 'drink' | 'frozen' | 'living' | 'etc';
export type Corner = { id: CornerId; label: string; color: string };

/** 기본 순서 = 흔한 마트 동선(입구 과일·채소 → 벽 쪽 정육·수산 → 유제품 → 가운데 가공·곡류·양념·과자·음료 → 녹지 않게 냉동은 마지막 → 생활용품) */
export const CORNERS: Corner[] = [
  { id: 'fruit', label: '과일', color: '#ff8a95' },
  { id: 'veg', label: '채소', color: '#5fc98a' },
  { id: 'meat', label: '정육', color: '#e86a5a' },
  { id: 'fish', label: '수산', color: '#5aa9e8' },
  { id: 'dairy', label: '유제품·달걀', color: '#f2c14e' },
  { id: 'processed', label: '가공·반찬', color: '#c08bdb' },
  { id: 'grain', label: '쌀·면·빵', color: '#d9a066' },
  { id: 'sauce', label: '양념·소스', color: '#d9534f' },
  { id: 'snack', label: '과자·간식', color: '#f59e42' },
  { id: 'drink', label: '음료', color: '#4cc3c9' },
  { id: 'frozen', label: '냉동', color: '#7fb2ff' },
  { id: 'living', label: '생활용품', color: '#9aa5b1' },
  { id: 'etc', label: '기타', color: '#b0b8c1' },
];
export const CORNER_IDS = CORNERS.map((c) => c.id);
export const cornerOf = (id: string): Corner => CORNERS.find((c) => c.id === id) ?? CORNERS[CORNERS.length - 1];
export const isCorner = (id: unknown): id is CornerId => typeof id === 'string' && CORNER_IDS.includes(id as CornerId);

export type DictItem = { name: string; corner: CornerId; unit: string };

// 코너별 '이름:단위' 목록(단위를 안 쓰면 코너 기본 단위)
const RAW: [CornerId, string, string][] = [
  ['fruit', '개', '사과 배 바나나:송이 귤:봉 딸기:팩 포도:송이 샤인머스캣:송이 수박:통 참외 복숭아 자두:팩 키위:팩 오렌지 레몬 자몽 블루베리:팩 체리:팩 망고 파인애플:통 단감 홍시 곶감:팩 멜론:통 아보카도 방울토마토:팩 토마토 한라봉 천혜향 석류 무화과:팩 라임 청포도:송이'],
  ['veg', '개', '대파:단 쪽파:단 양파:망 마늘:봉 다진마늘:팩 생강 감자:봉 고구마:봉 당근 무 배추:포기 알배추:포기 양배추:통 상추:봉 깻잎:묶음 시금치:단 콩나물:봉 숙주:봉 애호박 오이 가지 청양고추:봉 풋고추:봉 파프리카 피망 브로콜리:송이 버섯:팩 표고버섯:팩 팽이버섯:봉 새송이버섯:팩 느타리버섯:팩 양송이버섯:팩 부추:단 미나리:단 고사리:팩 연근 우엉 단호박 옥수수 샐러드채소:봉 양상추:통 케일:봉 쑥갓:단 열무:단 냉이:봉 달래:봉 청경채:봉 비트 셀러리:단 아스파라거스:묶음'],
  ['meat', '팩', '삼겹살:근 목살:근 앞다리살:근 돼지등심 돼지갈비 다짐육 소불고기 국거리소고기 소고기등심 차돌박이 우둔살 사태 갈비찜용 닭가슴살 닭다리 닭볶음탕용 생닭:마리 닭날개 오리고기 양고기 베이컨 대패삼겹살 항정살 제육용'],
  ['fish', '팩', '고등어:마리 갈치:마리 삼치:마리 연어 참치회 오징어:마리 새우 칵테일새우:봉 조개 바지락 홍합:봉 굴 전복 멸치:봉 국물멸치:봉 북어채:봉 황태:마리 명태:마리 동태 꽃게:마리 낙지:마리 문어 주꾸미 미역:봉 다시마:봉 김:봉 파래김:봉 어묵:봉 맛살:봉 굴비:마리 장어 생선회'],
  ['dairy', '개', '우유 저지방우유 두유:팩 요구르트:줄 떠먹는요거트 그릭요거트 계란:판 메추리알:팩 치즈:봉 슬라이스치즈:봉 모짜렐라치즈:봉 크림치즈 버터 생크림 연유 휘핑크림 플레인요거트 바나나우유 초코우유 딸기우유 락토프리우유 구운계란:팩'],
  ['processed', '개', '두부:모 순두부:봉 연두부 유부:봉 햄 소시지:봉 비엔나소시지:봉 통조림햄:캔 참치캔:캔 꽁치캔:캔 골뱅이캔:캔 옥수수캔:캔 김치:통 깍두기:통 단무지:봉 피클:병 즉석밥 컵밥 즉석카레 즉석짜장 라면:봉 컵라면 짜장라면:봉 냉면:봉 떡볶이떡:봉 떡국떡:봉 수제비:봉 만두피:봉 반찬:팩 김밥재료:팩 젓갈:통 오징어젓:통 명란젓:팩 장조림:팩 쌈무:팩 도토리묵:모 청포묵:모 곤약:봉'],
  ['grain', '봉', '쌀:포 현미:포 잡곡 찹쌀 귀리 국수 소면 중면 스파게티면 당면 쌀국수 우동면 칼국수면 식빵 모닝빵 바게트:개 베이글 또띠아 시리얼 그래놀라 오트밀 밀가루 부침가루 튀김가루 빵가루 전분 핫케이크가루 떡:팩'],
  ['sauce', '병', '간장 진간장 국간장 고추장:통 된장:통 쌈장:통 고춧가루:봉 소금:봉 설탕:봉 올리고당 물엿 꿀 식용유 들기름 참기름 올리브유 식초 맛술 굴소스 케첩:개 마요네즈:개 머스터드:개 후추:개 깨:봉 참깨:봉 멸치액젓 까나리액젓 새우젓:통 카레가루:봉 돈가스소스 스테이크소스 드레싱 잼 땅콩버터 매실청 맛소금:봉 쯔유 와사비:개'],
  ['snack', '봉', '과자 감자칩 초콜릿:개 사탕 젤리 쿠키 비스킷 견과류 아몬드 호두 땅콩 건포도 팝콘 크래커 누룽지 김부각 육포 에너지바:개 카스텔라 약과 강정 뻥튀기 웨하스'],
  ['drink', '병', '생수:묶음 탄산수:묶음 콜라 사이다 주스 오렌지주스 사과주스 커피:봉 원두:봉 믹스커피:박스 캔커피:캔 녹차:박스 보리차:봉 옥수수차:봉 둥굴레차:봉 이온음료 식혜 수정과 맥주:캔 소주 막걸리 와인 탄산음료:캔 아이스티 코코아:봉 홍차:박스'],
  ['frozen', '봉', '냉동만두 물만두 냉동피자:개 냉동볶음밥 냉동새우 아이스크림:개 통아이스크림:통 냉동돈가스 치킨너겟 냉동감자 냉동블루베리 냉동과일 냉동야채 핫도그 떡갈비 냉동치킨 냉동붕어빵 냉동생선 동그랑땡 얼음 냉동떡'],
  ['living', '개', '휴지:팩 키친타월:팩 물티슈:팩 각티슈:팩 세제 주방세제 섬유유연제 표백제 샴푸 린스 바디워시 비누 치약 칫솔 치실 면도기 생리대:팩 기저귀:팩 종량제봉투:묶음 비닐장갑 고무장갑 지퍼백 위생백 랩 쿠킹호일 수세미 행주 건전지 전구 손세정제 마스크:팩 면봉 화장솜 섬유탈취제 방향제 쓰레기봉투:묶음 일회용접시 키친가위'],
];

export const ITEMS: DictItem[] = RAW.flatMap(([corner, unit, list]) =>
  list.split(/\s+/).filter(Boolean).map((w) => {
    const [name, u] = w.split(':');
    return { name, corner, unit: u || unit };
  }),
);

/** 다르게 부르는 이름 → 사전 이름 */
export const ALIASES: Record<string, string> = {
  달걀: '계란',
  파: '대파',
  화장지: '휴지',
  두루마리휴지: '휴지',
  키친타올: '키친타월',
  물: '생수',
  요거트: '떠먹는요거트',
  쭈꾸미: '주꾸미',
  카스테라: '카스텔라',
  고추: '풋고추',
  다진고기: '다짐육',
  간마늘: '다진마늘',
  햇반: '즉석밥',
};

/** 처음 쓰는 사람에게 보여 줄 '자주 사는 것' 기본값 */
export const STARTERS = ['우유', '계란', '대파', '두부', '양파', '콩나물', '라면', '휴지', '바나나', '삼겹살'];
/** 자동 완성에서 같은 순위일 때 먼저 보여 줄 흔한 품목 */
const POPULAR = [...STARTERS, '감자', '당근', '사과', '마늘', '애호박', '오이', '생수', '식빵', '김치', '어묵', '햄', '소시지', '참치캔', '즉석밥', '닭가슴살', '고등어', '버섯', '배추', '쌀', '요구르트', '치즈', '키친타월', '세제', '귤', '딸기', '상추', '깻잎', '시금치', '고추장', '간장'];
const pop = (name: string) => {
  const i = POPULAR.indexOf(name);
  return i < 0 ? 999 : i;
};

const key = (s: string) => s.replace(/\s+/g, '');
const INDEX = new Map(ITEMS.map((it, i) => [it.name, i]));

export function dictIndex(name: string): number {
  const k = key(name);
  return INDEX.get(k) ?? INDEX.get(ALIASES[k] ?? '') ?? -1;
}
export function findItem(name: string): DictItem | null {
  const i = dictIndex(name);
  return i >= 0 ? ITEMS[i] : null;
}

/** 사전에 없는 이름은 들어 있는 사전 이름(가장 긴 것)으로 코너를 짐작한다. 예: '저염 햄' → 가공 */
export function guessCorner(name: string): CornerId {
  const hit = findItem(name);
  if (hit) return hit.corner;
  // 띄어 쓴 낱말 중 사전 이름이 있으면 그것(뒤 낱말 우선: '저염 햄' → 햄)
  const words = name.trim().split(/\s+/).reverse();
  for (const w of words) {
    const h = findItem(w);
    if (h) return h.corner;
  }
  const k = key(name);
  let best: DictItem | null = null;
  for (const it of ITEMS) if (it.name.length >= 2 && k.includes(it.name) && (!best || it.name.length > best.name.length)) best = it;
  return best?.corner ?? 'etc';
}

// ── 초성 검색 ──
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export function choseong(s: string): string {
  return Array.from(s)
    .map((ch) => {
      const c = ch.charCodeAt(0) - 0xac00;
      return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
    })
    .join('');
}
const isCho = (ch: string) => CHO.includes(ch);

/** 글자마다 비교: 검색어 글자가 초성(ㅇ)이면 이름 글자의 초성과, 아니면 글자 그대로 */
function matchAt(name: string, q: string, start: number): boolean {
  const n = Array.from(name);
  const qs = Array.from(q);
  if (start + qs.length > n.length) return false;
  return qs.every((c, i) => (isCho(c) ? choseong(n[start + i]) === c : n[start + i] === c));
}

export type Suggestion = { name: string; corner: CornerId; unit: string; mine: boolean };

/**
 * 자동 완성. 앞부분 일치 → 중간 일치 순, 같은 순위면 내가 자주 산 것 → 짧은 이름.
 * extra: 사전에 없지만 내가 산 적 있는 이름들(코너 포함).
 */
export function suggest(query: string, freq: Record<string, number> = {}, extra: { name: string; corner: CornerId; unit: string }[] = [], limit = 6): Suggestion[] {
  const q = key(query);
  if (!q) return [];
  const pool = new Map<string, Suggestion>();
  for (const it of ITEMS) pool.set(it.name, { ...it, mine: false });
  for (const it of extra) if (!pool.has(it.name)) pool.set(it.name, { ...it, mine: true });
  const scored: { s: Suggestion; score: number }[] = [];
  for (const s of pool.values()) {
    const len = Array.from(s.name).length;
    let score = -1;
    if (matchAt(s.name, q, 0)) score = 0;
    else {
      for (let i = 1; i < len; i++)
        if (matchAt(s.name, q, i)) {
          score = 1;
          break;
        }
    }
    if (score < 0) {
      const alias = Object.entries(ALIASES).find(([a, to]) => to === s.name && matchAt(a, q, 0));
      if (alias) score = 1;
    }
    if (score >= 0) scored.push({ s: { ...s, mine: s.mine || (freq[s.name] ?? 0) > 0 }, score });
  }
  scored.sort((a, b) => a.score - b.score || (freq[b.s.name] ?? 0) - (freq[a.s.name] ?? 0) || pop(a.s.name) - pop(b.s.name) || a.s.name.length - b.s.name.length || a.s.name.localeCompare(b.s.name, 'ko'));
  return scored.slice(0, limit).map((x) => x.s);
}

