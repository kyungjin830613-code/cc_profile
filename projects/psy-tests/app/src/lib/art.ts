// 결과 캐릭터 그림(SVG). 몸·귀·눈·입·무늬·소품 조각을 직접 그려 조합한다. 글자는 넣지 않는다.
// 결과마다 조합(ArtSpec)이 달라 64개 캐릭터가 모두 다르다(테스트로 확인).

export type BodyKind = 'round' | 'bean' | 'tall' | 'square' | 'drop' | 'cloud' | 'tri' | 'dumpling' | 'pudding' | 'toast' | 'tteok' | 'egg' | 'tangerine' | 'icecream' | 'sunflower';
export type EarKind = 'cat' | 'fox' | 'bear' | 'mouse' | 'small' | 'bunny' | 'dog' | 'sprout' | 'antenna';
export type EyeKind = 'dot' | 'big' | 'sparkle' | 'smile' | 'sleepy' | 'line' | 'wink';
export type MouthKind = 'smile' | 'w' | 'open' | 'grin' | 'o' | 'flat' | 'tongue' | 'beak' | 'none';
export type MarkKind = 'muzzle' | 'nose' | 'mask' | 'foxcheeks' | 'stripes' | 'whiskers' | 'snout' | 'slot';
export type AccKind =
  | 'tie' | 'flag' | 'bulb' | 'glasses' | 'sunglasses' | 'star' | 'cap' | 'map' | 'folder' | 'heart' | 'hearts' | 'magnifier' | 'gear'
  | 'phone' | 'megaphone' | 'ticket' | 'party' | 'camera' | 'cup' | 'book' | 'flower' | 'scarf' | 'headphones' | 'gift' | 'bouquet'
  | 'moon' | 'beret' | 'coin' | 'wallet' | 'cart' | 'bow' | 'basket' | 'captain' | 'headband' | 'wrench' | 'bolt' | 'clipboard'
  | 'tent' | 'sunhat' | 'pole' | 'parasol' | 'cake' | 'beanie' | 'nightcap' | 'seed' | 'sparkle';

export type ArtSpec = {
  body: BodyKind;
  color: string;
  bg: string;
  ears?: EarKind;
  earColor?: string;
  eyes: EyeKind;
  mouth: MouthKind;
  marks?: MarkKind[];
  acc?: AccKind[];
  cheeks?: boolean;
};

