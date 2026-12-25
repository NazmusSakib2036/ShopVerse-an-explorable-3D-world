/**
 * Lightweight procedural ambient soundscape using Web Audio API.
 * Produces a soft, warm open-plaza harmonic pad with zero external asset stall.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscNodes: OscillatorNode[] = [];
  private playing = false;

  private ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;

    this.masterGain.connect(filter);
    filter.connect(this.ctx.destination);

    // Warm C-major 9th ambient chord (very quiet background atmosphere)
    const freqs = [130.81, 196.0, 246.94, 293.66];
    this.oscNodes = freqs.map((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      gain.gain.value = idx === 0 ? 0.14 : 0.06;
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start();
      return osc;
    });
  }

  setMuted(muted: boolean) {
    if (typeof window === 'undefined') return;
    if (muted) {
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
      }
      this.playing = false;
      return;
    }

    this.ensureContext();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.4);
    this.playing = true;
  }

  isPlaying() {
    return this.playing;
  }

  dispose() {
    this.oscNodes.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore
      }
    });
    this.oscNodes = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.playing = false;
  }
}

export const ambientAudio = new AmbientAudioEngine();
