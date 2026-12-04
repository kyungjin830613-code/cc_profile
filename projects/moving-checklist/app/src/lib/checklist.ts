// 이사 체크리스트: 이사 형태에 맞춰 D-30부터 이사 후 2주까지 할 일을 만든다.
// 법·행정 사실(기한·과태료)은 PRD '확인한 사실'에 출처 2곳 이상으로 적은 것만 law에 넣는다.
// 확인 못 한 일에는 기한·과태료 같은 말을 쓰지 않는다.
import { addDays, daysBetween, dLabel } from './dates';

export type House = 'oneroom' | 'apt';
export type Pack = 'full' | 'half' | 'basic';
export type Tenure = 'lease' | 'own';

export type Profile = { moveDate: string; house: House; pack: Pack; tenure: Tenure };

export const HOUSE_LABEL: Record<House, string> = { oneroom: '원룸·빌라', apt: '아파트' };
export const PACK_LABEL: Record<Pack, string> = { full: '포장', half: '반포장', basic: '일반' };
export const TENURE_LABEL: Record<Tenure, string> = { lease: '전월세', own: '자가' };

export type Law = {
  /** 앱에 보여 줄 한두 문장(조문 번호 포함) */
  text: string;
  /** 확인한 곳 이름(주소는 PRD에) */
  sources: [string, string, ...string[]];
};

export type Template = {
  id: string;
  title: string;
  note?: string;
  /** 이사일 기준 며칠(음수 = 이사 전) */
  offset: number;
  house?: House[];
  pack?: Pack[];
  tenure?: Tenure[];
  law?: Law;
};

/** 전입신고 기한(일). 주민등록법 제16조 — PRD 사실 1 */
export const MOVE_IN_DAYS = 14;
export const MOVE_IN_ID = 'move-in-report';

