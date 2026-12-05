// Stellar Drift — all sound is synthesized with WebAudio, no audio files.
// The game loads nothing over the network, so its bleeps, thrust hum and
// survey chimes are oscillators built here.
let audioCtx = null;
let muted = false;
let thrustGain = null;
let thrustOsc = null;

export function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    thrustOsc = audioCtx.createOscillator();
    thrustGain = audioCtx.createGain();
    thrustOsc.type = 'sawtooth';
    thrustOsc.frequency.value = 55;
    thrustGain.gain.value = 0;
    const filt = audioCtx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 320;
    thrustOsc.connect(filt);
    filt.connect(thrustGain);
    thrustGain.connect(audioCtx.destination);
    thrustOsc.start();
  } catch (e) {
    audioCtx = null;
  }
}

/** A short one-shot tone. */
export function beep(freq, dur, type, vol) {
  if (!audioCtx || muted) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.12, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start();
  o.stop(audioCtx.currentTime + dur);
}

/** The continuous engine hum while thrusting. */
export function setThrustSound(on) {
  if (!audioCtx || !thrustGain) return;
  thrustGain.gain.setTargetAtTime(on && !muted ? 0.05 : 0, audioCtx.currentTime, 0.08);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
