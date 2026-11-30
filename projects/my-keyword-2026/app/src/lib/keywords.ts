// 질문 8개와 키워드 16종. 문구는 모두 새로 쓴 것(다른 테스트 문구·상표 사용 없음).
//
// 키워드는 4가지 축의 조합(2x2x2x2 = 16)으로 정해진다. 비트 순서: A(8) B(4) C(2) D(1)
//   A 나아감(1) / 머무름(0)   B 함께(1) / 혼자(0)   C 새로움(1) /깊어짐(0)   D 마음(1) /계획(0)
// 각 축은 질문 2개가 맡는다. 첫 질문 가중치는 홀수(±3, ±1), 두 번째는 짝수(±4, ±2)라서
// 합이 0이 될 수 없다(동점 없음). 합이 0보다 크면 그 축의 비트가 1.

export type Axis = 0 | 1 | 2 | 3; // 0=A 1=B 2=C 3=D

export interface Option {
  label: string;
  emoji: string;
  weight: number;
}

export interface Question {
  title: string;
  axis: Axis;
  options: [Option, Option, Option, Option];
}

export const QUESTIONS: Question[] = [
  {
    title: '2026년 달력을 넘겨 보면\n가장 많이 보이는 건?',
    axis: 0,
    options: [
      { emoji: '🚩', label: '새로 시작한 일들의 첫날', weight: 3 },
      { emoji: '📅', label: '조금씩 늘어난 약속과 계획', weight: 1 },
      { emoji: '☕', label: '비워 둔 여유로운 주말', weight: -1 },
      { emoji: '🛋️', label: '늘 같은 자리의 편안한 루틴', weight: -3 },
    ],
  },
  {
    title: '올해 가장 기억에 남는 순간,\n내 옆에는?',
    axis: 1,
    options: [
      { emoji: '🎉', label: '왁자지껄 여러 사람', weight: 3 },
      { emoji: '🤝', label: '마음 잘 맞는 단짝 한 명', weight: 1 },
      { emoji: '🎧', label: '좋아하는 노래 한 곡', weight: -1 },
      { emoji: '🌙', label: '오롯이 나 혼자', weight: -3 },
    ],
  },
  {
    title: '올해 내 사진첩을\n가장 많이 채운 건?',
    axis: 2,
    options: [
      { emoji: '🗺️', label: '처음 가 본 곳들', weight: 3 },
      { emoji: '✨', label: '처음 해 본 것들', weight: 1 },
      { emoji: '🍜', label: '자주 가는 단골집', weight: -1 },
      { emoji: '📒', label: '꾸준히 남긴 기록', weight: -3 },
    ],
  },
  {
    title: '무언가를 정해야 할 때\n나는?',
    axis: 3,
    options: [
      { emoji: '💫', label: '끌리는 대로 바로 정한다', weight: 3 },
      { emoji: '😊', label: '기분 좋아지는 쪽을 고른다', weight: 1 },
      { emoji: '⚖️', label: '좋은 점과 아쉬운 점을 따져 본다', weight: -1 },
      { emoji: '🗂️', label: '계획표부터 세운다', weight: -3 },
    ],
  },
  {
    title: '힘이 빠진 날,\n나를 다시 일으킨 건?',
    axis: 0,
    options: [
      { emoji: '🎯', label: '다음 목표 떠올리기', weight: 4 },
      { emoji: '🚶', label: '가볍게 몸 움직이기', weight: 2 },
      { emoji: '🍵', label: '따뜻한 차 한 잔과 낮잠', weight: -2 },
      { emoji: '🌿', label: '아무것도 안 하는 하루', weight: -4 },
    ],
  },
  {
    title: '올해 나에게\n가장 고마운 존재는?',
    axis: 1,
    options: [
      { emoji: '👫', label: '늘 함께해 준 사람들', weight: 4 },
      { emoji: '📱', label: '먼저 연락 주던 친구', weight: 2 },
      { emoji: '🎨', label: '나만의 취미 시간', weight: -2 },
      { emoji: '💪', label: '꾸준히 해낸 나 자신', weight: -4 },
    ],
  },
  {
    title: '2026년을 한 장면으로\n남긴다면?',
    axis: 2,
    options: [
      { emoji: '🚪', label: '새 문을 활짝 여는 장면', weight: 4 },
      { emoji: '🛤️', label: '낯선 길을 걷는 장면', weight: 2 },
      { emoji: '📚', label: '차곡차곡 쌓인 책장', weight: -2 },
      { emoji: '🌳', label: '나무가 뿌리 내리는 장면', weight: -4 },
    ],
  },
  {
    title: '올해의 나를\n가장 잘 설명하는 말은?',
    axis: 3,
    options: [
      { emoji: '💗', label: '마음 가는 대로', weight: 4 },
      { emoji: '🍀', label: '느낌이 좋으면 일단 해 보기', weight: 2 },
      { emoji: '👣', label: '차근차근 한 걸음씩', weight: -2 },
      { emoji: '📝', label: '꼼꼼한 준비가 절반', weight: -4 },
    ],
  },
];

