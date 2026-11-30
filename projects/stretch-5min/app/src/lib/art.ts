// 동작 그림: 단순한 사람 실루엣을 관절 각도로 직접 그린다(글자 없음).
// 한 동작은 2~3장의 프레임으로 되어 있고, CSS 애니메이션이 프레임을 번갈아 보여 줘서 움직임처럼 보인다.
// 각도 규칙: 0 = 아래, 90 = 오른쪽(옆모습이면 앞쪽), 180 = 위, -90 = 왼쪽.

export type Limb = [number, number, number?];
export type Frame = {
  t?: number; // 몸통 기울기
  bow?: number; // 등 둥글기(+면 등이 둥글게)
  h?: number; // 고개 기울기(몸통 기준)
  sh?: number; // 어깨 높이(-면 올라감)
  hip?: [number, number];
  la?: Limb; // 왼팔(옆모습에서는 먼 팔)
  ra?: Limb;
  ll?: Limb; // 왼다리(옆모습에서는 먼 다리)
  rl?: Limb;
  face?: 'f' | 'l' | 'r';
  eyes?: 'open' | 'closed';
  look?: 'u' | 'd' | 'l' | 'r';
  fist?: boolean;
};
export type Pose = { view: 'front' | 'side'; seat?: boolean; frames: Frame[] };

export const PALETTE = {
  body: '#7f9ff2',
  far: '#b4c6fa',
  chair: '#e6d6c4',
  floor: '#1f2a4414',
  eye: '#ffffff',
};

const R = Math.PI / 180;
const d = (a: number): [number, number] => [Math.sin(a * R), Math.cos(a * R)];
const add = (p: [number, number], a: number, len: number): [number, number] => {
  const [x, y] = d(a);
  return [p[0] + x * len, p[1] + y * len];
};
const f1 = (n: number) => Math.round(n * 10) / 10;
const pt = (p: [number, number]) => `${f1(p[0])} ${f1(p[1])}`;

function defaults(view: Pose['view'], seat: boolean): Required<Omit<Frame, 'look'>> {
  if (view === 'front') {
    return seat
      ? { t: 0, bow: 0, h: 0, sh: 0, hip: [100, 136], la: [-16, -6, -6], ra: [16, 6, 6], ll: [-74, -4, -90], rl: [74, 4, 90], face: 'f', eyes: 'open', fist: false }
      : { t: 0, bow: 0, h: 0, sh: 0, hip: [100, 114], la: [-14, -7, -7], ra: [14, 7, 7], ll: [-6, -3, -90], rl: [6, 3, 90], face: 'f', eyes: 'open', fist: false };
  }
  return seat
    ? { t: 0, bow: 0, h: 0, sh: 0, hip: [84, 146], la: [8, 70, 90], ra: [14, 74, 90], ll: [90, 0, 90], rl: [90, 0, 90], face: 'r', eyes: 'open', fist: false }
    : { t: 0, bow: 0, h: 0, sh: 0, hip: [96, 114], la: [-4, -2, -2], ra: [6, 4, 4], ll: [-3, 0, 90], rl: [3, 0, 90], face: 'r', eyes: 'open', fist: false };
}

function chair(view: Pose['view'], hip: [number, number]): string {
  const c = PALETTE.chair;
  const [x, y] = hip;
  if (view === 'side') {
    return `<g fill="${c}"><rect x="${x - 24}" y="${y + 9}" width="50" height="8" rx="4"/><rect x="${x - 26}" y="${y - 44}" width="8" height="60" rx="4"/><rect x="${x - 21}" y="${y + 14}" width="6" height="${182 - y - 14}" rx="3"/><rect x="${x + 18}" y="${y + 14}" width="6" height="${182 - y - 14}" rx="3"/></g>`;
  }
  return `<g fill="${c}"><rect x="${x - 26}" y="${y - 56}" width="52" height="60" rx="10"/><rect x="${x - 38}" y="${y + 8}" width="76" height="9" rx="4"/><rect x="${x - 34}" y="${y + 14}" width="6" height="${182 - y - 14}" rx="3"/><rect x="${x + 28}" y="${y + 14}" width="6" height="${182 - y - 14}" rx="3"/></g>`;
}