const O = '#2d2640';
const S = `stroke="${O}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const S3 = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

type Geo = { top: number; fy: number; svg: (c: string) => string };

const BODY: Record<BodyKind, Geo> = {
  round: { top: 62, fy: 112, svg: (c) => `<circle cx="100" cy="118" r="56" fill="${c}" ${S}/>` },
  bean: { top: 70, fy: 114, svg: (c) => `<ellipse cx="100" cy="120" rx="64" ry="50" fill="${c}" ${S}/>` },
  tall: { top: 60, fy: 106, svg: (c) => `<rect x="54" y="60" width="92" height="114" rx="44" fill="${c}" ${S}/>` },
  square: { top: 66, fy: 112, svg: (c) => `<rect x="44" y="66" width="112" height="104" rx="36" fill="${c}" ${S}/>` },
  drop: { top: 72, fy: 122, svg: (c) => `<path d="M100 46 C120 72 156 96 156 128 C156 158 132 174 100 174 C68 174 44 158 44 128 C44 96 80 72 100 46Z" fill="${c}" ${S}/>` },
  cloud: { top: 80, fy: 128, svg: (c) => `<path d="M60 170 C34 170 28 140 46 128 C36 104 60 84 80 94 C88 70 120 66 132 88 C154 82 172 104 162 124 C182 136 172 170 146 170Z" fill="${c}" ${S}/>` },
  tri: {
    top: 56,
    fy: 116,
    svg: (c) => {
      const d = 'M100 52 C110 52 116 58 122 68 L160 140 C168 156 158 168 142 168 L58 168 C42 168 32 156 40 140 L78 68 C84 58 90 52 100 52Z';
      return `<path d="${d}" fill="${c}"/><rect x="74" y="140" width="52" height="28" fill="#2f4035"/><path d="${d}" fill="none" ${S}/>`;
    },
  },
  dumpling: {
    top: 72,
    fy: 122,
    svg: (c) => `<path d="M34 146 C34 92 66 70 100 70 C134 70 166 92 166 146 C140 160 60 160 34 146Z" fill="${c}" ${S}/><path d="M76 80 q8 10 2 22 M100 72 q5 12 0 26 M124 80 q-8 10 -2 22" fill="none" ${S3}/>`,
  },
  pudding: {
    top: 66,
    fy: 130,
    svg: (c) =>
      `<ellipse cx="100" cy="168" rx="76" ry="10" fill="#ffffff" ${S3}/><path d="M62 76 L138 76 L158 162 C130 174 70 174 42 162Z" fill="${c}" ${S}/><path d="M62 76 C62 64 138 64 138 76 C138 92 128 86 120 98 C112 86 100 100 92 90 C82 100 72 86 62 94Z" fill="#a0522d" ${S3}/>`,
  },
  toast: {
    top: 54,
    fy: 116,
    svg: (c) => {
      const d = 'M50 104 C34 96 36 58 72 58 C84 50 116 50 128 58 C164 58 166 96 150 104 L150 166 C150 170 148 172 144 172 L56 172 C52 172 50 170 50 166Z';
      return `<path d="${d}" fill="#c98a45" ${S}/><path d="${d}" fill="${c}" transform="translate(100 116) scale(0.84) translate(-100 -116)"/>`;
    },
  },
  tteok: {
    top: 80,
    fy: 132,
    svg: (c) =>
      `<rect x="40" y="80" width="120" height="84" rx="40" fill="${c}" ${S}/><path d="M42 118 C40 92 60 82 80 82 L120 82 C140 82 160 92 158 118 C150 110 146 126 136 116 C126 128 116 110 104 122 C92 110 82 126 72 114 C62 124 52 110 42 118Z" fill="#e8442e"/><circle cx="84" cy="94" r="2.5" fill="#fff6d6"/><circle cx="118" cy="98" r="2.5" fill="#fff6d6"/><circle cx="102" cy="90" r="2.5" fill="#fff6d6"/>`,
  },
  egg: {
    top: 70,
    fy: 116,
    svg: (c) =>
      `<path d="M40 120 C30 84 70 60 100 66 C134 58 176 84 162 126 C172 162 126 178 96 170 C58 178 28 158 40 120Z" fill="#ffffff" ${S}/><circle cx="100" cy="118" r="38" fill="${c}" ${S}/>`,
  },
  tangerine: {
    top: 64,
    fy: 118,
    svg: (c) =>
      `<path d="M100 64 C96 52 104 46 108 44" fill="none" stroke="#5d4037" stroke-width="5" stroke-linecap="round"/><path d="M104 56 C116 40 140 44 146 52 C132 64 114 64 104 56Z" fill="#4caf50" ${S3}/><circle cx="100" cy="120" r="56" fill="${c}" ${S}/><circle cx="70" cy="90" r="2.4" fill="#ffffff" opacity="0.55"/><circle cx="132" cy="96" r="2.4" fill="#ffffff" opacity="0.55"/><circle cx="76" cy="152" r="2.4" fill="#ffffff" opacity="0.55"/><circle cx="130" cy="150" r="2.4" fill="#ffffff" opacity="0.55"/>`,
  },
  icecream: {
    top: 58,
    fy: 100,
    svg: (c) =>
      `<path d="M64 126 L100 186 L136 126Z" fill="#e0a96d" ${S}/><path d="M76 136 L114 168 M92 132 L122 152 M124 136 L88 168 M108 132 L80 152" stroke="#b97a3d" stroke-width="3"/><path d="M48 124 C40 80 70 56 100 56 C130 56 160 80 152 124 C140 134 128 122 116 132 C104 122 96 134 84 124 C72 134 60 122 48 124Z" fill="${c}" ${S}/>`,
  },
  sunflower: {
    top: 58,
    fy: 114,
    svg: (c) => {
      let petals = '';
      for (let i = 0; i < 12; i++) petals += `<ellipse cx="100" cy="62" rx="12" ry="22" fill="#ffd23f" ${S3} transform="rotate(${i * 30} 100 118)"/>`;
      return `${petals}<circle cx="100" cy="118" r="44" fill="${c}" ${S}/>`;
    },
  },
};

function ears(kind: EarKind, T: number, c: string, ec: string): string {
  const pair = (one: string) => one + `<g transform="translate(200 0) scale(-1 1)">${one}</g>`;
  switch (kind) {
    case 'cat':
      return pair(`<path d="M56 ${T + 20} L62 ${T - 22} L94 ${T + 4}Z" fill="${c}" ${S}/><path d="M64 ${T + 10} L66 ${T - 8} L82 ${T + 4}Z" fill="#ff9fb6"/>`);
    case 'fox':
      return pair(`<path d="M48 ${T + 26} L54 ${T - 32} L96 ${T + 4}Z" fill="${c}" ${S}/><path d="M58 ${T + 14} L60 ${T - 14} L80 ${T + 4}Z" fill="#ffffff"/>`);
    case 'bear':
      return pair(`<circle cx="62" cy="${T + 6}" r="18" fill="${c}" ${S}/><circle cx="62" cy="${T + 6}" r="9" fill="${ec}"/>`);
    case 'mouse':
      return pair(`<circle cx="58" cy="${T + 8}" r="20" fill="${c}" ${S}/><circle cx="58" cy="${T + 8}" r="11" fill="#ffb3c6"/>`);
    case 'small':
      return pair(`<circle cx="62" cy="${T + 12}" r="11" fill="${c}" ${S}/><circle cx="62" cy="${T + 12}" r="5" fill="${ec}"/>`);
    case 'bunny':
      return pair(`<g transform="rotate(-8 80 ${T})"><ellipse cx="80" cy="${T - 26}" rx="14" ry="38" fill="${c}" ${S}/><ellipse cx="80" cy="${T - 24}" rx="6" ry="26" fill="#ffb3c6"/></g>`);
    case 'sprout':
      return `<path d="M100 ${T + 2} L100 ${T - 18}" stroke="#3f8f4a" stroke-width="5" stroke-linecap="round"/><ellipse cx="88" cy="${T - 22}" rx="13" ry="7" fill="#6cc070" ${S3} transform="rotate(-20 88 ${T - 22})"/><ellipse cx="112" cy="${T - 24}" rx="13" ry="7" fill="#6cc070" ${S3} transform="rotate(20 112 ${T - 24})"/>`;
    case 'antenna':
      return `<path d="M100 ${T + 2} L100 ${T - 22}" stroke="${O}" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="${T - 26}" r="8" fill="#ff6b9a" ${S3}/>`;
    case 'dog':
      return '';
  }
}

function dogEars(T: number, ec: string): string {
  const one = `<ellipse cx="50" cy="${T + 40}" rx="17" ry="32" fill="${ec}" ${S} transform="rotate(18 50 ${T + 40})"/>`;
  return one + `<g transform="translate(200 0) scale(-1 1)">${one}</g>`;
}

function mark(kind: MarkKind, T: number, fy: number): string {
  switch (kind) {
    case 'muzzle':
      return `<ellipse cx="100" cy="${fy + 18}" rx="24" ry="16" fill="#fff7ec"/><ellipse cx="100" cy="${fy + 10}" rx="6.5" ry="4.5" fill="${O}"/>`;
    case 'nose':
      return `<ellipse cx="100" cy="${fy + 8}" rx="5" ry="3.5" fill="${O}"/>`;
    case 'mask':
      return `<ellipse cx="100" cy="${fy + 6}" rx="42" ry="34" fill="#ffffff"/>`;
    case 'foxcheeks':
      return `<path d="M54 ${fy + 2} C68 ${fy + 42} 132 ${fy + 42} 146 ${fy + 2} C128 ${fy + 14} 112 ${fy + 8} 100 ${fy + 18} C88 ${fy + 8} 72 ${fy + 14} 54 ${fy + 2}Z" fill="#ffffff"/>`;
    case 'stripes':
      return `<path d="M90 ${T + 8} L92 ${T + 22} M100 ${T + 6} L100 ${T + 22} M110 ${T + 8} L108 ${T + 22}" stroke="${O}" stroke-width="3.5" stroke-linecap="round" opacity="0.55"/>`;
    case 'whiskers':
      return `<path d="M62 ${fy + 14} L38 ${fy + 10} M62 ${fy + 20} L38 ${fy + 24} M138 ${fy + 14} L162 ${fy + 10} M138 ${fy + 20} L162 ${fy + 24}" stroke="${O}" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'snout':
      return `<ellipse cx="100" cy="${fy + 16}" rx="17" ry="12" fill="#ff8fab" ${S3}/><ellipse cx="94" cy="${fy + 16}" rx="3" ry="4" fill="${O}"/><ellipse cx="106" cy="${fy + 16}" rx="3" ry="4" fill="${O}"/>`;
    case 'slot':
      return `<rect x="86" y="${T + 8}" width="28" height="6" rx="3" fill="${O}"/>`;
  }
}

