// Stellar Drift — the game's only source of randomness.
// A small seeded generator (mulberry32) so a screenshot run with ?seed=N
// always builds the same system and plays the same way. Normal play seeds
// from the clock. Visual-only flicker in render.js still uses Math.random.
let state = 1;

export function setSeed(seed) {
  state = (seed >>> 0) || 1;
}

export function seedFromClock() {
  setSeed((Date.now() % 2147483647) || 1);
}

/** Next pseudo-random number in [0, 1). */
export function next() {
  state = (state + 0x6D2B79F5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Random number in [a, b). */
export function rand(a, b) {
  return a + next() * (b - a);
}

/** Random integer in [a, b] (both ends included). */
export function randInt(a, b) {
  return Math.floor(rand(a, b + 1));
}

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function angTo(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

/** Shortest signed turn from angle a to angle b, in (-PI, PI]. */
export function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
