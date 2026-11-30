// 검수 주의 표현. 풀이 50문구·키워드·함께 할 일·화면·공유 카드 어디에도 들어가면 안 된다(테스트로 전체 검사).
export const BANNED_GROUPS: Record<string, string[]> = {
  // 결혼·이별 권유
  relationship: ['결혼', '웨딩', '청혼', '프러포즈', '이별', '헤어', '그만 만나', '끝내', '갈라'],
  // 외모 평가
  looks: ['외모', '얼굴', '잘생', '예쁘', '못생', '몸매', '키가', '살 빼', '뚱뚱'],
  // 성별 고정관념
  gender: ['남자답', '여자답', '남자는', '여자는', '남자가', '여자가', '남자라서', '여자라서', '남친', '여친'],
  // 점수 경쟁·순위·보상(게임 분류 피하기)
  compete: ['순위', '랭킹', '1등', '꼴등', '보상', '포인트', '점수', '게임', '레벨', '승리', '이겼', '졌다'],
  // 놀림·불행 표현
  tease: ['최악', '꽝', '불행', '저주', '불길', '망했', '안 맞아', '안 어울', '포기'],
};
export const BANNED = Object.values(BANNED_GROUPS).flat();

export function findBanned(text: string): string[] {
  return BANNED.filter((w) => text.includes(w));
}
