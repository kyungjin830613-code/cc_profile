// 안전 검사: 욕설·비하·성적 표현·위협(보내기 전 경고, 받는 쪽은 거절)과 개인정보(전화번호·계좌번호 등, 안내만).
//
// 방침(PRD에도 기록)
// - 띄어쓰기·문장부호·이모지를 지우고 비교한다('씨 발', '씨.발' 모두 잡는다). 한글 사이에 끼운 숫자도 지운다('씨1발').
// - 오탐을 줄이려고 뜻이 여러 개인 짧은 말은 넣지 않는다: '시바'(시바견·공시 바로), '새끼'(새끼손가락·새끼 고양이),
//   '자지/보지'(자지 말고·보지 마), '미친'(미친 듯이 고마워), '죽여준다'(맛이 죽여준다).
// - 띄어쓰기를 지우면 생기는 오탐('다섯 시 발표' → '시발')을 막으려고 '시발'은 낱말 안에서만 찾고, 시발점·시발역 같은 말은 먼저 지운다.
// - 관용 표현은 잡지 않는다: '죽어라 공부했다', '분위기 죽인다', '닥쳐오는 추위', '등신대', '엄마를 졸라서', '불이 꺼져서'.
// - 검증 목록(잡을 말·잡지 말아야 할 말)은 snowball.test.ts 에 있다. 놓친 말이 생기면 목록과 여기에 함께 더한다.

export function normalize(text: string): string {
  const t = text.toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, '');
  return t.replace(/([가-힣ㄱ-ㅎ])\d+(?=[가-힣ㄱ-ㅎ])/g, '$1');
}

export type Flag = 'swear' | 'hate' | 'sexual' | 'threat';

// word: true 이면 띄어쓰기로 나뉜 낱말 안에서만 찾는다('다섯 시 발표'가 '시발'로 붙지 않게)
const RULES: { flag: Flag; re: RegExp; word?: boolean }[] = [
  // 욕설
  { flag: 'swear', re: /시(발|팔|빨)|쉬(발|빨|팔)/, word: true },
  // 낱말 하나로만 쓴 '졸라'·'꺼져'·'ㅗ'(엄마를 졸라서·불이 꺼져서는 통과)
  { flag: 'swear', re: /^(졸라|졸래|꺼져|꺼져라|꺼져버려|ㅗ+)$/, word: true },
  { flag: 'swear', re: /(씨|씹|쓉|씌|쒸|쓔)(발|팔|빨|벌|바|파)|쓰바|ㅅㅂ|ㅆㅂ|ㅅㅍ|ㅆㅍ|(시|씨)ㅂ|ㅅ(발|팔|빨)|ㅆ(발|빨)|씹(새|색|쌔|할|년|놈|창)|십(새|쌔|색)(끼|기|키)/ },
  { flag: 'swear', re: /(병|븅)(신|딱|시나)|ㅂㅅ|ㅄ/ },
  { flag: 'swear', re: /(개|게)(새|색|섀|쉐|쌔)(끼|키|기|퀴)/ },
  { flag: 'swear', re: /(좆|좇|졷|좃)|존(나|나게|만|같|까)|ㅈㄴ|ㅈ같|조낸|엿같/ },
  { flag: 'swear', re: /지랄|ㅈㄹ|염병|엠병|썅|쌍놈|쌍년|니미|느금|니애미|엠창|앰창|니애비|애비없|애미없|엿먹|닥쳐(?!오|온|올|와)|등신(?!대|불)|또라이|돌아이/ },
  { flag: 'swear', re: /미친(놈|년|새끼|개)|ㅁㅊ/ },
  // 영어·자판 그대로 친 욕(tlqkf = 시발, qudtls = 병신)
  { flag: 'swear', re: /fuck|shit|bitch|asshole|sibal|tlqkf|qudtls|rotorl/, word: true },
  // 비하
  { flag: 'hate', re: /틀딱|한남충|김치녀|된장녀|맘충|급식충|짱깨|쪽바리|찐따|흑형|똥양인|파오후|홍어새|페미년|한녀충|장애새/ },
  { flag: 'hate', re: /(못생긴|돼지|뚱땡이|뚱보|장애인|정신병자|거지)(년|놈|새끼)/ },
  // 성적 표현
  { flag: 'sexual', re: /섹스|야동|성관계|떡치|따먹|꼴리|꼴려|발정|자위하|강간|성폭|몸캠|알몸|노출사진|벗은사진|가슴만지|엉덩이만지|조건만남|원나잇|몸매보여|가슴보여|벗어봐|벗어줘|야한사진|속옷사진/ },
  // 위협
  { flag: 'threat', re: /죽여버|죽일거|죽일꺼|죽여줄까|뒤져라|뒤질래|뒤져버|디져라|디질래|죽어버려|죽고싶냐|디져(?!트)|자살해(?!서)|자살하라|자살하길|목매달아/ },
  { flag: 'threat', re: /찔러버|칼로찌|패버리|패줄|때려죽|묻어버|불질러|불태워버|가만안둬|가만안둘|가만두지않|협박|신상털|집주소알아/ },
];

