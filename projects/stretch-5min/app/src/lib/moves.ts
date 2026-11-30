// 동작 라이브러리. 이름·설명·주의 문구와 그림(관절 각도 프레임)은 모두 직접 만들었다.
// 검수 주의: 몸이 달라진다는 식의 주장은 쓰지 않는다(금지어 목록은 banned.ts, 테스트로 검사).
import type { Pose } from './art';

export type PartId = 'neck' | 'shoulder' | 'wrist' | 'back' | 'leg' | 'eye';
export const PARTS: { id: PartId; label: string; color: string }[] = [
  { id: 'neck', label: '목', color: '#dcefff' },
  { id: 'shoulder', label: '어깨', color: '#e2f5e6' },
  { id: 'wrist', label: '손목', color: '#fff0d6' },
  { id: 'back', label: '허리', color: '#efe6ff' },
  { id: 'leg', label: '다리', color: '#ffe4ea' },
  { id: 'eye', label: '눈 휴식', color: '#fff7cf' },
];
export const partById = (id: PartId) => PARTS.find((p) => p.id === id)!;

export type Move = {
  id: string;
  name: string;
  part: PartId;
  desc: string[]; // 쉬운 설명 2~3줄
  sec: number; // 이 동작에 쓰는 시간(초)
  reps?: string; // 반복 안내(있으면)
  caution: string; // 주의 한 줄
  pose: Pose;
};

