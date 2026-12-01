// 모닥불 소리를 Web Audio로 직접 만든다(외부 음원 파일 없음).
// - 장작 타는 소리: 낮게 깔리는 불 소리(걸러 낸 잡음) + 무작위 '타닥'(짧은 잡음 터짐) + 가끔 '톡'(낮고 큰 터짐)
// - 바람: 대역을 천천히 옮기는 잡음
// - 귀뚜라미: 높은 사인파를 짧게 끊어 '찌르르'
// 기본은 꺼짐. 켜는 순간(사용자가 누른 순간)에만 AudioContext를 만든다.

type Ctx = AudioContext;

export type AudioPrefs = { wind: boolean; crickets: boolean; volume: number };

/** 이 기기에서 소리를 만들 수 있는지 */
export function audioSupported(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
}

export class FireAudio {
  private ctx: Ctx | null = null;
  private master!: GainNode;
  private bedGain!: GainNode;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private cricketGain!: GainNode;
  private noise!: AudioBuffer;
  private crackles: AudioBuffer[] = [];
  private timer = 0;
  private nextCrackle = 0;
  private nextCricket = 0;
  private nextWind = 0;
  private sources: AudioScheduledSourceNode[] = [];
  private prefs: AudioPrefs = { wind: false, crickets: false, volume: 0.6 };
  private heat = 1;
  on = false;

  /** 켜기(반드시 사용자가 누른 처리 안에서 부른다) */
  async start(prefs: AudioPrefs): Promise<boolean> {
    this.prefs = { ...prefs };
    if (!audioSupported()) return false;
    try {
      if (!this.ctx) this.build();
      await this.ctx!.resume();
    } catch {
      return false;
    }
    this.on = true;
    this.master.gain.setTargetAtTime(this.prefs.volume * 0.9, this.ctx!.currentTime, 0.4);
    this.apply();
    if (!this.timer) this.timer = window.setInterval(this.schedule, 60);
    return true;
  }

  stop() {
    this.on = false;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    window.clearInterval(this.timer);
    this.timer = 0;
    const ctx = this.ctx;
    window.setTimeout(() => {
      if (!this.on) ctx.suspend().catch(() => {});
    }, 600);
  }

  /** 화면이 안 보일 때 잠깐 멈춤 / 다시 */
  pause() {
    if (this.ctx && this.on) this.ctx.suspend().catch(() => {});
  }
  resume() {
    if (this.ctx && this.on) this.ctx.resume().catch(() => {});
  }

  setPrefs(prefs: AudioPrefs) {
    this.prefs = { ...prefs };
    if (this.ctx && this.on) {
      this.master.gain.setTargetAtTime(this.prefs.volume * 0.9, this.ctx.currentTime, 0.1);
      this.apply();
    }
  }

  /** 장작이 들어가면 잠깐 타닥 소리가 잦아진다 */
  kick(amount = 1) {
    this.heat = Math.min(3, this.heat + amount);
    if (this.ctx && this.on) {
      const t = this.ctx.currentTime;
      // 장작이 떨어지는 '툭' + 타닥 몇 번
      this.thump(t + 0.01);
      for (let i = 0; i < 5; i++) this.crackle(t + 0.05 + Math.random() * 0.5, 1.2);
    }
  }

  /** 불이 잦아들면 소리도 작게(0~1) */
  setLevel(level: number) {
    if (this.ctx) this.bedGain.gain.setTargetAtTime(0.05 + 0.13 * level, this.ctx.currentTime, 1.5);
  }