export const TEMPLATES: Template[] = [
  // D-30 ~ D-15
  { id: 'quote', offset: -30, title: '이사업체 견적 2~3곳 비교하기', note: '방문 견적을 받으면 짐 양에 맞는 값이 나와요. 사다리차·엘리베이터 필요 여부도 함께 말해요.' },
  { id: 'deposit-plan', offset: -30, tenure: ['lease'], title: '보증금 돌려받는 날짜 집주인과 맞추기', note: '나가는 집 보증금과 새 집 잔금 날짜를 같은 날로 맞춰 두면 편해요.' },
  { id: 'balance-plan', offset: -30, tenure: ['own'], title: '잔금·대출 일정 확인하기', note: '은행·중개사와 잔금 날짜, 필요한 서류를 미리 확인해요.' },
  { id: 'contract-mover', offset: -25, title: '이사업체 계약서 받기', note: '날짜·시간, 금액, 추가 요금 조건, 파손 때 처리 방법이 적혀 있는지 봐요.' },
  { id: 'pack-full', offset: -25, pack: ['full'], title: '포장이사: 맡길 짐·직접 챙길 짐 나누기', note: '귀중품·서류·약은 직접 챙길 짐으로 빼 둬요.' },
  { id: 'pack-half', offset: -25, pack: ['half'], title: '반포장: 내가 쌀 짐 정하기', note: '보통 잔짐은 내가, 큰 가구·가전은 업체가 맡아요. 계약 때 범위를 꼭 확인해요.' },
  { id: 'pack-basic', offset: -21, pack: ['basic'], title: '박스·테이프·완충재 구하기', note: '일반이사는 짐을 직접 싸요. 방마다 박스 수를 어림해 넉넉히 준비해요.' },
  { id: 'elevator', offset: -21, house: ['apt'], title: '관리사무소에 엘리베이터 사용 예약', note: '나가는 집과 새 집 둘 다 예약이 필요할 수 있어요.' },
  { id: 'parking', offset: -21, house: ['oneroom'], title: '이사 차 댈 자리·사다리차 가능 여부 확인', note: '골목이 좁거나 엘리베이터가 없으면 업체에 미리 알려요.' },
  { id: 'declutter', offset: -21, title: '안 쓰는 물건 정리하기', note: '짐이 줄면 견적도 줄어요. 팔 것·나눌 것·버릴 것으로 나눠요.' },
  { id: 'lease-report', offset: -14, tenure: ['lease'], title: '전월세 계약 신고(임대차 신고) 확인', note: '계약일부터 30일이 지나기 전에 했는지 확인해요. 주민센터나 온라인으로 할 수 있어요.', law: { text: '보증금 6천만 원 또는 월세 30만 원을 넘는 전월세 계약은 계약일부터 30일 이내에 신고해야 해요(수도권·광역시·세종·제주, 도의 시 지역). 늦으면 과태료 대상이고, 신고할 때 계약서를 내면 확정일자도 받은 것으로 봐요.', sources: ['국토교통부 보도자료', '대한민국 정책브리핑'] } },
  // D-14 ~ D-1
  { id: 'bulky', offset: -14, title: '대형 폐기물 배출 신고하기', note: '가구·가전은 구청 누리집이나 앱에서 신고하고 정해진 날 내놓아요.' },
  { id: 'internet', offset: -14, title: '인터넷·TV 이전 설치 신청', note: '새 집 설치 날짜를 이사 날에 맞춰 예약해요.' },
  { id: 'gas', offset: -7, title: '도시가스 철거·설치(전출·전입) 예약', note: '나가는 집은 요금 정산, 새 집은 설치·안전 점검 예약이 필요해요. 가스 회사 고객센터나 앱에서 해요.' },
  { id: 'address-list', offset: -7, title: '주소 바꿀 곳 적어 두기', note: '은행·카드·보험·쇼핑몰·택배 앱 등. 이사 뒤 한 번에 바꾸면 빠뜨리지 않아요.' },
  { id: 'fridge', offset: -7, title: '냉장고 음식 줄이기', note: '새로 사지 말고 있는 재료부터 먹어요.' },
  { id: 'packing', offset: -7, pack: ['half', 'basic'], title: '자주 안 쓰는 짐부터 싸기', note: '박스 옆면에 방 이름과 내용물을 적어 두면 풀 때 편해요.' },
  { id: 'ltrf', offset: -3, house: ['apt'], tenure: ['lease'], title: '장기수선충당금 납부확인서 받기', note: '관리사무소에서 받아 집주인에게 돌려받기를 요청해요.', law: { text: '세입자가 대신 낸 장기수선충당금은 집주인이 돌려줘야 해요(공동주택관리법 시행령 제31조). 관리사무소 납부확인서가 금액 근거가 돼요.', sources: ['찾기쉬운 생활법령정보', '법제처 법령해석'] } },
  { id: 'fee-settle', offset: -3, house: ['apt'], title: '관리비 정산 요청하기', note: '이사 날짜를 알려 두면 그날까지 관리비를 계산해 줘요.' },
  { id: 'valuables', offset: -3, title: '귀중품·중요 서류 따로 챙기기', note: '계약서·현금·보석·노트북은 이삿짐에 넣지 말고 직접 들고 가요.' },
  { id: 'day-bag', offset: -1, title: '이사 날 가방 싸기', note: '충전기·세면도구·약·휴지·물티슈·갈아입을 옷 한 벌.' },
  { id: 'fridge-off', offset: -1, title: '냉장고 비우고 물기 닦기', note: '전원을 끄고 성에·물을 정리해 두면 옮길 때 새지 않아요.' },
  { id: 'registry', offset: -1, tenure: ['lease'], title: '새 집 등기부등본 한 번 더 보기', note: '잔금 치르기 전에 집주인 이름과 새로 생긴 권리(근저당 등)가 없는지 확인해요.' },
  // D-Day
  { id: 'meters', offset: 0, title: '전기·수도·가스 계량기 사진 찍기', note: '나가는 집과 새 집 모두. 요금 정산할 때 근거가 돼요.' },
  { id: 'walkthrough', offset: 0, title: '짐 빠진 집 한 바퀴 둘러보기', note: '붙박이장·베란다·신발장 안에 두고 온 물건이 없는지 봐요.' },
  { id: 'deposit-get', offset: 0, tenure: ['lease'], title: '보증금 돌려받고 새 집 잔금 치르기' },
  { id: 'damage', offset: 0, title: '가구·가전 흠집 확인하기', note: '업체가 떠나기 전에 함께 확인하고, 문제가 있으면 바로 사진을 찍어요.' },
  { id: MOVE_IN_ID, offset: 0, title: '전입신고하기', note: '정부24에서 온라인으로 하거나 새 동네 주민센터에서 해요.', law: { text: '새 집에 전입한 날부터 14일 이내에 해야 해요(주민등록법 제16조). 정당한 사유 없이 늦으면 5만 원 이하 과태료 대상이에요(제40조).', sources: ['정부24', '찾기쉬운 생활법령정보'] } },
  { id: 'fixed-date', offset: 0, tenure: ['lease'], title: '확정일자 받기', note: '계약서 원본을 들고 주민센터·등기소 등에서 받아요. 전입신고와 같은 날 하면 좋아요.', law: { text: '집에 들어가 전입신고를 마치면 다음 날 0시부터 대항력이 생기고, 계약서 확정일자까지 갖추면 우선변제권이 생겨요(주택임대차보호법 제3조·제3조의2).', sources: ['찾기쉬운 생활법령정보', '대법원 97다22393 판결'] } },
  { id: 'acq-tax', offset: 0, tenure: ['own'], title: '취득세 신고·납부(새로 샀다면)', note: '위택스에서 하거나 법무사에게 맡길 수 있어요.', law: { text: '집을 사면 취득일부터 60일 이내에 취득세를 신고·납부해야 해요. 그 전에 등기를 하면 등기 전까지 내요(지방세법 제20조).', sources: ['서울특별시 세무 안내', '금천구청 취득세 안내'] } },
  // 이사 후
  { id: 'mail', offset: 1, title: '우편물 전입지 전송 신청', note: '옛 주소로 온 우편물을 새 주소로 보내 줘요.', law: { text: '전입신고할 때 함께 신청할 수 있고, 우체국에서도 신청해요. 3개월 단위로 이용해요.', sources: ['대한민국 정책브리핑', '주간경향(우정사업본부)'] } },
  { id: 'gas-check', offset: 1, title: '새 집 가스·인터넷 잘 되는지 확인' },
  { id: 'address-change', offset: 3, title: '은행·카드·보험 주소 바꾸기', note: 'D-7에 적어 둔 목록을 보며 하나씩 지워요.' },
  { id: 'car-reg', offset: 3, house: ['apt'], title: '새 관리사무소에 입주·차량 등록' },
  { id: 'trash', offset: 3, title: '새 동네 쓰레기 버리는 요일·장소 알아보기', note: '동네마다 달라요. 구청 누리집이나 관리사무소에서 확인해요.' },
  { id: 'boxes', offset: 7, title: '이삿짐 박스 정리·분리배출', note: '테이프와 송장 스티커는 떼고 접어서 내놓아요.' },
  { id: 'neighborhood', offset: 7, title: '가까운 병원·약국·마트 알아 두기' },
  { id: 'review', offset: 14, title: '빠뜨린 주소 변경 없는지 다시 보기', note: '정기 배송·구독 서비스 주소도 확인해요.' },
];