export const MOVES: Move[] = [
  // ── 목 ──
  {
    id: 'neck-side', name: '목 옆선 늘이기', part: 'neck', sec: 30, reps: '좌우 15초씩',
    desc: ['의자에 바르게 앉아 어깨는 그대로 둬요.', '고개를 천천히 옆으로 기울이고 손을 머리에 살짝 얹어요.', '반대쪽도 똑같이 해요.'],
    caution: '손으로 세게 당기지 말고 무게만 얹어요.',
    pose: { view: 'front', seat: true, frames: [{ h: 26, ra: [160, -111, -100] }, { h: -26, la: [-160, 111, 100] }] },
  },
  {
    id: 'chin-tuck', name: '턱 살짝 당기기', part: 'neck', sec: 30, reps: '5초 버티기 5번',
    desc: ['정면을 보고 턱을 뒤로 살짝 밀어 넣어요.', '뒷목이 길어지는 느낌으로 5초 버텨요.'],
    caution: '고개를 숙이는 게 아니라 뒤로 미는 거예요.',
    pose: { view: 'side', seat: true, frames: [{ h: 18 }, { h: -14, t: -3 }] },
  },
  {
    id: 'neck-turn', name: '고개 좌우 돌리기', part: 'neck', sec: 30, reps: '좌우 5번씩',
    desc: ['어깨는 정면에 두고 고개만 천천히 돌려요.', '끝에서 숨을 한 번 내쉬고 돌아와요.'],
    caution: '빠르게 휙 돌리지 말고 천천히 해요.',
    pose: { view: 'front', seat: true, frames: [{ face: 'l', look: 'l' }, { face: 'f' }, { face: 'r', look: 'r' }] },
  },
  {
    id: 'neck-nod', name: '천천히 끄덕이기', part: 'neck', sec: 30, reps: '8번',
    desc: ['턱을 가슴 쪽으로 천천히 내렸다가', '정면까지만 다시 올려요.'],
    caution: '고개를 뒤로 많이 젖히지 않아요.',
    pose: { view: 'side', seat: true, frames: [{ h: 50, look: 'd' }, { h: -4 }] },
  },
  {
    id: 'neck-diag', name: '대각선 아래 보기', part: 'neck', sec: 30, reps: '좌우 15초씩',
    desc: ['고개를 돌려 겨드랑이 쪽을 내려다봐요.', '손을 뒤통수에 얹어 무게만 실어요.', '반대쪽도 해요.'],
    caution: '목 뒤가 당기는 정도에서 멈춰요.',
    pose: { view: 'front', seat: true, frames: [{ h: 24, t: 2, face: 'r', look: 'd', ra: [160, -111, -100] }, { h: -24, t: -2, face: 'l', look: 'd', la: [-160, 111, 100] }] },
  },
  {
    id: 'neck-half', name: '목으로 반원 그리기', part: 'neck', sec: 30, reps: '왕복 4번',
    desc: ['고개를 한쪽으로 기울인 뒤', '턱이 가슴 앞을 지나 반대쪽으로 가게 반원을 그려요.'],
    caution: '뒤쪽으로는 돌리지 않아요.',
    pose: { view: 'front', seat: true, frames: [{ h: 26 }, { h: 0, look: 'd', eyes: 'closed' }, { h: -26 }] },
  },

  // ── 어깨 ──
  {
    id: 'shoulder-roll', name: '어깨 뒤로 굴리기', part: 'shoulder', sec: 30, reps: '10번',
    desc: ['어깨를 귀 쪽으로 올리고', '뒤로 크게 원을 그리며 내려요.'],
    caution: '목에 힘을 빼고 어깨만 움직여요.',
    pose: { view: 'front', seat: true, frames: [{ sh: -9, la: [-10, -4], ra: [10, 4] }, { sh: -3 }, { sh: 3, la: [-18, -8], ra: [18, 8] }] },
  },
  {
    id: 'shrug-drop', name: '어깨 으쓱 툭', part: 'shoulder', sec: 25, reps: '8번',
    desc: ['숨을 들이쉬며 어깨를 으쓱 올리고', '내쉬며 힘을 툭 빼서 떨어뜨려요.'],
    caution: '떨어뜨릴 때 고개는 그대로 둬요.',
    pose: { view: 'front', frames: [{ sh: -10, fist: true }, { sh: 3, la: [-14, -6], ra: [14, 6] }] },
  },
  {
    id: 'cross-arm', name: '팔 가로질러 당기기', part: 'shoulder', sec: 30, reps: '좌우 15초씩',
    desc: ['한 팔을 가슴 앞으로 쭉 뻗어 가로질러요.', '반대 손으로 팔꿈치를 몸 쪽으로 당겨요.'],
    caution: '어깨가 따라 올라가지 않게 해요.',
    pose: { view: 'front', seat: true, frames: [{ ra: [-88, -90, -90], la: [-20, 150, 150] }, { la: [88, 90, 90], ra: [20, -150, -150] }] },
  },
  {
    id: 'reach-up', name: '두 팔 위로 쭉', part: 'shoulder', sec: 25, reps: '3번',
    desc: ['깍지를 끼고 손바닥이 천장을 보게 올려요.', '위로 길어지는 느낌으로 쭉 늘인 뒤 내려요.'],
    caution: '허리를 뒤로 꺾지 말고 위로만 늘여요.',
    pose: { view: 'front', frames: [{ la: [-120, 170, 170], ra: [120, -170, -170] }, { la: [-174, 176, 176], ra: [174, -176, -176], eyes: 'closed' }] },
  },
  {
    id: 'chest-open', name: '뒤로 깍지 가슴 펴기', part: 'shoulder', sec: 30, reps: '10초 버티기 3번',
    desc: ['손을 등 뒤에서 깍지 끼고', '가슴을 앞으로 내밀며 팔을 뒤로 살짝 들어요.'],
    caution: '팔은 아플 만큼 높이 들지 않아요.',
    pose: { view: 'side', frames: [{ la: [-4, -2], ra: [0, -4] }, { t: -4, h: -6, la: [-32, -36], ra: [-28, -34] }] },
  },
  {
    id: 'wing-fold', name: '날개 접기', part: 'shoulder', sec: 30, reps: '10번',
    desc: ['팔꿈치를 굽혀 손을 어깨 높이로 올리고', '팔꿈치를 옆구리 쪽으로 당기며 등을 모아요.'],
    caution: '목을 앞으로 빼지 않아요.',
    pose: { view: 'front', seat: true, frames: [{ la: [-110, -170, -170], ra: [110, 170, 170] }, { la: [-45, -172, -172], ra: [45, 172, 172] }] },
  },
  {
    id: 'triceps', name: '팔 뒤로 접어 당기기', part: 'shoulder', sec: 30, reps: '좌우 15초씩',
    desc: ['한 팔을 위로 들어 팔꿈치를 접고 손을 등 뒤로 내려요.', '반대 손으로 팔꿈치를 살짝 눌러요.'],
    caution: '고개를 숙이지 말고 정면을 봐요.',
    pose: { view: 'front', seat: true, frames: [{ ra: [168, -20, -20], la: [-160, 110, 110] }, { la: [-168, 20, 20], ra: [160, -110, -110] }] },
  },
  {
    id: 'big-breath', name: '팔 벌려 크게 숨쉬기', part: 'shoulder', sec: 30, reps: '5번',
    desc: ['숨을 들이쉬며 팔을 옆으로 크게 벌려 올리고', '내쉬며 천천히 내려요.'],
    caution: '숨을 참지 말고 편하게 쉬어요.',
    pose: { view: 'front', frames: [{ la: [-20, -10] , ra: [20, 10] }, { la: [-95, -100], ra: [95, 100] }, { la: [-150, -160], ra: [150, 160], eyes: 'closed' }] },
  },

  // ── 손목 ──
  {
    id: 'wrist-down', name: '손등 쪽 늘이기', part: 'wrist', sec: 30, reps: '좌우 15초씩',
    desc: ['팔을 앞으로 뻗고 손끝이 바닥을 보게 꺾어요.', '반대 손으로 손등을 몸 쪽으로 살짝 당겨요.'],
    caution: '팔꿈치는 편하게 펴고 세게 당기지 않아요.',
    pose: { view: 'side', seat: true, frames: [{ ra: [80, 88, 88], la: [40, 85, 60] }, { ra: [80, 88, 10], la: [40, 85, 40] }] },
  },
  {
    id: 'wrist-up', name: '손바닥 쪽 늘이기', part: 'wrist', sec: 30, reps: '좌우 15초씩',
    desc: ['팔을 앞으로 뻗고 손끝이 천장을 보게 젖혀요.', '반대 손으로 손가락을 몸 쪽으로 살짝 당겨요.'],
    caution: '손가락이 저리면 바로 풀어요.',
    pose: { view: 'side', seat: true, frames: [{ ra: [80, 88, 88], la: [40, 85, 120] }, { ra: [80, 88, 170], la: [40, 95, 150] }] },
  },
  {
    id: 'wrist-circle', name: '손목 빙글 돌리기', part: 'wrist', sec: 25, reps: '양쪽 10번씩',
    desc: ['팔꿈치를 굽혀 손을 가슴 앞에 두고', '손목으로 천천히 원을 그려요. 반대로도 돌려요.'],
    caution: '소리가 나도록 세게 돌리지 않아요.',
    pose: { view: 'front', seat: true, frames: [{ la: [-25, -150, -100], ra: [25, 150, 100], fist: true }, { la: [-25, -150, -170], ra: [25, 150, 170], fist: true }, { la: [-25, -150, 160], ra: [25, 150, -160], fist: true }] },
  },
  {
    id: 'fist-open', name: '주먹 쥐었다 쫙 펴기', part: 'wrist', sec: 25, reps: '10번',
    desc: ['두 손을 앞으로 내밀어 주먹을 꼭 쥐었다가', '손가락을 쫙 펴요.'],
    caution: '손톱이 손바닥을 누르지 않게 가볍게 쥐어요.',
    pose: { view: 'front', seat: true, frames: [{ la: [-25, -150, -150], ra: [25, 150, 150], fist: true }, { la: [-25, -150, -150], ra: [25, 150, 150] }] },
  },
  {
    id: 'prayer', name: '합장하고 손목 내리기', part: 'wrist', sec: 30, reps: '10초 버티기 3번',
    desc: ['가슴 앞에서 두 손바닥을 마주 대고', '손바닥은 붙인 채 손을 배꼽 쪽으로 천천히 내려요.'],
    caution: '팔꿈치가 들리면 그만 내려요.',
    pose: { view: 'front', seat: true, frames: [{ la: [-25, 126, 160], ra: [25, -126, -160] }, { la: [-48, 70, 170], ra: [48, -70, -170] }] },
  },
  {
    id: 'finger-pull', name: '손가락 하나씩 젖히기', part: 'wrist', sec: 30, reps: '손가락마다 3초',
    desc: ['한 손을 펴고 반대 손으로 손가락을 하나씩 잡아', '뒤로 살짝 젖혔다 놓아요.'],
    caution: '꺾는 느낌이 들 만큼 젖히지 않아요.',
    pose: { view: 'side', seat: true, frames: [{ ra: [40, 150, 150], la: [40, 120, 120] }, { ra: [40, 150, 175], la: [40, 125, 150] }] },
  },

  // ── 허리 ──
  {
    id: 'side-bend', name: '옆구리 늘이기', part: 'back', sec: 30, reps: '좌우 15초씩',
    desc: ['한 팔을 위로 올리고', '반대쪽으로 상체를 천천히 기울여요.', '옆구리가 길어지는 느낌이면 충분해요.'],
    caution: '몸이 앞으로 숙여지지 않게 해요.',
    pose: { view: 'front', frames: [{ t: 16, la: [-168, 150, 150], ra: [35, -40, -40] }, { t: -16, ra: [168, -150, -150], la: [-35, 40, 40] }] },
  },
  {
    id: 'seat-twist', name: '앉아서 몸통 돌리기', part: 'back', sec: 30, reps: '좌우 15초씩',
    desc: ['의자에 앉아 등받이나 팔걸이를 잡고', '배꼽부터 천천히 한쪽으로 돌아봐요.'],
    caution: '반동을 주며 비틀지 않아요.',
    pose: { view: 'front', seat: true, frames: [{ face: 'l', look: 'l', la: [-40, -10, -10], ra: [-30, -80, -80] }, { face: 'r', look: 'r', ra: [40, 10, 10], la: [30, 80, 80] }] },
  },
  {
    id: 'seat-curl', name: '앉아서 등 둥글게·펴기', part: 'back', sec: 30, reps: '6번',
    desc: ['손을 무릎에 얹고 숨을 내쉬며 등을 둥글게 말아요.', '들이쉬며 가슴을 펴고 등을 세워요.'],
    caution: '허리를 과하게 꺾지 않아요.',
    pose: { view: 'side', seat: true, frames: [{ t: 16, bow: 10, h: 26, la: [30, 60], ra: [36, 62] }, { t: -2, bow: -4, h: -6, la: [24, 70], ra: [28, 72] }] },
  },
  {
    id: 'seat-fold', name: '앉아서 앞으로 숙이기', part: 'back', sec: 30, reps: '15초 버티기 2번',
    desc: ['발을 바닥에 두고 앉아', '상체를 허벅지 쪽으로 천천히 숙여 팔을 떨어뜨려요.'],
    caution: '일어날 때는 고개를 맨 나중에 천천히 들어요.',
    pose: { view: 'side', seat: true, frames: [{ t: 8, la: [20, 50], ra: [24, 54] }, { t: 52, bow: 8, h: 20, la: [-4, -2], ra: [4, 2], eyes: 'closed' }] },
  },
  {
    id: 'back-arch', name: '허리 짚고 살짝 젖히기', part: 'back', sec: 25, reps: '5번',
    desc: ['일어서서 두 손을 허리 뒤에 받치고', '가슴을 위로 들며 상체를 살짝 뒤로 기대요.'],
    caution: '고개를 뒤로 떨어뜨리지 않아요.',
    pose: { view: 'side', frames: [{ la: [-30, 40, 40], ra: [-26, 44, 44] }, { t: -18, h: -8, bow: -5, la: [-40, 40, 40], ra: [-36, 44, 44] }] },
  },
  {
    id: 'hip-circle', name: '골반 원 그리기', part: 'back', sec: 30, reps: '양쪽 5번씩',
    desc: ['손을 허리에 얹고 다리는 어깨너비로 서요.', '골반으로 천천히 큰 원을 그려요.'],
    caution: '상체는 크게 흔들지 않아요.',
    pose: { view: 'front', frames: [{ hip: [92, 114], t: 6, ll: [6, -3, -90], rl: [16, 3, 90], la: [-35, 40, 40], ra: [35, -40, -40] }, { hip: [100, 110], la: [-35, 40, 40], ra: [35, -40, -40], ll: [-8, -3, -90], rl: [8, 3, 90] }, { hip: [108, 114], t: -6, ll: [-16, -3, -90], rl: [-6, 3, 90], la: [-35, 40, 40], ra: [35, -40, -40] }] },
  },
  {
    id: 'knee-hug', name: '무릎 끌어안기', part: 'back', sec: 30, reps: '좌우 15초씩',
    desc: ['의자에 앉아 한쪽 무릎을 가슴 쪽으로 들어', '두 팔로 감싸 안고 숨을 길게 내쉬어요.'],
    caution: '의자가 밀리지 않는지 먼저 확인해요.',
    pose: { view: 'side', seat: true, frames: [{ rl: [124, 8, 90], la: [70, 118, 130], ra: [78, 124, 140], t: 4 }, { rl: [90, 0, 90], la: [30, 70], ra: [34, 74] }] },
  },

  // ── 다리 ──
  {
    id: 'calf-raise', name: '까치발 들기', part: 'leg', sec: 30, reps: '15번',
    desc: ['의자 등받이를 잡고 서서', '뒤꿈치를 천천히 들었다가 내려요.'],
    caution: '발목이 바깥으로 꺾이지 않게 해요.',
    pose: { view: 'side', frames: [{ ra: [40, 80], la: [36, 76] }, { hip: [96, 106], ll: [-3, 0, 20], rl: [3, 0, 20], ra: [44, 84], la: [40, 80] }] },
  },
  {
    id: 'quad', name: '앞허벅지 늘이기', part: 'leg', sec: 30, reps: '좌우 15초씩',
    desc: ['벽이나 책상을 한 손으로 잡고', '한쪽 발등을 잡아 뒤꿈치를 엉덩이 쪽으로 당겨요.'],
    caution: '무릎이 옆으로 벌어지지 않게 해요.',
    pose: { view: 'side', frames: [{ rl: [-10, -160, -120], ra: [-15, -27, -27], la: [80, 90, 90] }, { rl: [3, 0, 90], ra: [6, 4, 4], la: [80, 90, 90] }] },
  },
  {
    id: 'hamstring', name: '다리 뻗고 앞으로 숙이기', part: 'leg', sec: 30, reps: '좌우 15초씩',
    desc: ['의자 끝에 앉아 한쪽 다리를 앞으로 뻗고 발끝을 세워요.', '등을 편 채 상체를 앞으로 살짝 숙여요.'],
    caution: '등을 둥글게 말지 말고 골반부터 숙여요.',
    pose: { view: 'side', seat: true, frames: [{ rl: [80, 80, 170], la: [30, 60], ra: [34, 64] }, { t: 30, rl: [80, 80, 170], la: [50, 70], ra: [56, 76] }] },
  },
  {
    id: 'ankle-circle', name: '발목 돌리기', part: 'leg', sec: 25, reps: '양쪽 8번씩',
    desc: ['앉아서 한쪽 다리를 살짝 들고', '발끝으로 크게 원을 그려요.'],
    caution: '다리에 쥐가 나면 바로 내려놓아요.',
    pose: { view: 'side', seat: true, frames: [{ rl: [86, 60, 160] }, { rl: [86, 60, 100] }, { rl: [86, 60, 40] }] },
  },
  {
    id: 'knee-extend', name: '앉아서 무릎 펴기', part: 'leg', sec: 30, reps: '좌우 8번씩',
    desc: ['의자에 앉아 한쪽 무릎을 천천히 쭉 펴고', '2초 멈췄다가 내려요.'],
    caution: '반동 없이 천천히 올려요.',
    pose: { view: 'side', seat: true, frames: [{ rl: [90, 0, 90] }, { rl: [88, 88, 170] }] },
  },
  {
    id: 'chair-squat', name: '의자에 앉았다 일어서기', part: 'leg', sec: 30, reps: '8번',
    desc: ['의자 앞에 서서 팔을 앞으로 뻗고', '엉덩이가 의자에 닿을 듯 앉았다가 일어서요.'],
    caution: '무릎이 발끝보다 많이 나가지 않게 해요.',
    pose: { view: 'side', seat: true, frames: [{ hip: [90, 114], ll: [-3, 0, 90], rl: [3, 0, 90], la: [78, 86], ra: [82, 90] }, { t: 22, la: [80, 88], ra: [84, 92] }] },
  },
  {
    id: 'lunge', name: '다리 앞뒤로 벌려 늘이기', part: 'leg', sec: 30, reps: '좌우 15초씩',
    desc: ['다리를 앞뒤로 크게 벌리고 서서', '앞 무릎을 굽히며 뒷다리 앞쪽을 늘여요.'],
    caution: '앞 무릎이 발끝을 넘지 않게 해요.',
    pose: { view: 'side', frames: [{ hip: [96, 112], ll: [-24, -20, 90], rl: [24, 14, 90] }, { hip: [94, 124], ll: [-46, -40, 60], rl: [56, -2, 90], la: [-10, -8], ra: [14, 10] }] },
  },
  {
    id: 'march', name: '제자리 걷기', part: 'leg', sec: 30, reps: '30걸음',
    desc: ['자리에서 일어나 무릎을 번갈아 들며', '팔도 가볍게 흔들어 걸어요.'],
    caution: '주변에 부딪힐 물건이 없는지 봐요.',
    pose: { view: 'side', frames: [{ rl: [80, 0, 90], ll: [-6, 4, 90], ra: [-30, 10], la: [30, 100] }, { ll: [80, 0, 90], rl: [-6, 4, 90], la: [-30, 10], ra: [30, 100] }] },
  },

  // ── 눈 휴식 ──
  {
    id: 'palming', name: '손바닥으로 눈 덮기', part: 'eye', sec: 30, reps: '30초',
    desc: ['두 손을 비벼 따뜻하게 만든 뒤', '눈을 감고 손바닥으로 살며시 덮어요.', '어둠 속에서 숨을 천천히 쉬어요.'],
    caution: '눈을 누르지 말고 덮기만 해요.',
    pose: { view: 'front', seat: true, frames: [{ la: [-30, 140, 150], ra: [30, -140, -150] }, { la: [-12, 168, 170], ra: [12, -168, -170], eyes: 'closed', h: 6 }] },
  },
  {
    id: 'far-look', name: '먼 곳 바라보기', part: 'eye', sec: 30, reps: '20초 이상',
    desc: ['창밖이나 방에서 가장 먼 곳을 찾아', '초점을 맞추고 가만히 바라봐요.'],
    caution: '해를 직접 보지 않아요.',
    pose: { view: 'front', frames: [{ face: 'r', look: 'r', ra: [150, -150, -100] }, { face: 'r', look: 'u', ra: [150, -150, -100] }] },
  },
  {
    id: 'eye-roll', name: '눈동자 크게 돌리기', part: 'eye', sec: 25, reps: '양쪽 3번씩',
    desc: ['고개는 그대로 두고', '눈동자로 위·옆·아래를 천천히 크게 둘러봐요.'],
    caution: '어지러우면 바로 멈추고 눈을 감아요.',
    pose: { view: 'front', seat: true, frames: [{ look: 'u' }, { look: 'r' }, { look: 'd' }] },
  },
  {
    id: 'slow-blink', name: '천천히 깜빡이기', part: 'eye', sec: 20, reps: '10번',
    desc: ['눈을 지그시 감았다가', '천천히 떠요. 화면에서 잠시 눈을 떼요.'],
    caution: '렌즈를 꼈다면 너무 세게 감지 않아요.',
    pose: { view: 'front', seat: true, frames: [{ eyes: 'open' }, { eyes: 'closed', h: 4 }] },
  },
  {
    id: 'near-far', name: '가까이·멀리 초점 바꾸기', part: 'eye', sec: 30, reps: '10번',
    desc: ['엄지를 눈앞에 세워 보고', '팔을 쭉 뻗어 멀어진 엄지를 다시 봐요.'],
    caution: '초점이 맞을 때까지 기다렸다 옮겨요.',
    pose: { view: 'side', seat: true, frames: [{ ra: [60, 160, 175], la: [30, 70] }, { ra: [80, 90, 175], la: [30, 70] }] },
  },
  {
    id: 'squeeze-open', name: '눈 꼭 감았다 크게 뜨기', part: 'eye', sec: 20, reps: '5번',
    desc: ['눈을 3초 꼭 감았다가', '눈썹을 들며 크게 떠요.'],
    caution: '얼굴에 힘이 너무 들어가면 살살 해요.',
    pose: { view: 'front', seat: true, frames: [{ eyes: 'closed', sh: -5, fist: true }, { eyes: 'open', look: 'u', la: [-30, -20], ra: [30, 20] }] },
  },
];

export const moveById = (id: string): Move | undefined => MOVES.find((m) => m.id === id);
export const movesOfPart = (part: PartId) => MOVES.filter((m) => m.part === part);
