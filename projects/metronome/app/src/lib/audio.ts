// 소리 엔진: 웹 오디오 시계로 조금 앞(0.12초)까지 미리 예약해서, 화면이 바빠도 박자가 흔들리지 않게 한다.
// 권한이 필요 없다(마이크를 쓰지 않음). 소리는 파일 없이 그 자리에서 만든다.
import { stepSec, tickKind, type SoundId, type Sub, type TickKind } from './metro';

const LOOKAHEAD = 0.12;
const TIMER_MS = 25;

type Settings = { bpm: number; beats: number; sub: Sub; sound: SoundId; volume: number; accent: boolean };
type OnTick = (tick: number, kind: TickKind) => void;

type AC = typeof AudioContext;
const getAC = (): AC | null => (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext) || null;

export class Engine {
  private ctx: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private tick = 0;
  private uiTimers: ReturnType<typeof setTimeout>[] = [];
  s: Settings;
  onTick: OnTick = () => {};
  constructor(s: Settings) {
    this.s = s;
  }
  get running(): boolean {
    return this.timer !== null;
  }
  /** 시작 버튼을 누른 순간(사용자 동작 안)에 불러야 소리가 난다 */
  start(): boolean {
    const C = getAC();
    if (!C) return false;
    try {
      if (!this.ctx) this.ctx = new C();
      void this.ctx.resume?.();
      // 아이폰에서 첫 소리를 깨우기 위한 아주 짧은 무음
      const b = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = b;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      return false;
    }
    this.stop();
    this.tick = 0;
    this.next = this.ctx.currentTime + 0.06;
    this.timer = setInterval(() => this.pump(), TIMER_MS);
    this.pump();
    return true;
  }
  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.uiTimers.forEach(clearTimeout);
    this.uiTimers = [];
  }
  close(): void {
    this.stop();
    void this.ctx?.close?.();
    this.ctx = null;
  }
  /** 소리 미리 듣기 */
  preview(sound: SoundId): void {
    const C = getAC();
    if (!C) return;
    try {
      if (!this.ctx) this.ctx = new C();
      void this.ctx.resume?.();
      this.voice(this.ctx.currentTime + 0.02, 'accent', sound);
    } catch {
      /* 소리가 안 나도 화면은 동작한다 */
    }
  }
  private pump(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    // 오래 멈췄다 돌아오면(백그라운드 등) 밀린 박을 한꺼번에 내지 않는다
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + LOOKAHEAD) {
      const kind = tickKind(this.tick, this.s.beats, this.s.sub, this.s.accent);
      this.voice(this.next, kind, this.s.sound);
      const t = this.tick;
      const delay = Math.max(0, (this.next - ctx.currentTime) * 1000);
      this.uiTimers.push(setTimeout(() => this.onTick(t, kind), delay));
      if (this.uiTimers.length > 64) this.uiTimers.splice(0, 32);
      this.next += stepSec(this.s.bpm, this.s.sub);
      this.tick++;
    }
  }
  private voice(at: number, kind: TickKind, sound: SoundId): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const vol = this.s.volume * (kind === 'accent' ? 1 : kind === 'beat' ? 0.75 : 0.42);
    const g = ctx.createGain();
    g.connect(ctx.destination);
    const o = ctx.createOscillator();
    o.connect(g);
    let freq: number;
    let len: number;
    if (sound === 'beep') {
      o.type = 'square';
      freq = kind === 'accent' ? 1760 : kind === 'beat' ? 1320 : 990;
      len = 0.05;
    } else if (sound === 'soft') {
      o.type = 'triangle';
      freq = kind === 'accent' ? 880 : kind === 'beat' ? 660 : 520;
      len = 0.09;
    } else {
      o.type = 'sine';
      freq = kind === 'accent' ? 1600 : kind === 'beat' ? 1150 : 900;
      len = 0.035;
    }
    o.frequency.setValueAtTime(freq, at);
    if (sound === 'wood') o.frequency.exponentialRampToValueAtTime(freq * 0.6, at + len);
    const peak = sound === 'beep' ? vol * 0.35 : vol;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.start(at);
    o.stop(at + len + 0.02);
  }
}
