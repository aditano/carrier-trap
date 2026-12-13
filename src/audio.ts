export class GameAudio {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private noise: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private abGain: GainNode | null = null;
  private started = false;

  async unlock(): Promise<void> {
    if (this.started) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.22;
    this.master.connect(ctx.destination);

    const eng = ctx.createGain();
    eng.gain.value = 0.2;
    eng.connect(this.master);
    this.engineGain = eng;

    const o1 = ctx.createOscillator();
    o1.type = "sawtooth";
    o1.frequency.value = 90;
    const f1 = ctx.createBiquadFilter();
    f1.type = "lowpass";
    f1.frequency.value = 800;
    o1.connect(f1);
    f1.connect(eng);
    o1.start();
    this.engineOsc = o1;

    const o2 = ctx.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = 180;
    o2.connect(eng);
    o2.start();
    this.engineOsc2 = o2;

    const ng = ctx.createGain();
    ng.gain.value = 0.04;
    ng.connect(this.master);
    this.noiseGain = ng;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = noiseBuffer(ctx, 1);
    this.noise.loop = true;
    this.noise.connect(ng);
    this.noise.start();

    const ab = ctx.createGain();
    ab.gain.value = 0;
    ab.connect(this.master);
    this.abGain = ab;
    const abn = ctx.createBufferSource();
    abn.buffer = noiseBuffer(ctx, 1.5);
    abn.loop = true;
    const abf = ctx.createBiquadFilter();
    abf.type = "bandpass";
    abf.frequency.value = 900;
    abn.connect(abf);
    abf.connect(ab);
    abn.start();

    this.started = true;
    if (ctx.state === "suspended") await ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.22;
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  engine(throttle: number, airspeed: number): void {
    if (!this.ctx || !this.engineOsc || !this.engineOsc2 || !this.engineGain) return;
    const rpm = 70 + throttle * 140 + airspeed * 0.4;
    this.engineOsc.frequency.setTargetAtTime(rpm, this.ctx.currentTime, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 2.05, this.ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(0.08 + throttle * 0.22, this.ctx.currentTime, 0.05);
    if (this.abGain) {
      this.abGain.gain.setTargetAtTime(throttle > 0.86 ? (throttle - 0.86) * 1.2 : 0, this.ctx.currentTime, 0.05);
    }
    if (this.noiseGain) {
      this.noiseGain.gain.setTargetAtTime(0.02 + throttle * 0.05, this.ctx.currentTime, 0.08);
    }
  }

  thunk(): void {
    this.burst(90, 0.18, "square", 0.5);
    this.noiseBurst(0.25, 0.4);
  }

  crash(): void {
    this.noiseBurst(0.7, 0.9);
    this.burst(40, 0.4, "sawtooth", 0.6);
  }

  beep(high = false): void {
    this.burst(high ? 880 : 520, 0.07, "square", 0.18);
  }

  callTone(): void {
    this.burst(640, 0.05, "square", 0.12);
  }

  private burst(freq: number, dur: number, type: OscillatorType, gain: number): void {
    if (!this.ctx || !this.master) return;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  }

  private noiseBurst(dur: number, gain: number): void {
    if (!this.ctx || !this.master) return;
    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuffer(this.ctx, dur);
    const g = this.ctx.createGain();
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    src.connect(g);
    g.connect(this.master);
    src.start();
  }
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