const line = (a: [number, number], b: [number, number], w: number, color: string) =>
  `<path d="M${pt(a)}L${pt(b)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;

/** 프레임 한 장을 그린다(SVG 조각). */
export function frameSvg(pose: Pose, fr: Frame): string {
  const base = defaults(pose.view, !!pose.seat);
  const f = { ...base, ...fr };
  const side = pose.view === 'side';
  const hip = f.hip;
  // t·h가 +면 오른쪽(옆모습이면 앞쪽)으로 기운다
  const up = 180 - f.t;
  const neck = add(hip, up, 46);
  // 등 곡선: 몸통 가운데를 등 쪽(옆모습 기준 뒤)으로 bow만큼 민다
  const mid = add(add(hip, up, 23), up + 90, f.bow * 2);
  const headDir = up - f.h;
  const head = add(neck, headDir, 18);
  const shoulderC = add(neck, -f.t, 6);
  shoulderC[1] += f.sh;
  const across = side ? 0 : 16;
  const lSh = add(shoulderC, -90 - f.t, across);
  const rSh = add(shoulderC, 90 - f.t, across);
  const lHip = add(hip, -90, side ? 0 : 8);
  const rHip = add(hip, 90, side ? 0 : 8);

  const arm = (s: [number, number], l: Limb, color: string) => {
    const el = add(s, l[0], 27);
    const hand = add(el, l[1], 25);
    const tip = add(hand, l[2] ?? l[1], 8);
    return line(s, el, 12, color) + line(el, hand, 11, color) + (f.fist ? `<circle cx="${f1(hand[0])}" cy="${f1(hand[1])}" r="6.5" fill="${color}"/>` : line(hand, tip, 10, color));
  };
  const leg = (s: [number, number], l: Limb, color: string) => {
    const knee = add(s, l[0], 34);
    const foot = add(knee, l[1], 32);
    const toe = add(foot, l[2] ?? 90, 10);
    return line(s, knee, 14, color) + line(knee, foot, 13, color) + line(foot, toe, 10, color);
  };

  const body = PALETTE.body;
  const far = side ? PALETTE.far : body;
  const torso = `<path d="M${pt(hip)}Q${pt(mid)} ${pt(neck)}" stroke="${body}" stroke-width="23" stroke-linecap="round" fill="none"/>`;
  const neckLine = line(neck, add(neck, headDir, 6), 10, body);
  const headC = `<circle cx="${f1(head[0])}" cy="${f1(head[1])}" r="15" fill="${body}"/>`;

  // 눈: 앞모습은 두 개, 옆모습은 하나. 감으면 짧은 선
  const lookD: Record<string, [number, number]> = { u: [0, -2.6], d: [0, 2.6], l: [-2.6, 0], r: [2.6, 0] };
  const [ox, oy] = fr.look ? lookD[fr.look] : [0, 0];
  const eyeAt = f.face === 'f' ? [-5.5, 5.5] : f.face === 'r' ? [7] : [-7];
  const eyes = eyeAt
    .map((ex) => {
      const cx = head[0] + ex + ox;
      const cy = head[1] + 1 + oy;
      return f.eyes === 'closed'
        ? `<path d="M${f1(cx - 3)} ${f1(cy)}q3 2.4 6 0" stroke="${PALETTE.eye}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`
        : `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="2.3" fill="${PALETTE.eye}"/>`;
    })
    .join('');

  if (side) {
    return leg(lHip, f.ll, far) + arm(lSh, f.la, far) + torso + neckLine + headC + eyes + leg(rHip, f.rl, body) + arm(rSh, f.ra, body);
  }
  return leg(lHip, f.ll, body) + leg(rHip, f.rl, body) + torso + neckLine + headC + eyes + arm(lSh, f.la, body) + arm(rSh, f.ra, body);
}

/**
 * 동작 그림 SVG 문자열.
 * animate=true면 프레임마다 class(fr n{프레임 수} i{순서})를 붙여 CSS가 번갈아 보여 준다.
 * animate=false면 frame번째 한 장만 그린다(공유 카드·로고용).
 */
export function poseSvg(pose: Pose, opts: { animate?: boolean; frame?: number; bg?: string } = {}): string {
  const { animate = true, frame = 0, bg } = opts;
  const base = defaults(pose.view, !!pose.seat);
  const parts: string[] = [];
  if (bg) parts.push(`<circle cx="100" cy="100" r="96" fill="${bg}"/>`);
  parts.push(`<ellipse cx="100" cy="184" rx="58" ry="6" fill="${PALETTE.floor}"/>`);
  if (pose.seat) parts.push(chair(pose.view, base.hip));
  if (animate && pose.frames.length > 1) {
    pose.frames.forEach((fr, i) => parts.push(`<g class="fr n${pose.frames.length} i${i}">${frameSvg(pose, fr)}</g>`));
  } else {
    parts.push(frameSvg(pose, pose.frames[Math.min(frame, pose.frames.length - 1)]));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">${parts.join('')}</svg>`;
}

export const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** 공유 카드 도장: 동그라미 안 작은 기지개 사람(글자 없음) */
export const STAMP_POSE: Pose = { view: 'front', frames: [{ la: [-150, -170, -170], ra: [150, 170, 170], eyes: 'closed' }] };