export type CustomItem = { id: string; title: string; offset: number };

export type Item = {
  id: string;
  title: string;
  note?: string;
  offset: number;
  due: string;
  custom: boolean;
  law?: Law;
};

export const TITLE_MAX = 24;
export const OFFSET_MIN = -30;
export const OFFSET_MAX = 30;
/** 할 일 추가할 때 고르는 날 */
export const ADD_OFFSETS = [-21, -14, -7, -3, -1, 0, 1, 3, 7, 14];

export function applies(t: Template, p: Omit<Profile, 'moveDate'>): boolean {
  return (!t.house || t.house.includes(p.house)) && (!t.pack || t.pack.includes(p.pack)) && (!t.tenure || t.tenure.includes(p.tenure));
}

/** 줄바꿈·제어 문자를 없애고 공백을 하나로, 최대 글자 수까지 */
export function cleanTitle(s: string): string {
  const t = s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(t).slice(0, TITLE_MAX).join('');
}

export const clampOffset = (n: number) => Math.max(OFFSET_MIN, Math.min(OFFSET_MAX, Math.round(n)));

/** 프로필에 맞는 할 일 목록(숨긴 것 제외). 날짜 순, 같은 날은 기본 → 직접 추가 순 */
export function buildItems(p: Profile, custom: CustomItem[], hidden: string[] = []): Item[] {
  const hide = new Set(hidden);
  const base: Item[] = TEMPLATES.filter((t) => applies(t, p) && !hide.has(t.id)).map((t) => ({
    id: t.id,
    title: t.title,
    note: t.note,
    offset: t.offset,
    due: addDays(p.moveDate, t.offset),
    custom: false,
    law: t.law,
  }));
  const mine: Item[] = custom.map((c) => ({ id: c.id, title: c.title, offset: c.offset, due: addDays(p.moveDate, c.offset), custom: true }));
  return [...base, ...mine].sort((a, b) => a.offset - b.offset || Number(a.custom) - Number(b.custom));
}

