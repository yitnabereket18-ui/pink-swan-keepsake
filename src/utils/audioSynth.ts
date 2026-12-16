// Soft romantic harp/music-box serenade synthesizer for the sample voice-card preview
// when the user hasn't yet recorded or uploaded their personal voice mail.

const MELODY_NOTES_HZ = [
  523.25, 659.25, 783.99, 987.77, // Cmaj7 arpeggio
  880.0, 783.99, 659.25, 523.25,
  440.0, 523.25, 659.25, 783.99,  // Am7
  659.25, 587.33, 523.25, 493.88,
  349.23, 440.0, 523.25, 659.25,  // Fmaj7
  587.33, 523.25, 493.88, 392.0,  // G6
];

export class RomanticChimePlayer {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private startTime = 0;
  private duration = 18;
  private onTick?: (elapsed: number) => void;
  private onEnd?: () => void;

  start(durationSec: number, onTick: (elapsed: number) => void, onEnd: () => void) {
    this.stop();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.duration = durationSec;
    this.onTick = onTick;
    this.onEnd = onEnd;
    this.startTime = performance.now();

    const stepMs = 700;
    let idx = 0;

    const playNote = (freq: number) => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    };

    playNote(MELODY_NOTES_HZ[idx % MELODY_NOTES_HZ.length]);
    idx += 1;

    this.timer = window.setInterval(() => {
      const elapsed = (performance.now() - this.startTime) / 1000;
      if (elapsed >= this.duration) {
        this.stop();
        this.onEnd?.();
        return;
      }
      this.onTick?.(elapsed);
      if (Math.floor((elapsed * 1000) / stepMs) >= idx) {
        playNote(MELODY_NOTES_HZ[idx % MELODY_NOTES_HZ.length]);
        idx += 1;
      }
    }, 150);
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
