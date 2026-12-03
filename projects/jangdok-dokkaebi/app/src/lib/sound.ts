// 효과음: 파일 없이 Web Audio로 짧은 소리를 만든다(바깥 요청·저작권 걱정 없음).
// 처음 손가락이 닿을 때 소리 장치를 깨운다(브라우저 규칙). 소리를 끄면 아무것도 만들지 않는다.
import type { GameEvent } from './engine';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
const last: Partial<Record<GameEvent, number>> = {};

/** 같은 소리가 너무 자주 겹치지 않게(초) */
const GAP: Partial<Record<GameEvent, number>> = { shoot: 0.11, clean: 0.06, jarHit: 0.25, gust: 0.2, moon: 0.2 };

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (!on && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  if (on && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** 손가락이 처음 닿을 때 부른다 */
export function unlockAudio(): void {
  if (!enabled) return;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export function playEvent(e: GameEvent | 'tap' | 'evolve'): void {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (e !== 'tap' && e !== 'evolve') {
    const gap = GAP[e];
    if (gap && now - (last[e] ?? -1) < gap) return;
    last[e] = now;
  }
  switch (e) {
    case 'shoot':
      tone(880, 0.07, 'sine', 0.12, 1320);
      break;
    case 'clean':
      tone(660, 0.09, 'triangle', 0.25, 990);
      tone(1320, 0.08, 'sine', 0.12, undefined, 0.04);
      break;
    case 'jarHit':
      tone(160, 0.18, 'square', 0.12, 90);
      break;
    case 'gust':
      tone(300, 0.22, 'sawtooth', 0.06, 120);
      break;
    case 'moon':
      tone(1046, 0.3, 'sine', 0.14, 1568);
      break;
    case 'offer':
      [784, 988, 1175].forEach((f, i) => tone(f, 0.16, 'triangle', 0.22, undefined, i * 0.07));
      break;
    case 'evolve':
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.24, undefined, i * 0.07));
      break;
    case 'waveClear':
      [659, 880, 1318].forEach((f, i) => tone(f, 0.18, 'sine', 0.22, undefined, i * 0.09));
      break;
    case 'boss':
      tone(110, 0.5, 'sawtooth', 0.12, 82);
      break;
    case 'over':
      [523, 440, 349, 262].forEach((f, i) => tone(f, 0.26, 'triangle', 0.2, undefined, i * 0.14));
      break;
    case 'tap':
      tone(740, 0.05, 'sine', 0.12);
      break;
    default:
      break;
  }
}
