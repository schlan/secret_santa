// Tiny synthesized sound effects (Web Audio) so the game has sound without any audio files.
// Usage: sfx('jump'). Audio is unlocked on the first user tap (see main.ts).

export type Sfx =
  | 'tap' | 'jump' | 'flap' | 'coin' | 'good' | 'bad' | 'hit' | 'win' | 'lose' | 'pop' | 'whoosh' | 'meow' | 'woof';

let ctx: AudioContext | null = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function setMuted(m: boolean) { muted = m; }
export function isMuted() { return muted; }

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, slideTo?: number, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export function sfx(name: Sfx) {
  switch (name) {
    case 'tap': tone(660, 0.06, 'triangle', 0.12); break;
    case 'jump': tone(300, 0.18, 'square', 0.08, 700); break;
    case 'flap': tone(420, 0.1, 'triangle', 0.12, 620); break;
    case 'coin': tone(988, 0.08, 'square', 0.08); tone(1319, 0.2, 'square', 0.08, undefined, 0.08); break;
    case 'good': tone(523, 0.1, 'triangle', 0.15); tone(784, 0.18, 'triangle', 0.15, undefined, 0.09); break;
    case 'bad': tone(220, 0.25, 'sawtooth', 0.1, 140); break;
    case 'hit': tone(150, 0.2, 'square', 0.15, 60); break;
    case 'pop': tone(800, 0.07, 'sine', 0.2, 300); break;
    case 'whoosh': tone(200, 0.25, 'sine', 0.1, 900); break;
    case 'meow': tone(700, 0.12, 'sawtooth', 0.06, 1000); tone(1000, 0.25, 'sawtooth', 0.06, 550, 0.12); break;
    case 'woof': tone(180, 0.08, 'sawtooth', 0.15, 120); tone(170, 0.12, 'sawtooth', 0.15, 110, 0.12); break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.15, undefined, i * 0.12));
      break;
    case 'lose':
      [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.15, undefined, i * 0.18));
      break;
  }
}