export interface Keyword {
  id: number;
  name: string;
  /** 올해 한 줄 정리 */
  summary: string;
  strengths: [string, string, string];
  /** 2027년에 어울리는 다짐 한 줄 */
  resolve: string;
  /** 2027 다짐 카드(1월 1일부터)에 들어갈 작은 실천 3가지 */
  plan: [string, string, string];
  luckyColor: string;
  luckyHex: string;
  /** 궁합 문구에 쓰는 '이 키워드가 가져오는 것' */
  give: string;
  /** 둘이 함께 해 보면 좋을 일 */
  together: string;
}

export const KEYWORDS: Keyword[] = [
  { id: 0, name: '단단함', summary: '흔들려도 제자리를 지킨, 뿌리 깊은 한 해였어요.', strengths: ['꾸준함', '책임감', '차분한 판단력'], resolve: '2027년엔 단단한 나에게 작은 모험 하나를 선물하기', plan: ['한 달에 한 번 처음 가 보는 곳 가기', '잘한 일 하루 한 줄 적기', '믿는 사람에게 먼저 고마움 전하기'], luckyColor: '숲 초록', luckyHex: '#2f8f5b', give: '든든한 중심', together: '둘만의 단골 산책길 만들기' },
  { id: 1, name: '쉼표', summary: '잘 쉬는 법을 배우며 나를 아껴 준 한 해였어요.', strengths: ['균형 감각', '나를 돌보는 힘', '여유로운 시선'], resolve: '2027년에도 나만의 쉼표를 꼭 지켜 주기', plan: ['일주일에 하루는 느긋한 저녁 만들기', '좋아하는 노래 목록 새로 채우기', '잠들기 전 휴대폰 내려놓기 10분'], luckyColor: '민트', luckyHex: '#4fbfa5', give: '편안한 여유', together: '느긋한 브런치 약속 잡기' },
  { id: 2, name: '발견', summary: '몰랐던 나의 취향과 재능을 하나씩 찾아낸 한 해였어요.', strengths: ['호기심', '관찰력', '배우는 즐거움'], resolve: '2027년엔 찾아낸 좋아하는 것을 한 뼘 더 키우기', plan: ['새로 알게 된 취미 꾸준히 이어 가기', '궁금한 것 메모장 만들기', '배운 것 한 가지 누군가에게 알려 주기'], luckyColor: '레몬 노랑', luckyHex: '#f5c518', give: '반짝이는 호기심', together: '서로 좋아하는 것 하나씩 소개해 주기' },
  { id: 3, name: '설렘', summary: '작은 일에도 두근거리며 매일을 새롭게 맞은 한 해였어요.', strengths: ['풍부한 감수성', '밝은 에너지', '시작하는 용기'], resolve: '2027년엔 설레는 마음을 행동 하나로 옮기기', plan: ["미뤄 둔 '해 보고 싶은 일' 하나 시작하기", '설렌 순간 사진으로 남기기', '새로운 사람에게 먼저 인사하기'], luckyColor: '체리 핑크', luckyHex: '#ff7aa2', give: '두근거리는 마음', together: '처음 가 보는 동네 구경 가기' },
  { id: 4, name: '든든함', summary: '곁에 있는 사람들에게 기댈 언덕이 되어 준 한 해였어요.', strengths: ['믿음직함', '배려심', '한결같은 태도'], resolve: '2027년엔 나도 누군가에게 편하게 기대 보기', plan: ["도움이 필요할 땐 '도와줘' 먼저 말하기", '오래된 친구에게 안부 전하기', '나를 위한 선물 하나 고르기'], luckyColor: '밤하늘 남색', luckyHex: '#34518f', give: '믿음직한 어깨', together: '서로의 새해 계획 들어 주기' },
  { id: 5, name: '온기', summary: '따뜻한 말 한마디로 주변을 환하게 만든 한 해였어요.', strengths: ['다정함', '공감하는 힘', '분위기를 밝히는 힘'], resolve: '2027년엔 나에게도 따뜻한 말 건네기', plan: ["하루 한 번 나에게 '수고했어' 말하기", '고마운 사람에게 손편지 쓰기', '좋아하는 사람들과 밥 한 끼'], luckyColor: '귤빛 주황', luckyHex: '#ff9a3c', give: '따뜻한 마음', together: '따뜻한 음식 함께 만들어 먹기' },
  { id: 6, name: '연결', summary: '사람과 사람, 일과 일을 이어 주며 새 인연을 만든 한 해였어요.', strengths: ['소통력', '센스 있는 연결', '열린 마음'], resolve: '2027년엔 새로 만난 인연을 오래 이어 가기', plan: ['한 달에 한 번 소중한 사람과 약속 잡기', '새 모임 하나 가 보기', '좋은 소식은 먼저 나누기'], luckyColor: '바다 파랑', luckyHex: '#3a8dde', give: '다리를 놓는 힘', together: '서로의 친구를 한 명씩 소개하기' },
  { id: 7, name: '웃음', summary: '함께 웃을 일이 가득해서 매일이 가벼웠던 한 해였어요.', strengths: ['유쾌함', '친화력', '밝은 시선'], resolve: '2027년엔 웃음 가득한 순간을 더 자주 만들기', plan: ['웃겼던 순간 기록장 만들기', '친구와 소소한 이벤트 하나 꾸미기', '하루 한 번 크게 웃기'], luckyColor: '해바라기 노랑', luckyHex: '#ffc93c', give: '환한 웃음', together: '올해 가장 웃겼던 순간 다시 이야기하기' },
  { id: 8, name: '성장', summary: '어제보다 한 뼘 자란 나를 매일 만난 한 해였어요.', strengths: ['끈기', '배움에 대한 열정', '목표를 향한 집중력'], resolve: '2027년엔 자란 만큼 나를 칭찬해 주기', plan: ['매달 해낸 일 한 가지 적기', '새로 배울 것 하나 정하기', '작은 목표를 이룬 날엔 나에게 선물하기'], luckyColor: '새싹 연두', luckyHex: '#7cc84a', give: '한 뼘씩 자라는 힘', together: '같이 배울 것 하나 정하기' },
  { id: 9, name: '몰입', summary: '좋아하는 일에 푹 빠져서 시간 가는 줄 몰랐던 한 해였어요.', strengths: ['집중력', '깊이 있는 실력', '끝까지 해내는 힘'], resolve: '2027년엔 몰입한 만큼 충분히 쉬어 주기', plan: ['몰입한 결과물을 한곳에 모으기', '집중 시간과 쉬는 시간 나눠 정하기', '좋아하는 일을 함께할 동료 찾기'], luckyColor: '라벤더 보라', luckyHex: '#7b5cd6', give: '깊이 파고드는 힘', together: '각자 좋아하는 일 하며 나란히 카페 가기' },
  { id: 10, name: '도전', summary: '망설이던 일에 먼저 손을 든, 용감한 한 해였어요.', strengths: ['용기', '실행력', '새로운 길을 여는 힘'], resolve: '2027년엔 더 큰 꿈에 한 번 더 손들기', plan: ['해 보고 싶은 일 3가지 적기', '작게라도 먼저 시작해 보기', '도전한 나에게 박수 쳐 주기'], luckyColor: '불꽃 빨강', luckyHex: '#ff5a4e', give: '앞장서는 용기', together: '둘이 함께 새로운 것 하나 도전하기' },
  { id: 11, name: '반전', summary: '예상 밖의 일들이 좋은 기회로 바뀐, 반전 있는 한 해였어요.', strengths: ['유연함', '순발력', '변화를 기회로 바꾸는 눈'], resolve: '2027년엔 내 앞의 새로운 장면을 즐기기', plan: ['계획에 없던 하루를 일부러 만들기', '새로운 방법으로 익숙한 일 해 보기', '올해의 반전 순간 다시 떠올려 보기'], luckyColor: '오로라 청록', luckyHex: '#19b7c4', give: '기분 좋은 반전', together: '즉흥 나들이 한 번 떠나기' },
  { id: 12, name: '수확', summary: '함께 땀 흘린 일들이 열매를 맺은 뿌듯한 한 해였어요.', strengths: ['성실함', '팀워크', '결과를 만드는 힘'], resolve: '2027년엔 거둔 열매를 나누며 새 씨앗 심기', plan: ['올해의 수확 목록 만들기', '도와준 사람들에게 고마움 전하기', '내년에 심을 씨앗 하나 정하기'], luckyColor: '황금빛', luckyHex: '#e0a526', give: '알찬 결실', together: '서로의 올해 수확 축하해 주기' },
  { id: 13, name: '응원', summary: '누군가의 꿈에 박수를 보내며 함께 힘을 낸 한 해였어요.', strengths: ['다정한 리더십', '힘이 되는 말', '함께 가는 힘'], resolve: '2027년엔 나에게도 큰 박수 보내기', plan: ['친구의 작은 성공에 먼저 축하하기', '나를 응원하는 말 한 줄 적어 두기', '함께할 목표 하나 만들기'], luckyColor: '코랄', luckyHex: '#ff7f6b', give: '힘이 되는 박수', together: '서로의 2027 목표 응원 메시지 보내기' },
  { id: 14, name: '확장', summary: '무대를 넓혀 새로운 세계로 한 걸음씩 나아간 한 해였어요.', strengths: ['넓은 시야', '적응력', '기획력'], resolve: '2027년엔 넓힌 세계에서 나만의 자리 만들기', plan: ['새로운 분야 책 한 권 읽기', '가 보고 싶은 곳 지도에 표시하기', '새로 만난 사람과 함께 할 일 찾기'], luckyColor: '하늘 파랑', luckyHex: '#4aa3ff', give: '넓어지는 시야', together: '함께 가 보고 싶은 곳 지도 만들기' },
  { id: 15, name: '모험', summary: '새로운 사람, 새로운 장소와 함께 신나게 달린 한 해였어요.', strengths: ['추진력', '모험심', '사람을 모으는 힘'], resolve: '2027년엔 함께 떠날 다음 모험 정하기', plan: ['함께 갈 여행 계획 세우기', '처음 해 보는 활동 하나 해 보기', '모험 일지 한 권 만들기'], luckyColor: '노을 주황', luckyHex: '#ff7b2e', give: '신나는 추진력', together: '함께 떠날 여행 날짜 정하기' },
];

/** 궁합 이름: 서로 다른 축 개수(0~4)에 따라 */
export const PAIR_TITLES = ['쌍둥이 같은 사이', '결이 닮은 단짝', '서로 채워 주는 짝꿍', '다른 듯 통하는 사이', '정반대라 더 빛나는 조합'] as const;
