// 공유용 결과 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
import { charSvg, svgUri } from './art';
import { bestOf } from './engine';
import { NOTICE } from './banned';
import type { PsyTest, Result } from './tests';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}

/** 너비에 맞춰 줄 나누기(띄어쓰기 단위, 너무 긴 낱말은 글자 단위) */
export function wrapText(measure: (s: string) => number, text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= max) {
      cur = next;
      continue;
    }
    if (cur) lines.push(cur);
    cur = word;
    while (measure(cur) > max && cur.length > 1) {
      let k = cur.length - 1;
      while (k > 1 && measure(cur.slice(0, k)) > max) k--;
      lines.push(cur.slice(0, k));
      cur = cur.slice(k);
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function roundRect(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}

/** 결과 카드 이미지(PNG data URL) */
export async function drawShareCard(t: PsyTest, r: Result): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  // 바탕: 테스트 색 + 물방울 무늬
  x.fillStyle = t.soft;
  x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = '#ffffff';
  x.globalAlpha = 0.55;
  for (let i = 0; i < 18; i++) {
    const px = ((i * 197) % 1080) + 20;
    const py = ((i * 331) % 1350) + 20;
    x.beginPath();
    x.arc(px, py, 10 + (i % 4) * 8, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;

  // 흰 카드
  x.fillStyle = '#ffffff';
  roundRect(x, 56, 56, 968, 1238, 56);
  x.fill();

  x.textAlign = 'center';
  x.fillStyle = t.color;
  x.font = `800 42px ${FONT}`;
  x.fillText(t.title, 540, 146);

  const img = await loadImg(svgUri(charSvg(r.art)));
  if (img) x.drawImage(img, 330, 180, 420, 420);

  x.fillStyle = '#4e5968';
  x.font = `700 36px ${FONT}`;
  x.fillText('나는', 540, 664);
  x.fillStyle = '#191f28';
  let size = 84;
  x.font = `900 ${size}px ${FONT}`;
  while (x.measureText(r.name).width > 900 && size > 48) {
    size -= 4;
    x.font = `900 ${size}px ${FONT}`;
  }
  x.fillText(r.name, 540, 752);

  x.fillStyle = '#4e5968';
  x.font = `600 38px ${FONT}`;
  wrapText((s) => x.measureText(s).width, r.summary, 860)
    .slice(0, 2)
    .forEach((l, i) => x.fillText(l, 540, 824 + i * 52));

  // 공감 특징 3개
  x.textAlign = 'left';
  x.font = `600 34px ${FONT}`;
  r.traits.slice(0, 3).forEach((tr, i) => {
    const y = 966 + i * 66;
    x.fillStyle = t.soft;
    roundRect(x, 120, y - 46, 840, 60, 30);
    x.fill();
    x.fillStyle = t.color;
    x.fillText('✓', 148, y - 4);
    x.fillStyle = '#191f28';
    const line = wrapText((s) => x.measureText(s).width, tr, 740)[0];
    x.fillText(line, 196, y - 4);
  });

  // 찰떡궁합
  const best = bestOf(t, r);
  x.textAlign = 'center';
  const bimg = await loadImg(svgUri(charSvg(best.art)));
  x.fillStyle = '#f4f2fa';
  roundRect(x, 120, 1132, 840, 96, 48);
  x.fill();
  if (bimg) x.drawImage(bimg, 136, 1140, 80, 80);
  x.fillStyle = '#4e5968';
  x.font = `700 32px ${FONT}`;
  x.textAlign = 'left';
  x.fillText('찰떡궁합', 236, 1192);
  x.fillStyle = '#191f28';
  x.font = `800 34px ${FONT}`;
  const bn = wrapText((s) => x.measureText(s).width, best.name, 560)[0];
  x.fillText(bn, 388, 1192);

  x.textAlign = 'center';
  x.fillStyle = '#4e5968';
  x.font = `500 24px ${FONT}`;
  x.fillText(`토스 「심심풀이 심리테스트」 · ${NOTICE}`, 540, 1270, 900);
  return c.toDataURL('image/png');
}
