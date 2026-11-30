// Procedural sound: every effect is synthesized with WebAudio, so the game
// ships no audio files and makes no network requests. The context is created
// on the first user gesture, as browsers require.
let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.4;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.4;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

/** A dull knock, scaled by impact strength 0..1. */
export function playThud(strength) {
  if (strength < 0.12) return;
  tone(90 + strength * 40, 0.09, 'sine', Math.min(0.5, 0.15 + strength * 0.4), 55);
  noise(0.06, Math.min(0.25, strength * 0.25), 900);
}

/** UI click. */
export function playClick() {
  tone(660, 0.05, 'triangle', 0.18, 440);
}

/** Pop when a part is spawned. */
export function playPop() {
  tone(320, 0.08, 'sine', 0.22, 640);
}

/** Explosion: deep boom plus noise. */
export function playBoom() {
  tone(70, 0.5, 'sine', 0.6, 28);
  noise(0.45, 0.5, 500);
}

/** Little two-note chime for a goal. */
export function playChime() {
  tone(523, 0.14, 'sine', 0.25);
  setTimeout(() => tone(784, 0.22, 'sine', 0.25), 110);
}

/** Soft tick for a spring launch. */
export function playSpring() {
  tone(240, 0.12, 'square', 0.12, 720);
}

/** Pinball blip: pitch climbs with the combo step (pentatonic-ish). */
export function playBumper(step) {
  const s = Math.min(Math.max(step, 1), 8);
  tone(440 * Math.pow(2, (s - 1) * 2 / 12), 0.09, 'triangle', 0.22, 660 * Math.pow(2, (s - 1) * 2 / 12));
}
