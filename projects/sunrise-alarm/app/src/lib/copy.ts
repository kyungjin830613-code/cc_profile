// 화면 공통 문구·작은 글 만들기(테스트에서도 쓴다)
export const NOTICE = '일출 시각은 계산값이며 지형·날씨에 따라 실제와 다를 수 있어요.';

/** '1시간 12분' / '12분' / '1분 미만' */
export function untilText(ms: number): string {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return '1분 미만';
  const h = Math.floor(m / 60);
  return h ? `${h}시간 ${m % 60}분` : `${m}분`;
}

/** 어제보다 낮 길이 변화(초 단위 입력) */
export function dayDiffText(todaySec: number, yesterdaySec: number): string {
  const d = todaySec - yesterdaySec;
  const a = Math.abs(d);
  if (a < 5) return '어제와 거의 같아요';
  const t = a >= 60 ? `${Math.floor(a / 60)}분 ${a % 60}초` : `${a}초`;
  return `어제보다 ${t} ${d > 0 ? '늘었어요' : '줄었어요'}`;
}

/** 마지막 글자에 받침이 있는지(한글이 아니면 숫자·영문 끝소리로 대략 판단) */
function lastBatchim(word: string): number {
  const c = word.trim().slice(-1);
  const code = c.charCodeAt(0) - 0xac00;
  if (code >= 0 && code <= 11171) return code % 28; // 0 = 받침 없음, 8 = ㄹ
  return /[013678mnl]$/i.test(c) ? 1 : 0;
}

/** '부산은' / '마포구는' */
export const eunNeun = (word: string) => `${word}${lastBatchim(word) ? '은' : '는'}`;

/** '부산으로' / '마포구로' / '울릉도로' / '서울로'(ㄹ 받침은 '로') */
export const euroRo = (word: string) => {
  const b = lastBatchim(word);
  return `${word}${b && b !== 8 ? '으로' : '로'}`;
};
