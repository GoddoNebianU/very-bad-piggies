export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private engine: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  enabled = true;

  constructor(enabled: boolean) {
    this.enabled = enabled;
  }

  private ensure(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.context) {
      try {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.6;
        this.master.connect(this.context.destination);
      } catch {
        this.enabled = false;
        return null;
      }
    }
    if (this.context.state === "suspended") void this.context.resume();
    return this.context;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopEngine();
      if (this.master) this.master.gain.value = 0;
    } else {
      const ctx = this.ensure();
      if (ctx && this.master) this.master.gain.value = 0.6;
    }
  }

  private tone(
    frequency: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    slide = 0,
  ) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + slide), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  click() {
    this.tone(420, 0.06, "square", 0.035, 120);
  }

  place() {
    this.tone(220, 0.08, "triangle", 0.06, 90);
    this.tone(330, 0.06, "sine", 0.03, 60);
  }

  remove() {
    this.tone(260, 0.08, "triangle", 0.045, -90);
  }

  launch() {
    this.tone(160, 0.25, "sawtooth", 0.04, 180);
    this.tone(320, 0.18, "triangle", 0.03, 120);
  }

  star() {
    const ctx = this.ensure();
    if (!ctx) return;
    [660, 880, 1320].forEach((freq, index) => {
      window.setTimeout(() => this.tone(freq, 0.16, "triangle", 0.07, 40), index * 55);
    });
  }

  rocket() {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * 0.8);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 1.4;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 700;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.value = 0.14;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
    this.tone(90, 0.5, "sawtooth", 0.05, 140);
  }

  win() {
    [523, 659, 784, 1046].forEach((freq, index) => {
      window.setTimeout(() => this.tone(freq, 0.26, "triangle", 0.07, 30), index * 120);
    });
  }

  lose() {
    [300, 240, 180].forEach((freq, index) => {
      window.setTimeout(() => this.tone(freq, 0.22, "sawtooth", 0.035, -40), index * 120);
    });
  }

  startEngine() {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.engine) return;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    sub.type = "square";
    osc.frequency.value = 62;
    sub.frequency.value = 31;
    filter.type = "lowpass";
    filter.frequency.value = 380;
    filter.Q.value = 2.5;
    gain.gain.value = 0.0001;
    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain).connect(this.master);
    osc.start();
    sub.start();
    gain.gain.setTargetAtTime(0.028, ctx.currentTime, 0.15);
    this.engine = { osc, sub, gain, filter };
  }

  updateEngine(speed: number, grounded: boolean) {
    if (!this.engine || !this.context) return;
    const t = this.context.currentTime;
    const base = 58 + Math.min(130, speed * 11) + (grounded ? 0 : 22);
    this.engine.osc.frequency.setTargetAtTime(base, t, 0.08);
    this.engine.sub.frequency.setTargetAtTime(base * 0.5, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(250 + speed * 45, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(grounded ? 0.026 : 0.018, t, 0.1);
  }

  stopEngine() {
    if (!this.engine || !this.context) {
      this.engine = null;
      return;
    }
    const ctx = this.context;
    const { osc, sub, gain } = this.engine;
    gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    window.setTimeout(() => {
      try {
        osc.stop();
        sub.stop();
      } catch {
        // already stopped
      }
    }, 260);
    this.engine = null;
  }
}
