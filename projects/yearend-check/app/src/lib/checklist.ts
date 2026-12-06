// 12월 안에 할 일 목록. 모든 규칙·숫자는 docs/FACTS.md에 출처 2곳 이상을 적은 것만 쓴다.
// 기준: 2026년에 번 소득(2026년 귀속, 2027년 1~2월 회사 연말정산). 2027년 귀속부터 바뀌는 내용은 넣지 않는다.
import { daysBetween, monthOf, yearOf } from './dates';

/** 이 앱의 규칙이 확인된 귀속 연도 */
export const RULE_YEAR = 2026;

export type Tool = 'wh' | 'card';
export type Item = {
  id: string;
  /** 목록 제목 */
  title: string;
  /** 공유 카드·짧은 표시용(10자 안팎) */
  short: string;
  /** 한 줄 설명 */
  what: string;
  /** '왜?'를 펼치면 보이는 설명(문단 여러 개) */
  why: string[];
  /** 이 항목과 이어지는 계산기 */
  tool?: Tool;
};

export const ITEM_IDS = ['preview', 'card25', 'pension', 'donation', 'rent', 'family', 'receipts', 'split', 'rate'] as const;
export type ItemId = (typeof ITEM_IDS)[number];

const cache = new Map<number, readonly Item[]>();
/** 그 해(귀속 연도)의 할 일. 해마다 달라지는 날짜는 확인한 해에만 적는다. 같은 해는 같은 배열(화면 비교용) */
export function itemsFor(year: number): readonly Item[] {
  let list = cache.get(year);
  if (!list) cache.set(year, (list = Object.freeze(build(year))));
  return list;
}

function build(year: number): Item[] {
  const previewWhen = year === 2026 ? '2026년에는 10월 28일부터 12월 18일까지 열려요.' : '열리는 기간은 해마다 달라서 홈택스 공지로 확인해요.';
  return [
    {
      id: 'preview',
      title: "홈택스 '연말정산 미리보기' 해 보기",
      short: '미리보기',
      what: '내 예상 세금과 환급·추가 납부를 미리 봐요',
      why: [
        `국세청 홈택스의 '연말정산 미리보기'는 1~9월 카드 사용액을 불러오고, 10~12월 예상 지출을 넣으면 예상 환급액이나 추가 납부액, 카드 공제 효과를 보여 줘요. ${previewWhen}`,
        '경로: 홈택스 → 장려금·연말정산·기부금 → 편리한 연말정산 → 연말정산 미리보기. 결과는 예상치라 확정 금액이 아니에요.',
      ],
    },
    {
      id: 'card25',
      title: '카드 사용액이 총급여 25%를 넘었는지 보기',
      short: '카드 25%',
      what: '25%를 넘게 쓴 부분부터 소득공제가 시작돼요',
      why: [
        '신용카드·체크카드·현금영수증 사용액 가운데 총급여의 25%를 넘는 부분만 소득공제 대상이에요. 25%에 못 미치면 카드 공제는 0원이에요.',
        '넘은 부분의 공제율은 신용카드 15%, 체크카드·현금영수증 30%예요. 그래서 문턱을 넘은 뒤에는 체크카드·현금영수증이 공제율이 두 배예요. 공제 한도가 있고, 세금이나 보험료처럼 사용액에 안 들어가는 결제도 있어요.',
      ],
      tool: 'card',
    },
    {
      id: 'pension',
      title: '연금저축·IRP 넣을지 12월 31일 전에 정하기',
      short: '연금저축·IRP',
      what: '12월 31일까지 들어간 돈만 올해 세액공제돼요',
      why: [
        '연금저축은 1년에 600만 원, IRP와 합쳐 900만 원까지 넣은 돈이 세액공제 대상이에요. 공제율은 지방소득세를 합쳐 총급여 5,500만 원 이하 16.5%, 넘으면 13.2%예요.',
        '그해 12월 31일까지 계좌에 실제로 들어간 돈만 올해 연말정산에 들어가요. 연금 말고 중간에 빼면 세금을 다시 낼 수 있으니, 곧 쓸 돈은 넣지 않아요.',
      ],
    },
    {
      id: 'donation',
      title: '기부금은 12월 31일 전에 내고 영수증 챙기기',
      short: '기부금',
      what: '올해 낸 기부금만 올해 공제돼요',
      why: [
        '기부금 세액공제는 그해에 낸 기부금으로 계산해요. 내년 1월에 내면 내년 몫이에요.',
        '고향사랑기부금은 10만 원까지 기부한 금액만큼 세금이 줄어요(지방소득세 포함). 연말정산 간소화에 안 나오는 기부처는 기부금 영수증을 따로 받아 둬요.',
      ],
    },
    {
      id: 'rent',
      title: '월세 산다면 계약서·이체 내역 모으기',
      short: '월세 서류',
      what: '무주택 세대주·총급여 8,000만 원 이하면 대상일 수 있어요',
      why: [
        '집이 없는 세대의 세대주이고 총급여가 8,000만 원 이하면 낸 월세의 일부를 세액공제받을 수 있어요. 주택 크기·가격 조건도 있어요.',
        '임대차계약서, 월세를 보낸 이체 내역을 모아 두고, 주민등록 주소가 계약서 주소와 같은지(전입신고) 확인해요. 월세에 살지 않으면 확인만 하고 체크해요.',
      ],
    },
    {
      id: 'family',
      title: '부양가족 소득·나이 확인, 겹치지 않게 나누기',
      short: '부양가족',
      what: '가족 1명은 한 사람만 공제받을 수 있어요',
      why: [
        '부양가족은 1년 소득금액이 100만 원 이하여야 해요. 근로소득만 있다면 총급여 500만 원 이하예요. 부모님은 만 60세 이상, 자녀는 만 20세 이하가 기본 조건이에요.',
        '부모님은 형제 중 한 명만, 자녀는 맞벌이 부부 중 한 명만 공제받아요. 둘이 같이 넣으면 나중에 덜 낸 세금과 가산세를 내야 할 수 있어요. 12월에 가족끼리 누가 넣을지 정해 둬요.',
      ],
    },
    {
      id: 'receipts',
      title: '간소화에 안 나올 수 있는 영수증 챙기기',
      short: '영수증',
      what: '안경·현금 결제처럼 빠지기 쉬운 것',
      why: [
        '시력 교정용 안경·콘택트렌즈는 의료비로 1명당 1년 50만 원까지 들어가요. 안경점이 자료를 내지 않았으면 간소화에 안 보이니, 이름과 시력 교정용이 적힌 영수증을 받아 둬요.',
        '의료비는 총급여의 3%를 넘게 쓴 부분부터 공제돼요. 실손보험으로 돌려받은 돈은 빼고 계산해요.',
      ],
    },
    {
      id: 'split',
      title: '추가 납부가 크면 분납할 수 있는지 알아 두기',
      short: '분납',
      what: '10만 원을 넘으면 2~4월에 나눠 낼 수 있어요',
      why: [
        '연말정산으로 더 낼 세금이 10만 원을 넘으면 2월부터 4월까지 월급에서 세 번에 나눠 뗄 수 있어요. 나눠 내도 가산세는 없어요.',
        '1월에 회사에 내는 소득·세액 공제신고서에서 분납 신청을 표시해야 해요. 표시하지 않으면 2월 월급에서 한 번에 빠져요.',
      ],
    },
    {
      id: 'rate',
      title: '매달 떼는 세금 비율(80·100·120%) 알기',
      short: '원천징수 비율',
      what: '1년 진짜 세금은 같고 내는 시점만 달라져요',
      why: [
        '회사는 매달 간이세액표로 세금을 미리 떼요. 근로자는 이 금액의 80%, 100%, 120% 가운데 고를 수 있고, 고르지 않으면 100%예요. 바꾸려면 회사에 원천징수세액 조정신청서를 내요.',
        '80%를 고르면 매달 월급은 조금 늘지만 2월에 더 내거나 덜 돌려받아요. 120%는 반대예요. 1년 동안 내는 진짜 세금(결정세액)은 바뀌지 않아요. 계산기로 내 숫자를 넣어 비교해 봐요.',
      ],
      tool: 'wh',
    },
  ];
}

