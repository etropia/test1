// ============================================================
// Audio Manager - Web Audio API synth sounds
// ============================================================

export class AudioManager {
  private ctx: AudioContext | null = null;
  private bgGain: GainNode | null = null;
  private bgPlaying = false;
  private muted = false;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return this.ctx;
  }

  private playNote(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.3, delay = 0) {
    if (this.muted) return;
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(0, ctx.currentTime + delay);
      gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration + 0.05);
    } catch {}
  }

  playJump() {
    this.playNote(400, 0.1, 'sine', 0.2);
    this.playNote(600, 0.15, 'sine', 0.15, 0.05);
  }

  playHeartCollect() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => {
      this.playNote(n, 0.2, 'sine', 0.2, i * 0.07);
    });
  }

  playLevelComplete() {
    const melody = [523, 659, 784, 1047, 1319];
    melody.forEach((n, i) => {
      this.playNote(n, 0.3, 'sine', 0.25, i * 0.12);
    });
  }

  playTrophy() {
    const fanfare = [523, 659, 784, 1047, 1319, 1568, 2093];
    fanfare.forEach((n, i) => {
      this.playNote(n, 0.4, 'sine', 0.3, i * 0.1);
    });
    // Harmony
    const harmony = [659, 784, 988, 1319, 1568, 1976, 2637];
    harmony.forEach((n, i) => {
      this.playNote(n, 0.35, 'triangle', 0.15, i * 0.1 + 0.03);
    });
  }

  playLand() {
    this.playNote(200, 0.08, 'sine', 0.1);
  }

  playLoveLetter() {
    if (this.muted) return;
    // Magical sparkle arpeggio - dreamy ascending cascade
    const sparkle = [1047, 1319, 1568, 2093, 1568, 1319, 1047, 1319, 1568, 2093, 2637, 2093];
    sparkle.forEach((n, i) => {
      this.playNote(n, 0.6, 'sine', 0.12, i * 0.14);
    });
    // Soft chime harmony underneath
    const chimes = [523, 659, 784, 1047, 784, 659];
    chimes.forEach((n, i) => {
      this.playNote(n, 0.9, 'triangle', 0.07, i * 0.28 + 0.1);
    });
    // Low warm pad
    const pad = [261, 329, 392, 523];
    pad.forEach((n, i) => {
      this.playNote(n, 1.5, 'sine', 0.05, i * 0.5);
    });
  }

  startBgMusic() {
    if (this.bgPlaying || this.muted) return;
    this.bgPlaying = true;
    this.playBgLoop();
  }

  private playBgLoop() {
    if (!this.bgPlaying || this.muted) return;
    try {
      const ctx = this.getCtx();
      this.bgGain = ctx.createGain();
      this.bgGain.gain.value = 0.08;
      this.bgGain.connect(ctx.destination);

      // Gentle arpeggio pattern
      const scale = [261, 293, 329, 392, 440, 523, 587, 659];
      const pattern = [0, 2, 4, 7, 4, 2, 0, 2, 4, 7, 9, 7, 4, 2, 5, 7];
      const tempo = 0.25;

      pattern.forEach((note, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g);
        g.connect(this.bgGain!);
        osc.type = 'sine';
        osc.frequency.value = scale[note % scale.length];
        g.gain.setValueAtTime(0, ctx.currentTime + i * tempo);
        g.gain.linearRampToValueAtTime(0.5, ctx.currentTime + i * tempo + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * tempo + tempo * 0.9);
        osc.start(ctx.currentTime + i * tempo);
        osc.stop(ctx.currentTime + i * tempo + tempo);
      });

      // Bass notes
      const bassPattern = [0, 0, 4, 4, 5, 5, 7, 7];
      const bassScale = [130, 146, 164, 196, 220, 261, 293, 329];
      bassPattern.forEach((note, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g);
        g.connect(this.bgGain!);
        osc.type = 'triangle';
        osc.frequency.value = bassScale[note % bassScale.length];
        const bt = i * tempo * 2;
        g.gain.setValueAtTime(0, ctx.currentTime + bt);
        g.gain.linearRampToValueAtTime(0.3, ctx.currentTime + bt + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + bt + tempo * 1.8);
        osc.start(ctx.currentTime + bt);
        osc.stop(ctx.currentTime + bt + tempo * 2);
      });

      const loopDuration = pattern.length * tempo * 1000;
      setTimeout(() => this.playBgLoop(), loopDuration);
    } catch {}
  }

  playSecretTheme() {
    if (this.muted) return;
    // Dreamy, slow, emotional melody — higher register, sparse
    const melody = [784, 880, 1047, 880, 784, 659, 784, 880, 1047, 1319, 1047, 880, 784];
    melody.forEach((n, i) => {
      this.playNote(n, 1.2, 'sine', 0.13, i * 0.45);
    });
    // Soft low pad
    const pad = [196, 247, 294, 370, 294, 247];
    pad.forEach((n, i) => {
      this.playNote(n, 2.0, 'triangle', 0.05, i * 0.9);
    });
    // Bell-like highs
    const bells = [1568, 2093, 1568, 1319, 1568, 2093, 2637];
    bells.forEach((n, i) => {
      this.playNote(n, 0.8, 'sine', 0.06, i * 0.6 + 0.2);
    });
  }

  playEndMusic() {
    if (this.muted) return;
    const melody = [523, 659, 784, 659, 784, 880, 1047, 880, 784, 659, 523, 392, 523];
    melody.forEach((n, i) => {
      this.playNote(n, 0.5, 'sine', 0.2, i * 0.3);
    });
  }

  stopBgMusic() {
    this.bgPlaying = false;
    if (this.bgGain) {
      this.bgGain.gain.setValueAtTime(0, this.getCtx().currentTime);
    }
  }

  toggle() {
    this.muted = !this.muted;
    if (this.muted) this.stopBgMusic();
    else this.startBgMusic();
    return this.muted;
  }

  isMuted() { return this.muted; }
}
