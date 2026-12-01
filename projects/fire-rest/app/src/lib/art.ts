// 아이콘·안내 그림·로고를 코드로 직접 그린다(SVG, 글자 없음).

const svg = (vb: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" aria-hidden="true">${body}</svg>`;

/** 불꽃 하나(겹 세 개). cx,cy = 바닥 가운데 */
function flame(cx: number, cy: number, s: number): string {
  const p = (k: number, c: string) =>
    `<path d="M${cx} ${cy - 46 * s * k} C${cx + 20 * s * k} ${cy - 26 * s * k} ${cx + 22 * s * k} ${cy - 6 * s * k} ${cx + 13 * s * k} ${cy + 4 * s * k} C${cx + 7 * s * k} ${cy + 10 * s * k} ${cx - 7 * s * k} ${cy + 10 * s * k} ${cx - 13 * s * k} ${cy + 4 * s * k} C${cx - 22 * s * k} ${cy - 6 * s * k} ${cx - 14 * s * k} ${cy - 22 * s * k} ${cx - 8 * s * k} ${cy - 28 * s * k} C${cx - 6 * s * k} ${cy - 18 * s * k} ${cx - 2 * s * k} ${cy - 16 * s * k} ${cx} ${cy - 46 * s * k} Z" fill="${c}"/>`;
  return p(1, '#ff6a2b') + p(0.72, '#ffa53a') + p(0.45, '#ffe08a');
}

/** 엇갈린 장작 두 개 */
function logs(cx: number, cy: number, s: number): string {
  return `<g transform="translate(${cx} ${cy}) scale(${s})"><rect x="-30" y="-6" width="60" height="12" rx="6" fill="#7a4e2c" transform="rotate(-16)"/><rect x="-30" y="-6" width="60" height="12" rx="6" fill="#5e3a20" transform="rotate(16)"/><ellipse cx="27" cy="-8" rx="3.5" ry="5.5" fill="#d4a26a" transform="rotate(-16)"/></g>`;
}

export const icons = {
  log: svg('0 0 48 48', `<rect x="6" y="18" width="36" height="13" rx="6.5" fill="#a8703f"/><ellipse cx="37" cy="24.5" rx="4.5" ry="6.5" fill="#e8bf88"/><ellipse cx="37" cy="24.5" rx="2" ry="3" fill="none" stroke="#a8703f" stroke-width="1.4"/><path d="M12 22 Q18 20 24 23 M14 27 Q20 29 27 27" stroke="#6e4524" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M20 14 C22 10 26 10 25 6" stroke="#ffb35a" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  paper: svg('0 0 48 48', `<path d="M10 10 H32 L38 16 V38 H10 Z" fill="#f3e7cf"/><path d="M32 10 V16 H38" fill="#d9c7a3"/><path d="M15 21 H31 M15 27 H28" stroke="#9c8463" stroke-width="2" stroke-linecap="round"/><path d="M24 44 C30 40 31 36 28 32 C27 35 25 35 25 33 C21 36 20 40 24 44 Z" fill="#ff8a3a"/>`),
  timer: svg('0 0 48 48', `<circle cx="24" cy="26" r="15" fill="none" stroke="#ffd7a8" stroke-width="3"/><path d="M24 26 V17" stroke="#ffb35a" stroke-width="3" stroke-linecap="round"/><path d="M24 26 L30 30" stroke="#ffd7a8" stroke-width="3" stroke-linecap="round"/><rect x="20" y="5" width="8" height="5" rx="2" fill="#ffd7a8"/>`),
  soundOff: svg('0 0 48 48', `<path d="M10 19 H17 L26 11 V37 L17 29 H10 Z" fill="currentColor"/><path d="M32 19 L40 29 M40 19 L32 29" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`),
  soundOn: svg('0 0 48 48', `<path d="M10 19 H17 L26 11 V37 L17 29 H10 Z" fill="currentColor"/><path d="M31 18 C34 21 34 27 31 30 M35 14 C40 19 40 29 35 34" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  record: svg('0 0 48 48', `<rect x="9" y="11" width="30" height="28" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><path d="M9 19 H39" stroke="currentColor" stroke-width="3"/><path d="M17 7 V14 M31 7 V14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M24 35 C28 33 29 30 27 27 C26 29 24.5 29 24.5 27.5 C21.5 29.5 21 32.5 24 35 Z" fill="#ff9a4a"/>`),
  close: svg('0 0 24 24', `<path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`),
  phone: svg('0 0 24 24', `<path d="M6.6 3.5 L9.4 3.3 L10.8 7.4 L8.9 8.9 C9.9 11.1 11.9 13.1 14.1 14.1 L15.6 12.2 L19.7 13.6 L19.5 16.4 C19.4 17.6 18.4 18.5 17.2 18.5 C10.6 18.2 5.8 13.4 5.5 6.8 C5.5 5.6 5.4 4.6 6.6 3.5 Z" fill="currentColor"/>`),
};

/** 도장: 불 피운 날 */
export function stampArt(lit: boolean): string {
  if (!lit) return svg('0 0 40 40', `<circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4" opacity=".55"/>`);
  return svg('0 0 40 40', `<circle cx="20" cy="20" r="18" fill="#3a1c0e"/><circle cx="20" cy="20" r="18" fill="none" stroke="#ff9a4a" stroke-width="2"/>${flame(20, 27, 0.36)}`);
}

/** 첫 사용 안내 그림 3장(글자 없음) */
export function introArt(step: number): string {
  const sky = `<defs><linearGradient id="isk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1233"/><stop offset="1" stop-color="#2d2650"/></linearGradient><radialGradient id="igl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9a4a" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></radialGradient></defs><rect width="200" height="160" rx="28" fill="url(#isk)"/>${[
    [24, 22], [60, 14], [150, 20], [176, 40], [110, 30], [36, 52], [168, 70],
  ]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.8}" fill="#fff6e0" opacity=".85"/>`)
    .join('')}<ellipse cx="100" cy="122" rx="70" ry="20" fill="url(#igl)"/>`;
  if (step === 0) return svg('0 0 200 160', `${sky}${logs(100, 124, 1)}${flame(100, 116, 1.15)}<circle cx="60" cy="88" r="2" fill="#ffd27a"/><circle cx="138" cy="70" r="1.6" fill="#ffb35a"/><circle cx="120" cy="52" r="1.4" fill="#ffd27a"/>`);
  if (step === 1)
    return svg(
      '0 0 200 160',
      `${sky}${logs(100, 128, 0.9)}${flame(100, 122, 0.85)}<g transform="translate(118 34) rotate(14)"><rect x="0" y="0" width="52" height="34" rx="4" fill="#f3e7cf"/><path d="M8 12 H42 M8 21 H34" stroke="#9c8463" stroke-width="3" stroke-linecap="round"/></g><path d="M134 76 C128 86 120 92 110 98" stroke="#fff6e0" stroke-width="2" stroke-dasharray="3 5" fill="none" stroke-linecap="round"/>${[
        [84, 70], [92, 56], [78, 46], [96, 38],
      ]
        .map(([x, y], i) => `<rect x="${x}" y="${y}" width="${4 - i * 0.6}" height="${3 - i * 0.4}" fill="#b9b2aa" opacity="${0.9 - i * 0.18}" transform="rotate(${i * 30} ${x} ${y})"/>`)
        .join('')}`,
    );
  return svg(
    '0 0 200 160',
    `${sky}${logs(70, 128, 0.8)}${flame(70, 122, 0.8)}<g transform="translate(118 46)"><rect x="0" y="0" width="64" height="64" rx="14" fill="#1b1d38" stroke="#ff9a4a" stroke-width="2"/>${[0, 1, 2, 3, 4, 5, 6]
      .map((i) => `<circle cx="${10 + (i % 4) * 14.5}" cy="${18 + Math.floor(i / 4) * 22}" r="5.5" fill="${i < 5 ? '#ff9a4a' : 'none'}" stroke="#ff9a4a" stroke-width="1.6" ${i < 5 ? '' : 'stroke-dasharray="2 2"'}/>`)
      .join('')}</g><path d="M128 128 C136 120 150 120 160 128" stroke="#ffd27a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M134 136 C140 131 148 131 154 136" stroke="#ffd27a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>`,
  );
}

