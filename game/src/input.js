// Stellar Drift — keyboard and mouse. One clear job: turn raw browser
// events into the small input object the simulation reads each step:
// { left, right, thrust, brake, mine }. Mouse clicks set a waypoint in
// world coordinates; the game loop reads it, the renderer draws it.
const keys = {};

let waypointSetter = null;
let camGetter = null;

/**
 * Start listening. `canvas` is the game canvas, `getCam` returns the live
 * camera { x, y }, and `onWaypoint(x, y)` receives world coordinates.
 */
export function attachInput(canvas, getCam, onWaypoint) {
  camGetter = getCam;
  waypointSetter = onWaypoint;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    if (typeof keyAction === 'function') keyAction(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (!camGetter || !waypointSetter) return;
    const cam = camGetter();
    waypointSetter(e.clientX + cam.x, e.clientY + cam.y);
  });
}

// main.js assigns this: single-key actions (pause, mute, restart).
export let keyAction = null;
export function setKeyAction(fn) {
  keyAction = fn;
}

export function readInput() {
  return {
    left: !!(keys.a || keys.arrowleft),
    right: !!(keys.d || keys.arrowright),
    thrust: !!(keys.w || keys.arrowup),
    brake: !!(keys.s || keys.arrowdown),
    mine: !!keys.e,
  };
}

export function clearKeys() {
  for (const k of Object.keys(keys)) keys[k] = false;
}
