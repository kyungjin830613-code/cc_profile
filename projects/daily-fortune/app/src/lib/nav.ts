// 휴대폰 '뒤로' 처리: 기록(history)에 남긴 화면 상태를 실제로 보여 줄 화면으로 바꾼다.
export type Screen = 'intro' | 'birth' | 'home' | 'field' | 'week' | 'tomorrow' | 'friends' | 'friendAdd' | 'record' | 'share';
export type Nav = { screen: Screen; field?: string; step?: number };

/**
 * 뒤로 가서 만난 기록 → 보여 줄 화면, 안내 몇 번째 장인지, 이 기록을 건너뛸지.
 * 처음 쓰는 날엔 기록이 [안내 1 → 안내 2 → 홈]으로 쌓인다. 생년월일을 이미 넣었는데 안내가 다시 뜨면
 * 어색하므로 홈을 보여 준 채 그 기록을 건너뛴다(홈에서 뒤로 = 앱 닫기).
 */
export function popTarget(st: Nav | null, onboarded: boolean): { screen: Screen; step: number; skip: boolean } {
  const screen = st?.screen ?? 'home';
  if (onboarded && screen === 'intro') return { screen: 'home', step: 0, skip: true };
  return { screen, step: screen === 'intro' ? (st?.step ?? 0) : 0, skip: false };
}