/** 테마 미리보기 그림(글자 없음) */
export function themeArt(id: string): string {
  const pal: Record<string, [string, string, string]> = {
    night: ['#0b1233', '#2d2650', '#0b0f24'],
    sea: ['#0a1a38', '#2c3e64', '#0d1f3d'],
    snow: ['#141f36', '#3d4863', '#2a3246'],
    forest: ['#071614', '#1b3530', '#061210'],
  };
  const [a, b, c] = pal[id] ?? pal.night;
  let extra = '';
  if (id === 'sea') extra = `<rect x="0" y="52" width="120" height="16" fill="#0d1f3d"/><circle cx="88" cy="20" r="8" fill="#f6eedb"/><rect x="84" y="56" width="8" height="1.5" fill="#f6e9c8" opacity=".6"/><rect x="82" y="61" width="12" height="1.5" fill="#f6e9c8" opacity=".4"/>`;
  if (id === 'snow') extra = [10, 30, 52, 74, 96, 108, 20, 64, 86].map((x, i) => `<circle cx="${x}" cy="${8 + ((i * 17) % 50)}" r="1.6" fill="#f2f5ff"/>`).join('') + `<path d="M14 62 L24 40 L34 62 Z M92 62 L102 42 L112 62 Z" fill="#0e1424"/>`;
  if (id === 'forest') extra = `<path d="M0 70 L12 16 L24 70 Z M18 70 L28 28 L38 70 Z M96 70 L108 12 L120 70 Z M84 70 L92 34 L100 70 Z" fill="#030807"/><circle cx="44" cy="40" r="2" fill="#e6ff9a"/><circle cx="78" cy="30" r="1.6" fill="#e6ff9a"/>`;
  if (id === 'night') extra = `<circle cx="96" cy="16" r="6" fill="#f6eedb"/><circle cx="99" cy="14" r="5.5" fill="${a}"/>` + [12, 30, 48, 70, 84, 22, 60].map((x, i) => `<circle cx="${x}" cy="${6 + ((i * 13) % 30)}" r="1" fill="#fff6e0"/>`).join('');
  return svg(
    '0 0 120 90',
    `<defs><linearGradient id="t${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="120" height="90" fill="url(#t${id})"/>${extra}<rect x="0" y="68" width="120" height="22" fill="${c}"/><ellipse cx="60" cy="74" rx="26" ry="6" fill="#ff8a3a" opacity=".35"/>${logs(60, 76, 0.42)}${flame(60, 73, 0.42)}`,
  );
}