function eye(kind: EyeKind, x: number, y: number, right: boolean): string {
  switch (kind) {
    case 'dot':
      return `<circle cx="${x}" cy="${y}" r="6.5" fill="${O}"/>`;
    case 'big':
      return `<circle cx="${x}" cy="${y}" r="9.5" fill="${O}"/><circle cx="${x + 3}" cy="${y - 3.5}" r="3.2" fill="#ffffff"/>`;
    case 'sparkle':
      return `<circle cx="${x}" cy="${y}" r="10.5" fill="${O}"/><circle cx="${x + 3.5}" cy="${y - 4}" r="3.8" fill="#ffffff"/><circle cx="${x - 3.5}" cy="${y + 3.5}" r="1.9" fill="#ffffff"/>`;
    case 'smile':
      return `<path d="M${x - 8} ${y + 3} Q${x} ${y - 8} ${x + 8} ${y + 3}" fill="none" stroke="${O}" stroke-width="4.5" stroke-linecap="round"/>`;
    case 'sleepy':
      return `<path d="M${x - 8} ${y - 1} Q${x} ${y + 7} ${x + 8} ${y - 1}" fill="none" stroke="${O}" stroke-width="4.5" stroke-linecap="round"/>`;
    case 'line':
      return `<path d="M${x - 8} ${y} L${x + 8} ${y}" stroke="${O}" stroke-width="5" stroke-linecap="round"/>`;
    case 'wink':
      return right ? eye('smile', x, y, true) : eye('big', x, y, false);
  }
}