  dispose() {
    this.stop();
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* 이미 멈춤 */
      }
    }
    this.sources = [];
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private build() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    // 너무 큰 소리가 튀지 않게 눌러 준다
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);

    // 2초짜리 잡음(갈색 잡음: 낮은 소리 위주라 귀가 편하다)
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.5;
    }
    // 타닥 소리 12가지: 아주 짧게 터지고 빠르게 사라지는 잡음 + 딸깍
    for (let k = 0; k < 12; k++) {
      const n = Math.floor(ctx.sampleRate * (0.006 + Math.random() * 0.03));
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      const c = b.getChannelData(0);
      const decay = 3 + Math.random() * 6;
      for (let i = 0; i < n; i++) {
        const env = Math.exp((-decay * i) / n) * (i < 8 ? i / 8 : 1);
        c[i] = (Math.random() * 2 - 1) * env * (Math.random() < 0.08 ? 1.6 : 1);
      }
      this.crackles.push(b);
    }

    // 낮게 깔리는 불 소리
    const bed = ctx.createBufferSource();
    bed.buffer = this.noise;
    bed.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    this.bedGain = ctx.createGain();
    this.bedGain.gain.value = 0.16;
    bed.connect(lp).connect(this.bedGain).connect(this.master);
    bed.start();
    this.sources.push(bed);

    // 바람
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    wind.playbackRate.value = 1.7;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 500;
    this.windFilter.Q.value = 0.8;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();
    this.sources.push(wind);

    // 귀뚜라미 소리 묶음
    this.cricketGain = ctx.createGain();
    this.cricketGain.gain.value = 0;
    this.cricketGain.connect(this.master);
  }

  private apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(this.prefs.wind ? 0.22 : 0, t, 0.8);
    this.cricketGain.gain.setTargetAtTime(this.prefs.crickets ? 0.05 : 0, t, 0.5);
  }

  /** 60ms마다 앞으로 0.2초 안에 날 소리를 미리 예약한다 */
  private schedule = () => {
    const ctx = this.ctx;
    if (!ctx || !this.on || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const ahead = now + 0.2;
    this.heat += (1 - this.heat) * 0.03;
    if (this.nextCrackle < now) this.nextCrackle = now;
    while (this.nextCrackle < ahead) {
      // 초당 평균 6~18번(장작을 넣으면 잦아진다), 간격은 들쭉날쭉(지수 분포)
      const rate = 6 * this.heat;
      this.nextCrackle += -Math.log(1 - Math.random()) / rate;
      this.crackle(this.nextCrackle, 1);
      if (Math.random() < 0.05) this.thump(this.nextCrackle + 0.02, 0.6);
    }
    if (this.prefs.wind && now > this.nextWind) {
      // 바람이 세졌다 약해졌다
      this.windGain.gain.setTargetAtTime(0.12 + Math.random() * 0.22, now, 1.2);
      this.windFilter.frequency.setTargetAtTime(300 + Math.random() * 600, now, 1.5);
      this.nextWind = now + 1.5 + Math.random() * 2.5;
    }
    if (this.prefs.crickets && now > this.nextCricket) {
      this.chirp(now + 0.05, Math.random() < 0.5 ? 4300 : 4700, Math.random() < 0.5 ? -0.5 : 0.5);
      this.nextCricket = now + 0.7 + Math.random() * 1.1;
    }
  };

  private crackle(at: number, loud: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.crackles[Math.floor(Math.random() * this.crackles.length)];
    src.playbackRate.value = 0.7 + Math.random() * 0.8;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200 + Math.random() * 3800;
    bp.Q.value = 0.7 + Math.random() * 1.5;
    const g = ctx.createGain();
    g.gain.value = (0.15 + Math.random() * 0.55) * loud;
    let node: AudioNode = g;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = (Math.random() - 0.5) * 0.6;
      g.connect(pan);
      node = pan;
    }
    src.connect(bp).connect(g);
    node.connect(this.master);
    src.start(at);
  }

  private thump(at: number, loud = 1) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.crackles[0];
    src.playbackRate.value = 0.25;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.value = 0.9 * loud;
    src.connect(lp).connect(g).connect(this.master);
    src.start(at);
  }

  private chirp(at: number, freq: number, pan: number) {
    const ctx = this.ctx!;
    const pulses = 3 + Math.floor(Math.random() * 3);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = 0;
    for (let i = 0; i < pulses; i++) {
      const t = at + i * 0.055;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.008);
      g.gain.setValueAtTime(1, t + 0.022);
      g.gain.linearRampToValueAtTime(0, t + 0.032);
    }
    let out: AudioNode = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      out = p;
    }
    osc.connect(g);
    out.connect(this.cricketGain);
    osc.start(at);
    osc.stop(at + pulses * 0.055 + 0.05);
  }
}
