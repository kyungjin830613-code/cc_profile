// 반려동물 그림: 강아지·고양이·기타(토끼 모양) 실루엣과 표정을 코드로 직접 그린다. 글자 없음.
// 꼬리는 <g class="tail">로 묶어 두어, 체크할 때 CSS로 흔들 수 있다.
import type { Kind, Size } from './age';

export type Mood = 'happy' | 'calm' | 'sleepy';
export type ArtOpts = { kind: Kind; size?: Size; color: string; mood?: Mood; bg?: string | null };

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
function hex(c: string): [number, number, number] {
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
/** a와 b를 t(0~1)만큼 섞는다 */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  return `#${[r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t].map((v) => clamp(v).toString(16).padStart(2, '0')).join('')}`;
}
export const luminance = (c: string) => {
  const [r, g, b] = hex(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

const INK = '#2b2320';

function eyes(mood: Mood, lx: number, rx: number, y: number, dark: boolean, cat: boolean): string {
  const ink = dark ? '#fff4e2' : INK;
  if (mood === 'happy') {
    const arc = (x: number) => `<path d="M${x - 6} ${y + 2} Q${x} ${y - 6} ${x + 6} ${y + 2}" fill="none" stroke="${ink}" stroke-width="3.6" stroke-linecap="round"/>`;
    return arc(lx) + arc(rx);
  }
  if (mood === 'sleepy') {
    const ln = (x: number) => `<path d="M${x - 6} ${y} Q${x} ${y + 4} ${x + 6} ${y}" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>`;
    return ln(lx) + ln(rx);
  }
  const eye = (x: number) =>
    cat
      ? `<ellipse cx="${x}" cy="${y}" rx="5" ry="6.5" fill="${ink}"/><circle cx="${x + 1.6}" cy="${y - 2.2}" r="1.7" fill="${dark ? INK : '#fff'}"/>`
      : `<circle cx="${x}" cy="${y}" r="5.4" fill="${ink}"/><circle cx="${x + 1.8}" cy="${y - 1.8}" r="1.8" fill="${dark ? INK : '#fff'}"/>`;
  return eye(lx) + eye(rx);
}

const blush = (lx: number, rx: number, y: number) => `<ellipse cx="${lx}" cy="${y}" rx="7" ry="4.2" fill="#ff9a9a" opacity=".55"/><ellipse cx="${rx}" cy="${y}" rx="7" ry="4.2" fill="#ff9a9a" opacity=".55"/>`;

function dog(o: ArtOpts): string {
  const c = o.color;
  const dark = luminance(c) < 0.35;
  const deep = mix(c, '#000000', 0.28);
  const light = mix(c, '#ffffff', dark ? 0.42 : 0.6);
  const mood = o.mood ?? 'calm';
  const size = o.size ?? 'medium';
  const bodyRx = size === 'small' ? 38 : size === 'large' ? 50 : 44;
  const bodyRy = size === 'small' ? 36 : size === 'large' ? 46 : 41;
  const headR = size === 'small' ? 38 : size === 'large' ? 40 : 39;
  const ears =
    size === 'small'
      ? `<path d="M68 70 L62 30 Q64 26 70 30 L92 52 Z" fill="${deep}" stroke="${deep}" stroke-width="6" stroke-linejoin="round"/><path d="M132 70 L138 30 Q136 26 130 30 L108 52 Z" fill="${deep}" stroke="${deep}" stroke-width="6" stroke-linejoin="round"/>`
      : `<ellipse cx="64" cy="${size === 'large' ? 86 : 82}" rx="14" ry="${size === 'large' ? 30 : 25}" transform="rotate(16 64 80)" fill="${deep}"/><ellipse cx="136" cy="${size === 'large' ? 86 : 82}" rx="14" ry="${size === 'large' ? 30 : 25}" transform="rotate(-16 136 80)" fill="${deep}"/>`;
  const mouth =
    mood === 'happy'
      ? `<path d="M92 103 Q96 108 100 103 Q104 108 108 103" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M96 106 Q100 118 104 106 Z" fill="#ff7b8a"/>`
      : `<path d="M93 103 Q96.5 107 100 103 Q103.5 107 107 103" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`;
  return `
<g class="tail" style="transform-box:view-box;transform-origin:${100 + bodyRx - 8}px 162px"><path d="M${100 + bodyRx - 8} 162 Q${118 + bodyRx} 156 ${120 + bodyRx} 124" fill="none" stroke="${deep}" stroke-width="12" stroke-linecap="round"/></g>
<ellipse cx="100" cy="${186 - bodyRy}" rx="${bodyRx}" ry="${bodyRy}" fill="${c}"/>
<ellipse cx="100" cy="${196 - bodyRy}" rx="${bodyRx * 0.5}" ry="${bodyRy * 0.62}" fill="${light}"/>
<ellipse cx="80" cy="182" rx="13" ry="8" fill="${light}"/><ellipse cx="120" cy="182" rx="13" ry="8" fill="${light}"/>
${ears}
<circle cx="100" cy="80" r="${headR}" fill="${c}"/>
<ellipse cx="100" cy="98" rx="20" ry="15" fill="${light}"/>
${eyes(mood, 84, 116, 76, dark, false)}
<ellipse cx="100" cy="92" rx="6.5" ry="4.8" fill="${INK}"/>
${mouth}
${mood === 'sleepy' ? '' : blush(74, 126, 92)}`;
}

function cat(o: ArtOpts): string {
  const c = o.color;
  const dark = luminance(c) < 0.35;
  const deep = mix(c, '#000000', 0.25);
  const light = mix(c, '#ffffff', dark ? 0.4 : 0.6);
  const mood = o.mood ?? 'calm';
  const mouth =
    mood === 'happy'
      ? `<path d="M93 101 Q96.5 106 100 101 Q103.5 106 107 101" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`
      : `<path d="M95 101 Q97.5 104 100 101 Q102.5 104 105 101" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
  const wh = dark ? '#fff4e2' : mix(c, '#000000', 0.45);
  const whiskers = `<g stroke="${wh}" stroke-width="1.8" stroke-linecap="round" opacity=".8"><path d="M76 96 L56 92"/><path d="M76 101 L56 103"/><path d="M124 96 L144 92"/><path d="M124 101 L144 103"/></g>`;
  return `
<g class="tail" style="transform-box:view-box;transform-origin:134px 172px"><path d="M134 172 Q170 170 168 136 Q166 112 178 106" fill="none" stroke="${deep}" stroke-width="11" stroke-linecap="round"/></g>
<ellipse cx="100" cy="146" rx="38" ry="40" fill="${c}"/>
<ellipse cx="100" cy="154" rx="20" ry="26" fill="${light}"/>
<ellipse cx="84" cy="183" rx="12" ry="7.5" fill="${light}"/><ellipse cx="116" cy="183" rx="12" ry="7.5" fill="${light}"/>
<path d="M66 70 L68 30 L98 54 Z" fill="${c}" stroke="${c}" stroke-width="6" stroke-linejoin="round"/><path d="M134 70 L132 30 L102 54 Z" fill="${c}" stroke="${c}" stroke-width="6" stroke-linejoin="round"/>
<path d="M72 60 L73 40 L88 53 Z" fill="#ffb3b8"/><path d="M128 60 L127 40 L112 53 Z" fill="#ffb3b8"/>
<ellipse cx="100" cy="84" rx="42" ry="36" fill="${c}"/>
${eyes(mood, 83, 117, 80, dark, true)}
<path d="M96 93 L104 93 L100 98 Z" fill="#ff8f9c" stroke="#ff8f9c" stroke-width="2" stroke-linejoin="round"/>
${mouth}
${whiskers}
${mood === 'sleepy' ? '' : blush(72, 128, 94)}`;
}

function bunny(o: ArtOpts): string {
  const c = o.color;
  const dark = luminance(c) < 0.35;
  const light = mix(c, '#ffffff', dark ? 0.4 : 0.6);
  const mood = o.mood ?? 'calm';
  return `
<g class="tail" style="transform-box:view-box;transform-origin:100px 58px"><ellipse cx="82" cy="34" rx="11" ry="30" transform="rotate(-10 82 58)" fill="${c}"/><ellipse cx="118" cy="34" rx="11" ry="30" transform="rotate(10 118 58)" fill="${c}"/><ellipse cx="82" cy="36" rx="5" ry="20" transform="rotate(-10 82 58)" fill="#ffc2c6"/><ellipse cx="118" cy="36" rx="5" ry="20" transform="rotate(10 118 58)" fill="#ffc2c6"/></g>
<circle cx="146" cy="168" r="12" fill="${light}"/>
<ellipse cx="100" cy="148" rx="44" ry="38" fill="${c}"/>
<ellipse cx="100" cy="156" rx="22" ry="22" fill="${light}"/>
<ellipse cx="82" cy="182" rx="13" ry="7.5" fill="${light}"/><ellipse cx="118" cy="182" rx="13" ry="7.5" fill="${light}"/>
<circle cx="100" cy="90" r="36" fill="${c}"/>
${eyes(mood, 86, 114, 86, dark, false)}
<path d="M96 97 L104 97 L100 101 Z" fill="#ff8f9c" stroke="#ff8f9c" stroke-width="2" stroke-linejoin="round"/>
<path d="M100 101 L100 105 M94 107 Q100 110 106 107" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
${mood === 'sleepy' ? '' : blush(76, 124, 100)}`;
}

/** 반려동물 그림 SVG(정사각형 200). bg를 주면 둥근 바탕을 깐다 */
export function petSvg(o: ArtOpts): string {
  const inner = o.kind === 'dog' ? dog(o) : o.kind === 'cat' ? cat(o) : bunny(o);
  const bg = o.bg ? `<circle cx="100" cy="100" r="100" fill="${o.bg}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">${bg}<ellipse cx="100" cy="190" rx="60" ry="7" fill="#00000014"/>${inner}</svg>`;
}

/** 발자국 도장(글자 없음) */
export function pawSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true"><g fill="${color}"><ellipse cx="24" cy="31" rx="10" ry="8.5"/><ellipse cx="11.5" cy="20" rx="4.6" ry="6"/><ellipse cx="19.5" cy="12.5" rx="4.6" ry="6"/><ellipse cx="28.5" cy="12.5" rx="4.6" ry="6"/><ellipse cx="36.5" cy="20" rx="4.6" ry="6"/></g></svg>`;
}

/** 체크 항목 아이콘(24, currentColor) */
export const ICONS: Record<string, string> = {
  bowl: '<path d="M3 11h18a9 7 0 0 1-18 0Z" fill="currentColor"/><path d="M7 8.5c1-1.6 2.2-1.6 3 0M12 7.5c1-1.6 2.2-1.6 3 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  drop: '<path d="M12 3c3.5 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.4 6-11Z" fill="currentColor"/>',
  leash: '<circle cx="7" cy="7" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.6 9.6 18 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="18.5" cy="18.5" r="2.4" fill="currentColor"/>',
  bone: '<g transform="rotate(-40 12 12)" fill="currentColor"><rect x="6" y="10" width="12" height="4" rx="1"/><circle cx="5.6" cy="9.7" r="2.7"/><circle cx="5.6" cy="14.3" r="2.7"/><circle cx="18.4" cy="9.7" r="2.7"/><circle cx="18.4" cy="14.3" r="2.7"/></g>',
  pad: '<rect x="4" y="5" width="16" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12h8M12 8v8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>',
  brush: '<rect x="3" y="14" width="14" height="4" rx="2" transform="rotate(-30 10 16)" fill="currentColor"/><path d="M15 6.5l3.5-2M16.5 9l3.5-2M18 11.5l3-1.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  pill: '<rect x="4" y="8.5" width="16" height="7" rx="3.5" transform="rotate(-35 12 12)" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.2 12 16.8" transform="rotate(-35 12 12)" stroke="currentColor" stroke-width="2"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10a4.5 4.5 0 0 1 8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 10.5l1.6-2.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  cake: '<rect x="4.5" y="11" width="15" height="8.5" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 14.5c2 1.4 3 1.4 5 0s3-1.4 5 0 3 1.4 5 0M12 11V7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 3.5c1.2 1.3 1.2 2.4 0 3-1.2-.6-1.2-1.7 0-3Z" fill="currentColor"/>',
  heart: '<path d="M12 19.5s-7-4.3-7-9.4A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.1c0 5.1-7 9.4-7 9.4Z" fill="currentColor"/>',
};
export const iconSvg = (name: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;

export const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