/** 다른 뜻의 낱말: 먼저 지우고 본다 */
const SAFE: RegExp[] = [/시발(점|역|택시|표|송|견|생|굴|사|급|령|명|전|달|매|주|목|걸음)/g, /씨발라(먹|내)/g, /보존나무/g, /지랄탄/g, /등신불/g, /성관계자/g];

const clean = (t: string) => SAFE.reduce((a, re) => a.replace(re, ''), t);

export function flagsOf(text: string): Flag[] {
  const whole = clean(normalize(text));
  const words = text.split(/\s+/).map((w) => clean(normalize(w))).filter(Boolean);
  const out = new Set<Flag>();
  for (const r of RULES) {
    const hit = r.word ? words.some((w) => r.re.test(w)) : r.re.test(whole);
    if (hit) out.add(r.flag);
  }
  return [...out];
}

export const FLAG_TEXT: Record<Flag, string> = {
  swear: '욕설',
  hate: '누군가를 깎아내리는 말',
  sexual: '성적인 표현',
  threat: '겁을 주는 말',
};

/** 조사 '로/으로': 받침이 있으면 '으로'(ㄹ 받침은 '로') — '성적인 표현으로', '욕설로' */
export function euro(word: string): string {
  const cp = word.codePointAt(word.length - 1) ?? 0;
  if (cp < 0xac00 || cp > 0xd7a3) return '로';
  const jong = (cp - 0xac00) % 28;
  return jong === 0 || jong === 8 ? '로' : '으로';
}

/** 보내기 전 경고 문구(없으면 빈 글) */
export function warnText(text: string): string {
  const f = flagsOf(text);
  if (!f.length) return '';
  const words = f.map((x) => FLAG_TEXT[x]).join('·');
  return `${words}${euro(words)} 보일 수 있는 말이 있어요. 받는 사람이 상처받지 않게 고쳐 주세요.`;
}

// 개인정보: 막지는 않고 "링크에 들어가요, 빼는 걸 추천" 안내
// 앞에서 찾은 번호는 지우고 다음 종류를 찾는다(전화번호가 계좌번호로 한 번 더 잡히지 않게)
// 정규식 뒤돌아보기((?<=…)·(?<!…))는 쓰지 않는다: iOS 16.3 이하 웹뷰는 이 문법을 읽지 못해 앱 전체가 하얗게 멈춘다.
// '앞이 숫자가 아님'은 (?:^|\D)로 대신한다(앞 글자 하나가 함께 지워져도 검사에는 상관없다).
const PII: { kind: string; re: RegExp }[] = [
  { kind: '주민등록번호', re: /(?:^|\D)\d{6}\s?-\s?[1-4]\d{6}(?!\d)/g },
  { kind: '전화번호', re: /\+82[\s.-]?1[016789][\s.-]?\d{3,4}[\s.-]?\d{4}(?!\d)/g },
  { kind: '전화번호', re: /(?:^|\D)01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}(?!\d)/g },
  { kind: '전화번호', re: /(?:^|\D)0(2|[3-6][1-5]|70)[\s.-]?\d{3,4}[\s.-]?\d{4}(?!\d)/g },
  { kind: '계좌번호', re: /(?:^|\D)\d{3,6}-\d{2,6}-\d{4,8}(?:-\d{1,3})?(?!\d)/g },
  { kind: '계좌번호', re: /(?:^|\D)\d{10,14}(?!\d)/g },
  { kind: '이메일 주소', re: /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi },
];

export function piiKinds(text: string): string[] {
  const out: string[] = [];
  let t = text;
  for (const p of PII) {
    if (t.match(p.re)) {
      if (!out.includes(p.kind)) out.push(p.kind);
      t = t.replace(p.re, ' ');
    }
  }
  return out;
}

export function piiText(text: string): string {
  const k = piiKinds(text);
  if (!k.length) return '';
  return `${k.join('·')}처럼 보이는 내용이 있어요. 링크에 그대로 들어가서 링크를 받은 누구나 볼 수 있으니 빼는 걸 추천해요.`;
}

// 검수 주의: 화면·문구 어디에도 쓰지 않는 말(종교 색, 게임처럼 보이는 말, 민감 주제). 테스트로 소스 전체를 검사한다.
export const BANNED_UI = ['성탄', '예수', '교회', '천사', '축복', '은혜', '기도해', '기도할', '하나님', '산타', '점수', '포인트', '보상', '레벨', '랭킹', '순위', '미션', '경품', '당첨', '정치', '선거'];
