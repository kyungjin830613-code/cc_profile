// "우리 집 배출표" 공유 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다. 개인정보 없음.
import { catIcon, svgUri } from './art';
import { GROUPS, GROUP_IDS, DAY_LABELS, groupLabel, ruleText, timeText, weekTable, type GroupId, type Settings } from './schedule';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}
function round(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}

/** 매일 내놓는 묶음은 위에 한 줄로 따로, 나머지는 요일별 줄에 */
export function cardRows(s: Settings): { label: string; groups: GroupId[] }[] {
  const daily = GROUP_IDS.filter((g) => s.rules[g].days.length === 7 && !s.rules[g].biweekly);
  const rows = weekTable(s).map((r) => ({ label: DAY_LABELS[r.wd], groups: r.groups.filter((g) => !daily.includes(g)) }));
  return daily.length ? [{ label: '매일', groups: daily }, ...rows] : rows;
}

export async function drawScheduleCard(s: Settings): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;
  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#eef8e6');
  bg.addColorStop(1, '#f4f8fb');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  x.textAlign = 'left';
  x.fillStyle = '#2f7a1e';
  x.font = `800 40px ${FONT}`;
  x.fillText('분리수거 알리미', 72, 110);
  x.fillStyle = '#191f28';
  x.font = `800 72px ${FONT}`;
  x.fillText('우리 집 배출표', 72, 196);
  x.fillStyle = '#4e5968';
  x.font = `600 34px ${FONT}`;
  x.fillText(`배출 시간 · ${timeText(s)}`, 72, 254);

  const icons = new Map<GroupId, HTMLImageElement | null>();
  for (const g of GROUPS) icons.set(g.id, await loadImg(svgUri(catIcon(g.cats[0]))));

  const rows = cardRows(s);
  const top = 300;
  const bottom = 1220;
  const rowH = Math.min(124, (bottom - top) / rows.length);
  x.fillStyle = '#ffffff';
  round(x, 56, top - 12, 968, rowH * rows.length + 24, 40);
  x.fill();

  rows.forEach((r, i) => {
    const y = top + i * rowH;
    if (i > 0) {
      x.strokeStyle = '#eef1f4';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(90, y);
      x.lineTo(990, y);
      x.stroke();
    }
    const weekend = r.label === '토' || r.label === '일';
    x.fillStyle = r.label === '매일' ? '#2f7a1e' : weekend ? '#5c6673' : '#191f28';
    x.textAlign = 'center';
    x.font = `800 ${r.label === '매일' ? 32 : 38}px ${FONT}`;
    x.fillText(r.label, 128, y + rowH / 2 + 13);
    x.textAlign = 'left';
    if (!r.groups.length) {
      x.fillStyle = '#6b7684';
      x.font = `600 28px ${FONT}`;
      x.fillText(rows[0].label === '매일' ? '매일 내놓는 것만' : '쉬는 날', 200, y + rowH / 2 + 10);
      return;
    }
    // 알약 모양 칸: 아이콘 + 이름, 넘치면 다음 줄
    x.font = `700 28px ${FONT}`;
    const pills = r.groups.map((g) => {
      const label = s.rules[g].biweekly ? `${groupLabel(g)}(격주)` : groupLabel(g);
      return { g, label, w: 58 + x.measureText(label).width + 22 };
    });
    const lines: (typeof pills)[] = [[]];
    let used = 0;
    for (const p of pills) {
      if (used + p.w > 790 && lines[lines.length - 1].length) {
        lines.push([]);
        used = 0;
      }
      lines[lines.length - 1].push(p);
      used += p.w + 10;
    }
    const ph = lines.length > 1 ? 46 : 54;
    const gap = 8;
    const blockH = lines.length * ph + (lines.length - 1) * gap;
    lines.forEach((ln, li) => {
      let px = 200;
      const py = y + (rowH - blockH) / 2 + li * (ph + gap);
      for (const p of ln) {
        x.fillStyle = '#f4f6f8';
        round(x, px, py, p.w, ph, ph / 2);
        x.fill();
        const img = icons.get(p.g);
        if (img) x.drawImage(img, px + 6, py + 4, ph - 8, ph - 8);
        x.fillStyle = '#333d4b';
        x.font = `700 ${lines.length > 1 ? 26 : 28}px ${FONT}`;
        x.fillText(p.label, px + ph + 4, py + ph / 2 + 10);
        px += p.w + 10;
      }
    });
  });

  x.textAlign = 'center';
  x.fillStyle = '#5c6673';
  x.font = `500 28px ${FONT}`;
  x.fillText('지역마다 배출 기준이 다를 수 있어요 · 토스에서 「분리수거 알리미」', 540, 1290);
  return c.toDataURL('image/png');
}

/** 메시지로 보낼 배출표 글 */
export function scheduleText(s: Settings): string {
  const lines = GROUPS.filter((g) => s.rules[g.id].days.length).map((g) => `· ${g.label}: ${ruleText(s.rules[g.id])}`);
  return [`[우리 집 배출표]`, `배출 시간: ${timeText(s)}`, ...lines].join('\n');
}