/** 로고: 밤하늘 바탕 + 모닥불 + 별. 글자 없음 */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1233"/><stop offset=".62" stop-color="#241f4d"/><stop offset="1" stop-color="#3a2340"/></linearGradient>
<radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff8a3a" stop-opacity=".75"/><stop offset=".55" stop-color="#ff6a2b" stop-opacity=".18"/><stop offset="1" stop-color="#ff6a2b" stop-opacity="0"/></radialGradient>
<linearGradient id="f1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5a1f"/><stop offset="1" stop-color="#ff8a3a"/></linearGradient>
<linearGradient id="f2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff9a2e"/><stop offset="1" stop-color="#ffc04d"/></linearGradient>
<linearGradient id="f3" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#fff6d6"/></linearGradient>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
${[[170, 190, 7], [300, 120, 5], [820, 170, 8], [700, 90, 5], [890, 330, 5], [120, 380, 5], [560, 150, 4], [430, 230, 4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff6e0" opacity=".9"/>`).join('')}
<circle cx="512" cy="660" r="380" fill="url(#glow)"/>
<ellipse cx="512" cy="800" rx="300" ry="48" fill="#120c18" opacity=".7"/>
<path d="M512 250 C640 380 690 520 660 640 C640 720 580 770 512 770 C444 770 384 720 364 640 C340 540 390 450 440 400 C446 470 470 500 500 510 C470 420 470 330 512 250 Z" fill="url(#f1)"/>
<path d="M512 400 C590 480 615 570 596 650 C582 710 552 742 512 742 C472 742 442 710 430 660 C416 590 446 530 476 500 C480 550 494 570 512 576 C496 520 494 456 512 400 Z" fill="url(#f2)"/>
<path d="M512 540 C556 590 566 640 556 680 C548 712 532 728 512 728 C492 728 476 712 470 686 C462 650 476 620 490 604 C494 630 502 640 512 642 C506 610 504 576 512 540 Z" fill="url(#f3)"/>
<g transform="translate(512 790)">
<rect x="-250" y="-34" width="500" height="68" rx="34" fill="#8a5630" transform="rotate(-14)"/>
<rect x="-250" y="-34" width="500" height="68" rx="34" fill="#6b4022" transform="rotate(14)"/>
<g transform="rotate(-14)"><ellipse cx="236" cy="0" rx="20" ry="31" fill="#e0b27a"/><ellipse cx="236" cy="0" rx="9" ry="14" fill="none" stroke="#a8703f" stroke-width="5"/></g>
<g transform="rotate(14)"><ellipse cx="-236" cy="0" rx="20" ry="31" fill="#d4a26a"/><ellipse cx="-236" cy="0" rx="9" ry="14" fill="none" stroke="#a8703f" stroke-width="5"/></g>
</g>
<circle cx="640" cy="330" r="8" fill="#ffd27a"/><circle cx="380" cy="360" r="6" fill="#ffb35a"/><circle cx="600" cy="230" r="5" fill="#ffd27a" opacity=".8"/>
</svg>`;
}
