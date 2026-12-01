// 모닥불 배경 테마. 불 피운 날이 쌓이면 하나씩 열리는 기념 배경(돈과 무관한 기념일 뿐, 잃지 않는다).
export type ThemeId = 'night' | 'sea' | 'snow' | 'forest';

export const THEMES: { id: ThemeId; label: string; need: number; desc: string }[] = [
  { id: 'night', label: '별밤 언덕', need: 0, desc: '처음부터 함께하는 밤하늘' },
  { id: 'sea', label: '밤바다', need: 7, desc: '달빛이 일렁이는 바닷가' },
  { id: 'snow', label: '눈 오는 밤', need: 14, desc: '소복소복 눈이 내리는 밤' },
  { id: 'forest', label: '숲속', need: 21, desc: '반딧불이가 떠다니는 숲' },
];

export const isThemeId = (x: unknown): x is ThemeId => THEMES.some((t) => t.id === x);
export const themeById = (id: ThemeId) => THEMES.find((t) => t.id === id)!;

/** 불 피운 날 수로 열린 테마 */
export const unlockedThemes = (litDays: number): ThemeId[] => THEMES.filter((t) => litDays >= t.need).map((t) => t.id);
export const isUnlocked = (id: ThemeId, litDays: number) => litDays >= themeById(id).need;

/** 다음에 열릴 테마(없으면 null) */
export function nextTheme(litDays: number) {
  return THEMES.find((t) => litDays < t.need) ?? null;
}

/** 기록 화면 안내. 배경 이름 뒤 조사가 받침에 따라 틀리지 않게 '배경이'로 받는다('밤바다'이 → '밤바다' 배경이) */
export function nextThemeLine(litDays: number): string {
  const next = nextTheme(litDays);
  return next ? `불 피운 날 ${next.need}일이면 '${next.label}' 배경이 열려요 (${litDays}/${next.need})` : '모든 배경이 열렸어요';
}
