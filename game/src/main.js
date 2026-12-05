// Stellar Drift — boot and the main loop. One clear job: wire the modules
// together (world + render + input + ui + audio + shots) and run the game.
// Opens ?shot=start|play|end&seed=N for the screenshot scenes in shots.js;
// without it, the game opens on its title screen as usual.
import { G, initWorld, resetGame, update, setViewport, sellCargo, refuel, repair, undock } from './world.js';
import { STAR } from './config.js';
import { drawWorld, drawMinimap } from './render.js';
import { attachInput, readInput, setKeyAction, clearKeys } from './input.js';
import * as ui from './ui.js';
import * as audio from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  setViewport(w, h);
}
window.addEventListener('resize', resize);
resize();

initWorld({
  fx: {
    toast: (msg, ms) => ui.toast(msg, ms),
    beep: (f, d, t, v) => audio.beep(f, d, t, v),
    setThrustSound: (on) => audio.setThrustSound(on),
  },
  ui: {
    showDock: () => ui.showDock(G),
    hideDock: () => ui.hideDock(),
    showScan: (label, p) => ui.showScan(label, p),
    hideScan: () => ui.hideScan(),
    updateObjectives: () => ui.updateObjectives(G),
    updateHUD: () => ui.updateHUD(G),
    endGame: (won, reason) => ui.showEnd(G, won, reason),
    addLog: (text) => ui.addLog(text, G.elapsed),
  },
});

attachInput(canvas, () => G.cam, (x, y) => {
  if (G.gameState !== 'playing') return;
  audio.initAudio();
  G.waypoint = { x, y };
  audio.beep(660, 0.08, 'sine', 0.08);
});

setKeyAction((key) => {
  if (key === 'p' && (G.gameState === 'playing' || G.gameState === 'paused')) {
    G.gameState = G.gameState === 'playing' ? 'paused' : 'playing';
    ui.toast(G.gameState === 'paused' ? '⏸ Paused — press P to resume' : '▶ Resumed');
  }
  if (key === 'm') {
    const muted = audio.toggleMute();
    ui.toast(muted ? '🔇 Sound muted' : '🔊 Sound on');
  }
  if (key === 'r' && G.gameState !== 'menu') startGame();
});

document.getElementById('btnSell').addEventListener('click', () => {
  sellCargo();
  ui.showDock(G);
});
document.getElementById('btnFuel').addEventListener('click', () => {
  refuel();
  ui.showDock(G);
});
document.getElementById('btnRepair').addEventListener('click', () => {
  repair();
  ui.showDock(G);
});
document.getElementById('btnUndock').addEventListener('click', () => undock());
document.getElementById('btnStart').addEventListener('click', startGame);
document.getElementById('btnAgain').addEventListener('click', startGame);
document.getElementById('btnMenu').addEventListener('click', () => {
  resetGame();
  ui.clearLog();
  ui.showStart();
});

function startGame() {
  resetGame();
  clearKeys();
  ui.clearLog();
  ui.addLog('Mission start — survey 6 planets, deliver 60 minerals', 0);
  G.gameState = 'playing';
  ui.hideEnd();
  document.getElementById('startScreen').classList.add('hidden');
  audio.initAudio();
  ui.toast('🚀 Mission start — survey 6 planets, deliver 60 minerals!');
}

// ---------- screenshot scenes (?shot=start|play|end&seed=N) ----------
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = params.get('seed') === null ? undefined : Number(params.get('seed')) || 1;

if (shot) {
  const staged = stageShot(shot, seed);
  if (staged.screen === 'menu') ui.showStart();
  else ui.hideEnd();
  if (staged.screen === 'won' || staged.screen === 'lost') {
    // endGame already showed the end screen through the ui hook.
  } else {
    document.getElementById('startScreen').classList.add('hidden');
  }
} else {
  resetGame();
}

// ---------- main loop ----------
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (G.gameState === 'playing') update(dt, readInput());
  else if (G.gameState === 'menu') {
    G.elapsed += dt;
    for (const p of G.planets) {
      p.angle += p.speed * dt;
      p.x = STAR.x + Math.cos(p.angle) * p.orbit;
      p.y = STAR.y + Math.sin(p.angle) * p.orbit;
    }
  }
  drawWorld(ctx, G, G.elapsed);
  drawMinimap(mctx, G);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Read-only handle for automated self-tests (does not affect play).
// Lets a test harness inspect state, warp the ship and set progress counters.
window.__stellarDrift = {
  state: () => G.gameState,
  ship: () => G.ship,
  planets: () => G.planets,
  asteroids: () => G.asteroids,
  station: () => G.station,
  get cargo() { return G.cargo; },
  get delivered() { return G.delivered; },
  get surveyed() { return G.surveyedCount; },
  get credits() { return G.credits; },
  debug: {
    warp(x, y) { G.ship.x = x; G.ship.y = y; G.ship.vx = 0; G.ship.vy = 0; },
    setCargo(n) { G.cargo = n; },
    setDelivered(n) { G.delivered = n; },
    setSurveyed(n) {
      G.surveyedCount = n;
      G.planets.forEach((p) => { p.surveyed = true; p.surveyP = 1; });
    },
    setFuel(n) { G.ship.fuel = n; },
    setHull(n) { G.ship.hull = n; },
  },
};
