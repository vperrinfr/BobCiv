/**
 * Civilization II Procedural WebAudio Retro Synthesizer
 * Zero external files, 100% pure synthesized retro sound effects.
 */

class RetroAudioSystem {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
  }

  playTone(freq, type, duration, gainStart = 0.15, gainEnd = 0.001) {
    if (this.isMuted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      gain.gain.setValueAtTime(gainStart, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(gainEnd, this.ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      // AudioContext could be blocked by browser policy until first click
    }
  }

  // UI Click
  playClick() {
    this.playTone(480, 'triangle', 0.05, 0.1);
  }

  // Coin Clink
  playCoin() {
    if (this.isMuted) return;
    this.playTone(987.77, 'sine', 0.08, 0.12);
    setTimeout(() => this.playTone(1318.51, 'sine', 0.15, 0.15), 60);
  }

  // Sword Clash Combat
  playSwordClash() {
    if (this.isMuted) return;
    this.playTone(220, 'sawtooth', 0.12, 0.2);
    this.playTone(110, 'square', 0.18, 0.25);
  }

  // Arrow Shoot
  playArrow() {
    if (this.isMuted) return;
    this.playTone(600, 'sine', 0.1, 0.15);
  }

  // Discovery Chime (Science)
  playDiscover() {
    if (this.isMuted) return;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 'sine', 0.25, 0.12), idx * 90);
    });
  }

  // Fanfare (City Founded / Wonder / Victory)
  playFanfare() {
    if (this.isMuted) return;
    const notes = [392.00, 523.25, 659.25, 783.99]; // G4, C5, E5, G5
    notes.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 'triangle', 0.35, 0.2), idx * 120);
    });
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }
}

const AudioSys = new RetroAudioSystem();
