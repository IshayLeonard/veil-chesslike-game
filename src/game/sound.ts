// Gentle Web Audio API synthesizer for tactile tabletop sounds

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      const saved = localStorage.getItem('veil_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // ignore storage errors
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('veil_muted', String(muted));
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Soft stone-on-wood placement */
  public playMove(): void {
    this.tone(240, 145, 0.09, 'triangle', 0.14);
    this.tone(520, 320, 0.045, 'sine', 0.05);
  }

  /** Crisp UI selection click */
  public playSelect(): void {
    this.tone(420, 360, 0.05, 'sine', 0.06);
  }

  /** Weighty stone capture */
  public playCapture(): void {
    this.tone(190, 75, 0.16, 'triangle', 0.22);
    this.tone(360, 160, 0.11, 'sawtooth', 0.06);
  }

  /** Dramatic brass reveal chime */
  public playReveal(): void {
    this.tone(392, 392, 0.26, 'triangle', 0.13, 0);
    this.tone(587.33, 587.33, 0.32, 'sine', 0.12, 0.06);
    this.tone(783.99, 783.99, 0.38, 'sine', 0.09, 0.12);
  }

  /** Metallic snare snap */
  public playSnare(): void {
    this.tone(680, 110, 0.12, 'sawtooth', 0.15, 0);
    this.tone(220, 80, 0.22, 'square', 0.08, 0.03);
  }

  /** Soft swirling shroud bluff */
  public playShroud(): void {
    this.tone(260, 520, 0.22, 'sine', 0.09, 0);
    this.tone(520, 240, 0.28, 'sine', 0.08, 0.12);
  }

  /** Swap mirage chime */
  public playSwap(): void {
    this.tone(330, 495, 0.16, 'triangle', 0.11, 0);
    this.tone(495, 660, 0.2, 'sine', 0.09, 0.07);
  }

  /** Subtle check warning bell */
  public playCheck(): void {
    this.tone(523.25, 523.25, 0.24, 'triangle', 0.11, 0);
    this.tone(493.88, 493.88, 0.3, 'triangle', 0.1, 0.11);
  }

  /** Warm victory triad */
  public playVictory(): void {
    this.tone(261.63, 261.63, 0.45, 'triangle', 0.12, 0);
    this.tone(329.63, 329.63, 0.45, 'triangle', 0.11, 0.1);
    this.tone(392.0, 392.0, 0.55, 'sine', 0.12, 0.2);
    this.tone(523.25, 523.25, 0.72, 'sine', 0.12, 0.32);
  }

  /** Subdued defeat cadence */
  public playDefeat(): void {
    this.tone(293.66, 261.63, 0.35, 'triangle', 0.11, 0);
    this.tone(220.0, 196.0, 0.55, 'sine', 0.11, 0.18);
  }
}

export const sound = new SoundEngine();