/** 숨긴 기본 할 일 중 지금 형태에 해당하는 것 */
export function hiddenTemplates(p: Profile, hidden: string[]): Template[] {
  const h = new Set(hidden);
  return TEMPLATES.filter((t) => h.has(t.id) && applies(t, p));
}

export type Progress = { done: number; total: number; pct: number };
export function progressOf(items: Item[], done: Record<string, string>): Progress {
  const total = items.length;
  const d = items.filter((i) => done[i.id]).length;
  return { done: d, total, pct: total ? Math.round((d / total) * 100) : 0 };
}

/** 이사일 기준 지금 위치 */
export type Phase = { kind: 'before'; left: number } | { kind: 'day' } | { kind: 'after'; nth: number };
export function phaseOf(moveDate: string, today: string): Phase {
  const diff = daysBetween(today, moveDate);
  if (diff > 0) return { kind: 'before', left: diff };
  if (diff === 0) return { kind: 'day' };
  return { kind: 'after', nth: -diff };
}

export function phaseBig(p: Phase): string {
  if (p.kind === 'before') return `D-${p.left}`;
  if (p.kind === 'day') return 'D-Day';
  return `D+${p.nth}`;
}

export function phaseLine(p: Phase): string {
  if (p.kind === 'before') return p.left === 1 ? '내일 이사해요' : `이사까지 ${p.left}일 남았어요`;
  if (p.kind === 'day') return '오늘 이사하는 날이에요';
  return `이사한 지 ${p.nth}일 지났어요`;
}

export type Today = {
  /** 날짜가 지났는데 아직 안 한 일 */
  late: Item[];
  /** 오늘 할 일 */
  today: Item[];
  /** 둘 다 없을 때 다음에 할 일(같은 날 묶음) */
  next: Item[];
};

export function todayPlan(items: Item[], done: Record<string, string>, today: string): Today {
  const open = items.filter((i) => !done[i.id]);
  const late = open.filter((i) => i.due < today);
  const now = open.filter((i) => i.due === today);
  let next: Item[] = [];
  if (!late.length && !now.length) {
    const upcoming = open.filter((i) => i.due > today);
    if (upcoming.length) next = upcoming.filter((i) => i.due === upcoming[0].due);
  }
  return { late, today: now, next };
}

/** 전입신고 안내: 이사한 뒤 아직 안 했으면 며칠째인지 */
export type MoveInAlert = { nth: number; over: boolean } | null;
export function moveInAlert(items: Item[], done: Record<string, string>, moveDate: string, today: string): MoveInAlert {
  if (!items.some((i) => i.id === MOVE_IN_ID) || done[MOVE_IN_ID]) return null;
  const passed = daysBetween(moveDate, today);
  if (passed < 0) return null;
  return { nth: passed, over: passed > MOVE_IN_DAYS };
}

/** 날짜별 묶음 */
export type Group = { offset: number; due: string; items: Item[] };
export function groupByDay(items: Item[]): Group[] {
  const out: Group[] = [];
  for (const it of items) {
    const last = out[out.length - 1];
    if (last && last.offset === it.offset) last.items.push(it);
    else out.push({ offset: it.offset, due: it.due, items: [it] });
  }
  return out;
}

/** 공유 글: 진행률과 D-day만(주소·할 일 내용 없음) */
export function shareMessage(prog: Progress, phase: Phase, link: string): string {
  const when = phase.kind === 'before' ? `이사 D-${phase.left}` : phase.kind === 'day' ? '오늘 이사 날' : `이사 D+${phase.nth}`;
  const head = prog.pct >= 100 ? `${when}, 이사 준비 다 끝냈어요!` : `${when}, 이사 준비 ${prog.pct}% 했어요.`;
  return `${head}\n할 일 ${prog.total}개 중 ${prog.done}개 완료\n이사 체크리스트 D-day로 챙기는 중\n${link}`.trim();
}

export const offsetLabel = dLabel;