function mouth(kind: MouthKind, m: number): string {
  switch (kind) {
    case 'smile':
      return `<path d="M89 ${m} Q100 ${m + 10} 111 ${m}" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/>`;
    case 'w':
      return `<path d="M88 ${m} Q94 ${m + 8} 100 ${m} Q106 ${m + 8} 112 ${m}" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'open':
      return `<path d="M88 ${m - 2} Q100 ${m + 20} 112 ${m - 2}Z" fill="#b5374f" ${S3}/><ellipse cx="100" cy="${m + 8}" rx="5" ry="3.5" fill="#ff8fa3"/>`;
    case 'grin':
      return `<path d="M84 ${m - 2} Q100 ${m + 18} 116 ${m - 2}Z" fill="#ffffff" ${S3}/>`;
    case 'o':
      return `<ellipse cx="100" cy="${m + 3}" rx="5.5" ry="6.5" fill="#b5374f" ${S3}/>`;
    case 'flat':
      return `<path d="M93 ${m + 3} L107 ${m + 3}" stroke="${O}" stroke-width="4" stroke-linecap="round"/>`;
    case 'tongue':
      return `<ellipse cx="104" cy="${m + 9}" rx="6" ry="7" fill="#ff7d9a" ${S3}/><path d="M89 ${m} Q100 ${m + 10} 111 ${m}" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/>`;
    case 'beak':
      return `<path d="M90 ${m - 6} L110 ${m - 6} L100 ${m + 6}Z" fill="#ffb020" ${S3}/>`;
    case 'none':
      return '';
  }
}

function starPath(cx: number, cy: number, r: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)} `;
  }
  return d + 'Z';
}

function heartPath(cx: number, cy: number, s: number): string {
  return `M${cx} ${cy + s * 0.9} C${cx - s * 1.4} ${cy} ${cx - s * 0.9} ${cy - s} ${cx} ${cy - s * 0.35} C${cx + s * 0.9} ${cy - s} ${cx + s * 1.4} ${cy} ${cx} ${cy + s * 0.9}Z`;
}