/** 지금 체크할 귀속 연도: 1~2월은 회사 연말정산 기간이라 지난해 목록을 그대로 보여 준다 */
export function focusYear(today: string): number {
  const y = yearOf(today);
  return monthOf(today) <= 2 ? y - 1 : y;
}

export type Phase =
  | { k: 'before'; days: number } // 12월 31일까지 남은 날
  | { k: 'last' } // 오늘이 12월 31일
  | { k: 'settle'; year: number }; // 1~2월: 지난해 연말정산 기간

export function phaseOf(today: string): Phase {
  const fy = focusYear(today);
  if (fy < yearOf(today)) return { k: 'settle', year: fy };
  const days = daysBetween(today, `${fy}-12-31`);
  return days === 0 ? { k: 'last' } : { k: 'before', days };
}

/** 이 앱이 규칙을 확인한 해가 아니면 true(화면에 '아직 반영 전' 안내) */
export const rulesOutdated = (year: number) => year !== RULE_YEAR;

/** 저장된 체크 중 지금 목록에 있는 것만 센다 */
export function progress(checked: readonly string[], items: readonly Item[]): { done: number; total: number; ratio: number } {
  const ids = new Set(items.map((i) => i.id));
  const done = new Set(checked.filter((c) => ids.has(c))).size;
  const total = items.length;
  return { done, total, ratio: total ? done / total : 0 };
}

/** 준비도에 맞는 한 줄 */
export function progressLine(done: number, total: number): string {
  if (done === 0) return '하나씩 확인하고 체크해 봐요';
  if (done >= total) return '12월 준비 끝! 1월 회사 안내만 챙기면 돼요';
  if (done / total >= 0.75) return `거의 다 왔어요. ${total - done}개 남았어요`;
  if (done / total >= 0.5) return `절반 넘게 확인했어요. ${total - done}개 남았어요`;
  return `좋아요, ${done}개 확인했어요`;
}

export function phaseLine(p: Phase): string {
  if (p.k === 'settle') return `${p.year}년 몫 연말정산 기간이에요. 체크한 서류를 회사에 내요`;
  if (p.k === 'last') return '오늘이 12월 31일, 올해 몫 마지막 날이에요';
  return `12월 31일까지 ${p.days}일 남았어요`;
}

/** 체크 토글(순서는 목록 순서로 정리) */
export function toggle(checked: readonly string[], id: string, items: readonly Item[]): string[] {
  const set = new Set(checked);
  if (set.has(id)) set.delete(id);
  else set.add(id);
  return items.map((i) => i.id).filter((x) => set.has(x));
}
