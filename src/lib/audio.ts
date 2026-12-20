class TacticalAudioEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
    type: OscillatorType = 'triangle',
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.min(0.4, volume * 0.32), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  public unlock() {
    this.ensureContext();
  }

  public playTick(volume: number) {
    this.playTone(880, 0.08, volume * 0.75, 0, 'sine');
  }

  public playExerciseComplete(volume: number) {
    // Tactical double-chime inspired by Valorant HUD cues
    this.playTone(587.33, 0.14, volume, 0, 'triangle');
    this.playTone(880, 0.22, volume, 0.11, 'triangle');
    this.playTone(1174.66, 0.32, volume * 0.85, 0.22, 'sine');
  }

  public playWarmupComplete(volume: number) {
    // Radiant completion chord fanfare
    this.playTone(523.25, 0.18, volume, 0, 'triangle');
    this.playTone(659.25, 0.22, volume, 0.12, 'triangle');
    this.playTone(783.99, 0.24, volume, 0.24, 'triangle');
    this.playTone(1046.5, 0.55, volume, 0.36, 'sine');
  }

  public playStart(volume: number) {
    this.playTone(440, 0.1, volume * 0.7, 0, 'triangle', 660);
  }

  public playPause(volume: number) {
    this.playTone(520, 0.12, volume * 0.65, 0, 'triangle', 340);
  }
}

export const audioEngine = new TacticalAudioEngine();