function acc(kind: AccKind, T: number, fy: number): string {
  const ex = 22;
  const ey = fy - 4;
  switch (kind) {
    case 'tie':
      return `<path d="M93 142 L107 142 L104 150 L110 172 L100 180 L90 172 L96 150Z" fill="#e63946" ${S3}/>`;
    case 'flag':
      return `<path d="M160 98 L160 166" stroke="${O}" stroke-width="4" stroke-linecap="round"/><path d="M160 98 L188 108 L160 120Z" fill="#ff6b6b" ${S3}/>`;
    case 'bulb':
      return `<path d="M76 ${T - 30} L68 ${T - 36} M124 ${T - 30} L132 ${T - 36} M100 ${T - 48} L100 ${T - 56}" stroke="#ffb703" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="${T - 28}" r="15" fill="#ffe066" ${S3}/><rect x="93" y="${T - 15}" width="14" height="8" rx="2" fill="#9aa5b1" ${S3}/>`;
    case 'glasses':
      return `<circle cx="${100 - ex}" cy="${ey}" r="14" fill="#ffffff" fill-opacity="0.25" ${S3}/><circle cx="${100 + ex}" cy="${ey}" r="14" fill="#ffffff" fill-opacity="0.25" ${S3}/><path d="M${100 - ex + 14} ${ey} L${100 + ex - 14} ${ey}" ${S3}/>`;
    case 'sunglasses':
      return `<rect x="${100 - ex - 15}" y="${ey - 9}" width="30" height="18" rx="8" fill="${O}"/><rect x="${100 + ex - 15}" y="${ey - 9}" width="30" height="18" rx="8" fill="${O}"/><path d="M${100 - ex + 15} ${ey - 3} L${100 + ex - 15} ${ey - 3}" stroke="${O}" stroke-width="4"/><path d="M${100 - ex - 8} ${ey - 4} l6 -3" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'star':
      return `<path d="${starPath(158, T + 4, 13)}" fill="#ffd23f" ${S3}/>`;
    case 'cap':
      return `<path d="M60 ${T + 12} C60 ${T - 22} 140 ${T - 22} 140 ${T + 12}Z" fill="#ff6b6b" ${S3}/><path d="M118 ${T + 8} L170 ${T + 12} C170 ${T + 20} 150 ${T + 22} 118 ${T + 18}Z" fill="#e63946" ${S3}/><circle cx="100" cy="${T - 12}" r="4" fill="${O}"/>`;
    case 'map':
      return `<path d="M136 140 L150 134 L164 140 L178 134 L178 166 L164 172 L150 166 L136 172Z" fill="#fff4c2" ${S3}/><path d="M150 134 L150 166 M164 140 L164 172" stroke="${O}" stroke-width="2"/><circle cx="157" cy="152" r="4" fill="#e63946"/>`;
    case 'folder':
      return `<path d="M20 140 L36 140 L40 134 L58 134 L58 170 L20 170Z" fill="#ffd166" ${S3}/><rect x="20" y="144" width="38" height="26" fill="#ffc43d" ${S3}/>`;
    case 'heart':
      return `<path d="${heartPath(160, T + 2, 12)}" fill="#ff5c8a" ${S3}/>`;
    case 'hearts':
      return `<path d="${heartPath(160, T, 13)}" fill="#ff5c8a" ${S3}/><path d="${heartPath(40, T + 18, 9)}" fill="#ff8fb1" ${S3}/><path d="${heartPath(170, T + 40, 7)}" fill="#ffb3c6" ${S3}/>`;
    case 'magnifier':
      return `<path d="M164 160 L180 178" stroke="#8d6e63" stroke-width="8" stroke-linecap="round"/><circle cx="154" cy="148" r="15" fill="#dff4ff" ${S}/>`;
    case 'gear': {
      let teeth = '';
      for (let i = 0; i < 8; i++) teeth += `<rect x="154" y="${T - 14}" width="8" height="10" rx="2" fill="#9aa5b1" ${S3} transform="rotate(${i * 45} 158 ${T + 4})"/>`;
      return `${teeth}<circle cx="158" cy="${T + 4}" r="12" fill="#9aa5b1" ${S3}/><circle cx="158" cy="${T + 4}" r="4.5" fill="${O}"/>`;
    }
    case 'phone':
      return `<rect x="144" y="130" width="28" height="44" rx="7" fill="${O}"/><rect x="148" y="136" width="20" height="30" rx="3" fill="#9ee7ff"/><circle cx="154" cy="146" r="3" fill="#ffffff"/><circle cx="162" cy="154" r="3" fill="#ffffff"/>`;
    case 'megaphone':
      return `<path d="M138 132 L176 114 L176 160 L138 144Z" fill="#ffd166" ${S3}/><rect x="128" y="130" width="12" height="16" rx="3" fill="#ff6b6b" ${S3}/><path d="M184 124 L192 118 M186 138 L196 138 M184 152 L192 158" stroke="#ffb703" stroke-width="3.5" stroke-linecap="round"/>`;
    case 'ticket':
      return `<path d="M136 140 L180 140 L180 148 A6 6 0 0 0 180 160 L180 168 L136 168 L136 160 A6 6 0 0 0 136 148Z" fill="#ffcf5c" ${S3}/><path d="M160 142 L160 166" stroke="${O}" stroke-width="2.5" stroke-dasharray="3 3"/>`;
    case 'party':
      return `<path d="M82 ${T + 8} L100 ${T - 36} L118 ${T + 8}Z" fill="#8ecae6" ${S3}/><path d="M90 ${T - 10} L108 ${T - 4} M86 ${T + 2} L114 ${T + 6}" stroke="#ff5c8a" stroke-width="4"/><circle cx="100" cy="${T - 38}" r="6" fill="#ffd23f" ${S3}/>`;
    case 'camera':
      return `<rect x="136" y="138" width="44" height="32" rx="7" fill="#4a4e69" ${S3}/><rect x="146" y="132" width="14" height="8" rx="2" fill="#4a4e69" ${S3}/><circle cx="158" cy="154" r="10" fill="#cdd6f4" ${S3}/><circle cx="161" cy="151" r="3" fill="#ffffff"/>`;
    case 'cup':
      return `<path d="M152 120 q-4 -6 0 -12 M162 120 q-4 -6 0 -12" stroke="#9aa5b1" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M170 136 C182 136 182 154 170 154" fill="none" ${S3}/><rect x="140" y="128" width="32" height="34" rx="6" fill="#ffffff" ${S3}/><rect x="140" y="140" width="32" height="8" fill="#ff8fab"/>`;
    case 'book':
      return `<rect x="18" y="136" width="44" height="34" rx="4" fill="#7aa2ff" ${S3}/><rect x="24" y="142" width="32" height="6" rx="2" fill="#ffffff"/><path d="M40 136 L40 170" stroke="${O}" stroke-width="2"/>`;
    case 'flower': {
      let p = '';
      for (let i = 0; i < 5; i++) p += `<circle cx="${(150 + Math.cos((i * 2 * Math.PI) / 5) * 9).toFixed(1)}" cy="${(T + 4 + Math.sin((i * 2 * Math.PI) / 5) * 9).toFixed(1)}" r="7.5" fill="#ffb3c6" ${S3}/>`;
      return `${p}<circle cx="150" cy="${T + 4}" r="6" fill="#ffd23f" ${S3}/>`;
    }
    case 'scarf':
      return `<path d="M52 ${fy + 34} C80 ${fy + 46} 120 ${fy + 46} 148 ${fy + 34} L150 ${fy + 48} C120 ${fy + 60} 80 ${fy + 60} 50 ${fy + 48}Z" fill="#e63946" ${S3}/><rect x="118" y="${fy + 50}" width="16" height="24" rx="4" fill="#e63946" ${S3}/>`;
    case 'headphones':
      return `<path d="M46 ${fy} C46 ${T - 30} 154 ${T - 30} 154 ${fy}" fill="none" stroke="${O}" stroke-width="7" stroke-linecap="round"/><rect x="34" y="${fy - 16}" width="20" height="34" rx="8" fill="#ff6b6b" ${S3}/><rect x="146" y="${fy - 16}" width="20" height="34" rx="8" fill="#ff6b6b" ${S3}/>`;
    case 'gift':
      return `<rect x="136" y="140" width="40" height="32" rx="4" fill="#ff8fab" ${S3}/><rect x="152" y="140" width="8" height="32" fill="#ffd23f"/><path d="M156 140 C144 124 136 136 156 140 C176 136 168 124 156 140Z" fill="#ffd23f" ${S3}/>`;
    case 'bouquet':
      return `<path d="M146 146 L164 178 L182 146Z" fill="#c8e6c9" ${S3}/><circle cx="154" cy="138" r="8" fill="#ff5c8a" ${S3}/><circle cx="170" cy="136" r="8" fill="#ffb3c6" ${S3}/><circle cx="162" cy="126" r="8" fill="#ff8fab" ${S3}/>`;
    case 'moon':
      return `<path d="M164 ${T - 14} A18 18 0 1 0 172 ${T + 18} A14 14 0 1 1 164 ${T - 14}Z" fill="#ffe066" ${S3}/>`;
    case 'beret':
      return `<ellipse cx="94" cy="${T + 4}" rx="46" ry="15" fill="#e63946" ${S3}/><path d="M94 ${T - 11} L96 ${T - 20}" stroke="${O}" stroke-width="4" stroke-linecap="round"/>`;
    case 'coin':
      return `<circle cx="158" cy="150" r="17" fill="#ffd23f" ${S3}/><circle cx="158" cy="150" r="10" fill="none" stroke="#e0a800" stroke-width="3"/>`;
    case 'wallet':
      return `<rect x="136" y="140" width="42" height="30" rx="6" fill="#8d6e63" ${S3}/><path d="M160 148 L178 148 L178 162 L160 162Z" fill="#a1887f" ${S3}/><circle cx="166" cy="155" r="2.5" fill="#ffd23f"/>`;
    case 'cart':
      return `<path d="M144 130 C144 116 172 116 172 130" fill="none" ${S3}/><path d="M134 130 L182 130 L176 166 L140 166Z" fill="#ffd166" ${S3}/><path d="M146 138 L148 158 M158 138 L158 158 M170 138 L168 158" stroke="${O}" stroke-width="2.5"/>`;
    case 'bow':
      return `<path d="M146 ${T + 4} L130 ${T - 8} L130 ${T + 16}Z M146 ${T + 4} L162 ${T - 8} L162 ${T + 16}Z" fill="#ff5c8a" ${S3}/><circle cx="146" cy="${T + 4}" r="5.5" fill="#ff8fb1" ${S3}/>`;
    case 'basket':
      return `<circle cx="150" cy="134" r="8" fill="#ff6b6b" ${S3}/><circle cx="166" cy="132" r="8" fill="#ffd23f" ${S3}/><path d="M134 138 L182 138 L176 170 L140 170Z" fill="#d7a86e" ${S3}/><path d="M138 150 L180 150 M140 160 L178 160" stroke="#a0703a" stroke-width="2.5"/>`;
    case 'captain':
      return `<path d="M56 ${T + 10} C56 ${T - 26} 144 ${T - 26} 144 ${T + 10}Z" fill="#ffffff" ${S3}/><rect x="54" y="${T + 2}" width="92" height="12" rx="5" fill="#2d3a8c" ${S3}/><circle cx="100" cy="${T - 8}" r="6" fill="#ffd23f" ${S3}/>`;
    case 'headband':
      return `<rect x="50" y="${T + 10}" width="100" height="13" rx="6" fill="#ff4d4d" ${S3}/><path d="M150 ${T + 16} L170 ${T + 6} M150 ${T + 18} L172 ${T + 22}" stroke="#ff4d4d" stroke-width="6" stroke-linecap="round"/>`;
    case 'wrench':
      return `<path d="M144 174 L170 140" stroke="#9aa5b1" stroke-width="9" stroke-linecap="round"/><path d="M164 128 a12 12 0 1 0 16 16 l-6 -2 l-4 -8 l-2 -6Z" fill="#9aa5b1" ${S3}/>`;
    case 'bolt':
      return `<path d="M162 ${T - 16} L146 ${T + 8} L158 ${T + 8} L150 ${T + 28} L172 ${T} L160 ${T}Z" fill="#ffd23f" ${S3}/>`;
    case 'clipboard':
      return `<rect x="16" y="128" width="40" height="48" rx="5" fill="#c8a27a" ${S3}/><rect x="22" y="138" width="28" height="32" fill="#ffffff"/><rect x="28" y="124" width="16" height="8" rx="2" fill="#9aa5b1" ${S3}/><path d="M26 146 L46 146 M26 154 L46 154 M26 162 L40 162" stroke="#9aa5b1" stroke-width="2.5"/>`;
    case 'tent':
      return `<path d="M6 176 L34 124 L62 176Z" fill="#4caf50" ${S3}/><path d="M26 176 L34 152 L42 176Z" fill="#2e7d32"/>`;
    case 'sunhat':
      return `<ellipse cx="100" cy="${T + 8}" rx="62" ry="13" fill="#f4d58d" ${S3}/><path d="M70 ${T + 6} C70 ${T - 22} 130 ${T - 22} 130 ${T + 6}Z" fill="#f4d58d" ${S3}/><rect x="70" y="${T - 2}" width="60" height="7" fill="#4caf50"/>`;
    case 'pole':
      return `<path d="M164 104 L176 184" stroke="#6d4c41" stroke-width="6" stroke-linecap="round"/><rect x="157" y="98" width="12" height="18" rx="4" fill="#ff6b6b" ${S3}/>`;
    case 'parasol':
      return `<path d="M36 100 L36 176" stroke="${O}" stroke-width="4" stroke-linecap="round"/><path d="M4 104 C6 72 66 72 68 104Z" fill="#ff6b6b" ${S3}/><path d="M26 76 C22 86 22 96 24 104 M46 76 C50 86 50 96 48 104" stroke="#ffffff" stroke-width="5"/>`;
    case 'cake':
      return `<path d="M136 170 L136 146 L180 130 L180 170Z" fill="#fff1c1" ${S3}/><path d="M136 146 L180 130 L180 140 L136 156Z" fill="#ff8fab"/><circle cx="168" cy="126" r="7" fill="#e63946" ${S3}/>`;
    case 'beanie':
      return `<path d="M56 ${T + 14} C56 ${T - 28} 144 ${T - 28} 144 ${T + 14}Z" fill="#7e57c2" ${S3}/><rect x="54" y="${T + 4}" width="92" height="14" rx="6" fill="#9575cd" ${S3}/><circle cx="100" cy="${T - 24}" r="9" fill="#ffffff" ${S3}/>`;
    case 'nightcap':
      return `<path d="M58 ${T + 12} C62 ${T - 30} 130 ${T - 40} 168 ${T + 2} C150 ${T - 6} 140 ${T - 4} 142 ${T + 12}Z" fill="#5c6bc0" ${S3}/><circle cx="170" cy="${T + 6}" r="8" fill="#ffffff" ${S3}/><rect x="56" y="${T + 6}" width="88" height="12" rx="6" fill="#ffffff" ${S3}/>`;
    case 'seed':
      return `<ellipse cx="100" cy="${fy + 44}" rx="11" ry="16" fill="#5d4037" ${S3}/><path d="M96 ${fy + 34} L96 ${fy + 54} M104 ${fy + 34} L104 ${fy + 54}" stroke="#ffffff" stroke-width="2.5" opacity="0.8"/>`;
    case 'sparkle':
      return `<path d="${starPath(36, 44, 10)}" fill="#ffffff" opacity="0.9"/><path d="${starPath(168, 36, 7)}" fill="#ffffff" opacity="0.9"/>`;
  }
}

