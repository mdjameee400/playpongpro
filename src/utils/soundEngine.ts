// Web Audio API Sound Engine for Pong Pro Game Elements
// Implements futuristic, responsive, Valorant-like synthesizer sound effects without external asset dependencies.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;

  constructor() {
    // Read local storage volume preference if present
    const savedMute = localStorage.getItem('pong_pro_sound_engine_muted');
    this.isMuted = savedMute === 'true';
  }

  private initContext() {
    if (!this.ctx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        this.ctx = new AudioCtxClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch((err) => console.warn("Failed to resume AudioContext", err));
    }
    return this.ctx;
  }

  public setMute(muted: boolean) {
    this.isMuted = muted;
    localStorage.setItem('pong_pro_sound_engine_muted', String(muted));
  }

  public toggleMute(): boolean {
    const nextMuted = !this.isMuted;
    this.setMute(nextMuted);
    return nextMuted;
  }

  public getMutedState(): boolean {
    return this.isMuted;
  }

  // Soft high-tech mechanical tick for hovering buttons / selectors
  public playHover() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, t);
      osc.frequency.exponentialRampToValueAtTime(800, t + 0.03);

      gain.gain.setValueAtTime(0.02, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + 0.04);
    } catch (e) {
      // Ignored
    }
  }

  // Snappy, energetic high-tech click when choosing options / tab segments (Valorant style)
  public playSelect() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;
      // High click component
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(1800, t);
      osc1.frequency.exponentialRampToValueAtTime(900, t + 0.06);
      gain1.gain.setValueAtTime(0.06, t);
      gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      osc1.connect(gain1);
      gain1.connect(ctx.destination);

      // Low punch click component
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(350, t);
      osc2.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      gain2.gain.setValueAtTime(0.08, t);
      gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);

      osc1.start(t);
      osc2.start(t);

      osc1.stop(t + 0.07);
      osc2.stop(t + 0.09);
    } catch (e) {
      // Ignored
    }
  }

  // Energetic double-chime synth when unlocking, buying, or succeeding
  public playSuccess() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;
      const playNote = (freq: number, delay: number, duration: number, volume: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + delay);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + delay + duration);
        
        gain.gain.setValueAtTime(volume, t + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, t + delay + duration);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(t + delay);
        osc.stop(t + delay + duration + 0.05);
      };

      playNote(523.25, 0, 0.1, 0.1); // C5
      playNote(783.99, 0.08, 0.25, 0.12); // G5
    } catch (e) {
      // Ignored
    }
  }

  // Soft metallic warning alert for error/denied actions
  public playError() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sine';

      osc1.frequency.setValueAtTime(130, t);
      osc2.frequency.setValueAtTime(133, t); // Beat frequency for nasty clash

      gain.gain.setValueAtTime(0.12, t);
      gain.gain.linearRampToValueAtTime(0.001, t + 0.25);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(t);
      osc2.start(t);

      osc1.stop(t + 0.26);
      osc2.stop(t + 0.26);
    } catch (e) {
      // Ignored
    }
  }

  // Cinematic charge-up dynamic audio event when starting a match! (Deep sub bass drop + charging sweep)
  public playStartMatch() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;

      // 1. Cinematic deep bass rumble
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(90, t);
      subOsc.frequency.exponentialRampToValueAtTime(35, t + 0.8);
      
      subGain.gain.setValueAtTime(0.25, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(t);
      subOsc.stop(t + 0.85);

      // 2. High energy futuristic power charge sweep
      const sweepOsc = ctx.createOscillator();
      const sweepGain = ctx.createGain();
      sweepOsc.type = 'sawtooth';
      sweepOsc.frequency.setValueAtTime(150, t);
      sweepOsc.frequency.exponentialRampToValueAtTime(880, t + 0.6);

      // Lowpass Filter for high-tech resonance filter sweep effect
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(8, t);
      filter.frequency.setValueAtTime(200, t);
      filter.frequency.exponentialRampToValueAtTime(2500, t + 0.6);

      sweepGain.gain.setValueAtTime(0.08, t);
      sweepGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

      sweepOsc.connect(filter);
      filter.connect(sweepGain);
      sweepGain.connect(ctx.destination);

      sweepOsc.start(t);
      sweepOsc.stop(t + 0.65);

      // 3. Crisp impact transient tick
      const impactOsc = ctx.createOscillator();
      const impactGain = ctx.createGain();
      impactOsc.type = 'triangle';
      impactOsc.frequency.setValueAtTime(1200, t);
      impactGain.gain.setValueAtTime(0.12, t);
      impactGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      impactOsc.connect(impactGain);
      impactGain.connect(ctx.destination);
      
      impactOsc.start(t);
      impactOsc.stop(t + 0.06);

    } catch (e) {
      // Ignored
    }
  }

  // Futuristic digital swipe for transitions / menu open
  public playSwipe() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(250, t);
      osc.frequency.exponentialRampToValueAtTime(750, t + 0.15);

      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + 0.17);
    } catch (e) {
      // Ignored
    }
  }
}

export const soundEngine = new SoundEngine();
