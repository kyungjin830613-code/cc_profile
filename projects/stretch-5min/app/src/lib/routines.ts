// 루틴: 동작 id를 순서대로 묶은 것. 동작마다 준비 3초가 붙는다.
import { MOVES, moveById, type PartId } from './moves';

/** 모든 화면 하단 고지 */
export const NOTICE = '통증이 있으면 멈추고 전문가와 상담하세요. 이 앱은 의료 서비스가 아닙니다.';

export const PREP = 3; // 동작 사이 준비 시간(초)
export const MAX_CUSTOM_MOVES = 10;
export const MAX_CUSTOM_ROUTINES = 5;

export type SlotId = 'morning' | 'work' | 'lunch' | 'evening' | 'bedtime';
export const SLOTS: { id: SlotId; label: string; hint: string }[] = [
  { id: 'morning', label: '아침 기상', hint: '굳은 몸을 천천히 깨워요' },
  { id: 'work', label: '업무 중', hint: '모니터 앞에서 목·어깨 한 번 풀어요' },
  { id: 'lunch', label: '점심 후', hint: '나른할 때 가볍게 몸을 움직여요' },
  { id: 'evening', label: '퇴근 후', hint: '오래 앉아 있던 허리를 풀어요' },
  { id: 'bedtime', label: '자기 전', hint: '느린 동작으로 하루를 마무리해요' },
];

export type Routine = { id: string; name: string; emoji: string; desc: string; slot?: SlotId; moves: string[] };

export const ROUTINES: Routine[] = [
  { id: 'morning', name: '아침 기상 루틴', emoji: '🌅', slot: 'morning', desc: '기지개부터 제자리 걷기까지', moves: ['reach-up', 'big-breath', 'neck-turn', 'shoulder-roll', 'side-bend', 'hip-circle', 'calf-raise', 'march'] },
  { id: 'work-neck', name: '업무 중 목·어깨', emoji: '💻', slot: 'work', desc: '앉은 자리에서 목과 어깨를 차례로', moves: ['chin-tuck', 'neck-side', 'neck-diag', 'shoulder-roll', 'cross-arm', 'wing-fold', 'chest-open', 'triceps'] },
  { id: 'lunch', name: '점심 후 몸 깨우기', emoji: '🍱', slot: 'lunch', desc: '일어서서 다리와 옆구리를 가볍게', moves: ['march', 'chair-squat', 'side-bend', 'seat-twist', 'quad', 'lunge', 'big-breath'] },
  { id: 'evening-back', name: '퇴근 후 허리 풀기', emoji: '🌆', slot: 'evening', desc: '앉아서 하는 허리·골반 동작 위주', moves: ['seat-curl', 'seat-twist', 'side-bend', 'knee-hug', 'seat-fold', 'back-arch', 'hip-circle', 'hamstring'] },
  { id: 'bedtime', name: '자기 전 천천히', emoji: '🌙', slot: 'bedtime', desc: '느린 동작과 눈 덮기로 마무리', moves: ['neck-half', 'neck-nod', 'shrug-drop', 'seat-curl', 'knee-hug', 'seat-fold', 'palming', 'slow-blink'] },
  { id: 'wrist', name: '손목·손가락 3분', emoji: '✋', desc: '키보드·휴대폰을 오래 쓴 날', moves: ['wrist-circle', 'wrist-down', 'wrist-up', 'prayer', 'finger-pull', 'fist-open'] },
  { id: 'eye', name: '눈 쉬는 3분', emoji: '👀', desc: '화면에서 눈을 떼고 쉬어 가요', moves: ['slow-blink', 'palming', 'far-look', 'eye-roll', 'near-far', 'squeeze-open', 'neck-turn'] },
  { id: 'leg', name: '오래 앉은 날 다리', emoji: '🦵', desc: '발목부터 허벅지까지 차례로', moves: ['ankle-circle', 'knee-extend', 'calf-raise', 'hamstring', 'quad', 'march'] },
];

export const routineById = (id: string, custom: Routine[] = []) => [...ROUTINES, ...custom].find((r) => r.id === id);

/** 루틴 총 시간(초) = 동작 시간 합 + 동작마다 준비 시간 */
export function routineSec(ids: string[]): number {
  return ids.reduce((s, id) => s + (moveById(id)?.sec ?? 0) + PREP, 0);
}

/** '4분 20초', '3분' 처럼 */
export function fmtDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (!m) return `${s}초`;
  return s ? `${m}분 ${s}초` : `${m}분`;
}

/** 루틴에 들어 있는 부위(동작 순서대로, 중복 없이) */
export function routineParts(ids: string[]): PartId[] {
  const out: PartId[] = [];
  for (const id of ids) {
    const p = moveById(id)?.part;
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

/** 시각 → 시간대. 5~9시 아침, 10~11시 업무 중, 12~13시 점심 후, 14~17시 업무 중, 18~21시 퇴근 후, 그 밖은 자기 전 */
export function slotOf(hour: number): SlotId {
  if (hour >= 5 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 12) return 'work';
  if (hour >= 12 && hour < 14) return 'lunch';
  if (hour >= 14 && hour < 18) return 'work';
  if (hour >= 18 && hour < 22) return 'evening';
  return 'bedtime';
}

export function recommend(now: Date): { slot: (typeof SLOTS)[number]; routine: Routine } {
  const id = slotOf(now.getHours());
  return { slot: SLOTS.find((s) => s.id === id)!, routine: ROUTINES.find((r) => r.slot === id)! };
}

// ── 내 루틴 만들기: 동작 담기·순서 바꾸기·빼기(최대 10개) ──
export function addMove(list: string[], id: string): string[] {
  if (list.length >= MAX_CUSTOM_MOVES || !moveById(id)) return list;
  return [...list, id];
}
export function removeAt(list: string[], i: number): string[] {
  return list.filter((_, j) => j !== i);
}
export function moveItem(list: string[], i: number, dir: -1 | 1): string[] {
  const j = i + dir;
  if (i < 0 || j < 0 || i >= list.length || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export const ALL_MOVE_IDS = MOVES.map((m) => m.id);