/** 결과 캐릭터 그림 한 장(SVG 문자열, 200x200) */
export function charSvg(a: ArtSpec): string {
  const g = BODY[a.body];
  const T = g.top;
  const fy = g.fy;
  const ec = a.earColor ?? a.color;
  const marks = a.marks ?? [];
  const accs = a.acc ?? [];
  const back: AccKind[] = ['parasol', 'tent', 'pole'];
  const behind = accs.filter((k) => back.includes(k));
  const front = accs.filter((k) => !behind.includes(k));
  const parts = [
    `<rect width="200" height="200" rx="48" fill="${a.bg}"/>`,
    `<circle cx="32" cy="38" r="14" fill="#ffffff" opacity="0.4"/><circle cx="174" cy="168" r="10" fill="#ffffff" opacity="0.4"/><circle cx="178" cy="70" r="5" fill="#ffffff" opacity="0.5"/>`,
    `<ellipse cx="100" cy="182" rx="58" ry="8" fill="#000000" opacity="0.08"/>`,
    ...behind.map((k) => acc(k, T, fy)),
    a.ears ? ears(a.ears, T, a.color, ec === a.color ? '#ffffff' : ec) : '',
    g.svg(a.color),
    a.ears === 'dog' ? dogEars(T, ec) : '',
    ...marks.map((m) => mark(m, T, fy)),
    a.cheeks ? `<ellipse cx="62" cy="${fy + 12}" rx="9" ry="6" fill="#ff7a9c" opacity="0.5"/><ellipse cx="138" cy="${fy + 12}" rx="9" ry="6" fill="#ff7a9c" opacity="0.5"/>` : '',
    eye(a.eyes, 78, fy - 4, false),
    eye(a.eyes, 122, fy - 4, true),
    mouth(a.mouth, fy + 14),
    ...front.map((k) => acc(k, T, fy)),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${parts.join('')}</svg>`;
}

/** 아직 못 만난 결과 자리(도감) — 회색 실루엣 */
export function blankSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="48" fill="#e9e6f2"/><circle cx="100" cy="112" r="52" fill="#d3cde4"/><circle cx="80" cy="106" r="7" fill="#bdb5d4"/><circle cx="120" cy="106" r="7" fill="#bdb5d4"/></svg>`;
}

/** 잠긴 테스트 그림 — 자물쇠를 안은 캐릭터 */
export function lockSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="48" fill="#ece8fb"/><circle cx="100" cy="112" r="54" fill="#cfc6f2" ${S}/><circle cx="80" cy="104" r="6.5" fill="${O}"/><circle cx="120" cy="104" r="6.5" fill="${O}"/><path d="M90 122 Q100 130 110 122" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/><path d="M86 146 L86 136 C86 124 114 124 114 136 L114 146" fill="none" stroke="${O}" stroke-width="5"/><rect x="78" y="144" width="44" height="34" rx="8" fill="#ffd23f" ${S3}/><circle cx="100" cy="158" r="4" fill="${O}"/><path d="M100 160 L100 168" stroke="${O}" stroke-width="4" stroke-linecap="round"/></svg>`;
}

/** 앱 로고(글자 없음): 보라 바탕 위 반짝이는 눈의 캐릭터 + 작은 친구 둘 */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#ff7eb6"/></linearGradient></defs><rect width="200" height="200" fill="url(#lg)"/><circle cx="40" cy="44" r="10" fill="#ffffff" opacity="0.35"/><path d="${starPath(160, 42, 14)}" fill="#ffe066"/><path d="${starPath(32, 150, 9)}" fill="#ffffff" opacity="0.85"/><circle cx="154" cy="146" r="22" fill="#ffd23f" ${S}/><circle cx="147" cy="143" r="3.5" fill="${O}"/><circle cx="161" cy="143" r="3.5" fill="${O}"/><path d="M148 152 Q154 157 160 152" fill="none" stroke="${O}" stroke-width="3" stroke-linecap="round"/><path d="M66 70 L70 40 L92 62Z M134 70 L130 40 L108 62Z" fill="#ffffff" ${S}/><circle cx="100" cy="108" r="54" fill="#ffffff" ${S}/><circle cx="80" cy="102" r="11" fill="${O}"/><circle cx="84" cy="97" r="4" fill="#ffffff"/><circle cx="120" cy="102" r="11" fill="${O}"/><circle cx="124" cy="97" r="4" fill="#ffffff"/><ellipse cx="64" cy="120" rx="9" ry="6" fill="#ff7a9c" opacity="0.6"/><ellipse cx="136" cy="120" rx="9" ry="6" fill="#ff7a9c" opacity="0.6"/><path d="M88 122 Q94 130 100 122 Q106 130 112 122" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/></svg>`;
}

export function svgUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
