// 사람별 색(흰 글자와 대비 4.5:1 이상)과 '움직임 줄이기' 설정 확인
export const PERSON_COLORS = ['#c2410c', '#1864ab', '#237032', '#c2255c', '#6741d9', '#0b7285', '#99580a', '#a61e4d', '#4d7c0f', '#364fc7', '#9c36b5', '#495057'];

export const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
