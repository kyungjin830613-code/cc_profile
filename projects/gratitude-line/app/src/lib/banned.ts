// 검수 주의: 정신건강 진단·치료·효과를 말하는 표현은 앱 어디에도 쓰지 않는다(테스트로 화면 문구 전체를 검사).
export const BANNED = [
  '우울', '불안', '치료', '치유', '진단', '처방', '증상', '상담', '정신건강', '정신 건강', '심리',
  '스트레스 해소', '해소', '완화', '극복', '효과', '개선', '회복', '힐링', '테라피', '명상', '마음 건강', '자존감',
];

export function findBanned(text: string): string[] {
  return BANNED.filter((w) => text.includes(w));
}
