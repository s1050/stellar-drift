// Stellar Drift — the simulation: the Kepler-442 system, the ship, and the
// rules of surveying, mining, docking and winning or losing.
// One clear job: step the world forward. It never touches the DOM itself:
// sound goes through `fx`, screens and panels through `ui`, both wired by
// main.js — so this module also runs headless in Node for self-tests.
import { WORLD, TAU, STAR, PLANET_DEFS, SHIP, SCAN, ECONOMY, DOCK } from './config.js';
import { rand, clamp, dist, angTo, setSeed, seedFromClock, next } from './random.js';

// All mutable state in one object, so render, input and shots read the same game.
export const G = {
  planets: [],
  asteroids: [],
  particles: [],
  stars: [],
  station: null,
  ship: null,
  cam: { x: 0, y: 0 },
  gameState: 'menu', // menu | playing | paused | won | lost
  score: 0,
  credits: ECONOMY.startCredits,
  cargo: 0,
  delivered: 0,
  surveyedCount: 0,
  waypoint: null,
  scanTarget: null,
  scanProgress: 0,
  elapsed: 0,
  strandedTimer: 0,
  shake: 0,
  // Seconds of impact immunity left. One graze at speed is one hit, not
  // one per frame: without this, a ship touching a planet at >120 speed
  // takes 9 hull every frame (540/s) and dies in a fifth of a second.
  invuln: 0,
  W: 1280,
  H: 720,
};

const silentFx = { toast() {}, beep() {}, setThrustSound() {} };
const silentUi = {
  showDock() {}, hideDock() {}, showScan() {}, hideScan() {},
  updateObjectives() {}, updateHUD() {}, endGame() {}, addLog() {},
};
let fx = silentFx;
let ui = silentUi;

/** Wire the sound and screen handlers (main.js passes the real ones). */
export function initWorld(hooks) {
  if (hooks.fx) fx = hooks.fx;
  if (hooks.ui) ui = hooks.ui;
}

export function setViewport(w, h) {
  G.W = w;
  G.H = h;
}

function buildWorld() {
  G.planets = PLANET_DEFS.map((d) => ({
    ...d, x: 0, y: 0, surveyed: false, surveyP: 0,
    craters: Array.from({ length: 7 }, () => ({ a: rand(0, TAU), r: rand(0.15, 0.8), s: rand(6, 18) })),
  }));
  G.asteroids = [];
  for (let i = 0; i < 90; i++) {
    const belt = next() < 0.55;
    const a = rand(0, TAU);
    const r = belt ? rand(1350, 1750) : rand(350, 2000);
    G.asteroids.push({
      x: STAR.x + Math.cos(a) * r, y: STAR.y + Math.sin(a) * r,
      radius: rand(10, 26), minerals: Math.floor(rand(4, 12)),
      vx: rand(-6, 6), vy: rand(-6, 6), rot: rand(0, TAU), vr: rand(-0.01, 0.01),
      shade: rand(0.5, 1),
    });
  }
  G.station = { x: STAR.x + 420, y: STAR.y - 260, radius: DOCK.radius, angle: 0 };
  G.stars = [];
  for (let i = 0; i < 260; i++) {
    G.stars.push({ x: rand(0, WORLD), y: rand(0, WORLD), s: rand(0.5, 2.2), tw: rand(0, TAU), layer: Math.floor(rand(0, 3)) });
  }
}

/** Fresh run. Pass a seed for a deterministic system (screenshots); omit it for a new random one. */
export function resetGame(seed) {
  if (seed === undefined) seedFromClock();
  else setSeed(seed);
  buildWorld();
  G.ship = {
    x: G.station.x + 120, y: G.station.y + 80, vx: 0, vy: 0,
    angle: -Math.PI / 2, fuel: 100, hull: 100, thrusting: false,
  };
  G.cam = { x: G.ship.x - G.W / 2, y: G.ship.y - G.H / 2 };
  G.gameState = 'menu';
  G.score = 0;
  G.credits = ECONOMY.startCredits;
  G.cargo = 0;
  G.delivered = 0;
  G.surveyedCount = 0;
  G.waypoint = null;
  G.scanTarget = null;
  G.scanProgress = 0;
  G.elapsed = 0;
  G.strandedTimer = 0;
  G.shake = 0;
  G.invuln = 0;
  G._docked = false;
  G.particles = [];
  ui.hideDock();
  ui.updateObjectives();
}

export function computeScore() {
  const timeBonus = Math.max(0, 3600 - Math.floor(G.elapsed));
  return G.credits + G.delivered * 2 + G.surveyedCount * ECONOMY.surveyScore + Math.floor(timeBonus / 10);
}

function spawnSparkle(x, y, color) {
  for (let i = 0; i < 14; i++) {
    const a = rand(0, TAU);
    G.particles.push({
      x, y, vx: Math.cos(a) * rand(30, 130), vy: Math.sin(a) * rand(30, 130),
      life: rand(0.3, 0.8), max: 0.8, size: rand(1.5, 3), color,
    });
  }
}

function finish(won, reason) {
  if (G.gameState === 'won' || G.gameState === 'lost') return;
  G.gameState = won ? 'won' : 'lost';
  fx.setThrustSound(false);
  G.score = computeScore();
  ui.hideDock();
  ui.endGame(won, reason);
}

/** Docked trade actions, called from the dock panel. */
export function sellCargo() {
  if (G.cargo <= 0) return;
  const gain = G.cargo * ECONOMY.sellPrice;
  G.credits += gain;
  G.delivered += G.cargo;
  fx.toast(`💰 Sold ${G.cargo} minerals for ${gain} credits (delivered ${G.delivered}/60)`);
  ui.addLog(`Sold ${G.cargo} minerals — ${gain} credits (delivered ${G.delivered}/60)`);
  G.cargo = 0;
  G.score = computeScore();
  fx.beep(784, 0.15, 'sine', 0.12);
  ui.updateObjectives();
}

export function refuel() {
  if (G.credits < ECONOMY.refuelPrice || G.ship.fuel >= 99) return;
  G.credits -= ECONOMY.refuelPrice;
  G.ship.fuel = 100;
  fx.toast('⛽ Tanks full — fly safe');
  fx.beep(523, 0.15, 'sine', 0.12);
}

export function repair() {
  if (G.credits < ECONOMY.repairPrice || G.ship.hull >= 99) return;
  G.credits -= ECONOMY.repairPrice;
  G.ship.hull = 100;
  fx.toast('🛡️ Hull repaired to 100%');
  fx.beep(523, 0.15, 'sine', 0.12);
}

export function undock() {
  ui.hideDock();
  G.ship.x = G.station.x + 130;
  G.ship.y = G.station.y + 90;
  G.ship.vx = 40;
  G.ship.vy = 20;
  fx.toast('🚀 Undocked — good hunting');
}

/**
 * One simulation step. `input` is { left, right, thrust, brake, mine } —
 * the keyboard in real play, the autopilot in a screenshot run.
 */
export function update(dt, input) {
  const ship = G.ship;
  G.elapsed += dt;
  if (G.invuln > 0) G.invuln -= dt;

  // planets orbit the star
  for (const p of G.planets) {
    p.angle += p.speed * dt;
    p.x = STAR.x + Math.cos(p.angle) * p.orbit;
    p.y = STAR.y + Math.sin(p.angle) * p.orbit;
  }
  G.station.angle += dt * 0.2;
  for (const a of G.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 60) a.vx = Math.abs(a.vx);
    if (a.x > WORLD - 60) a.vx = -Math.abs(a.vx);
    if (a.y < 60) a.vy = Math.abs(a.vy);
    if (a.y > WORLD - 60) a.vy = -Math.abs(a.vy);
  }

  // steering + thrust
  const turn = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  ship.angle += turn * SHIP.turnRate * dt;
  const wantThrust = input.thrust && ship.fuel > 0;
  ship.thrusting = !!wantThrust;
  if (wantThrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    if (next() < 0.7) {
      G.particles.push({
        x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14,
        vx: -Math.cos(ship.angle) * 90 + rand(-25, 25), vy: -Math.sin(ship.angle) * 90 + rand(-25, 25),
        life: rand(0.25, 0.5), max: 0.5, size: rand(1.5, 3.5), color: '#fbbf24',
      });
    }
  }
  fx.setThrustSound(ship.thrusting);
  if (input.brake) {
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
  }

  // gentle gravity from star + planets
  const grav = (gx, gy, mass, range) => {
    const d = dist(ship.x, ship.y, gx, gy);
    if (d < range && d > 30) {
      const f = mass / (d * d) * 9000;
      ship.vx += (gx - ship.x) / d * f * dt;
      ship.vy += (gy - ship.y) / d * f * dt;
    }
  };
  grav(STAR.x, STAR.y, 60, 700);
  for (const p of G.planets) grav(p.x, p.y, p.radius * 0.06, p.radius + 260);

  // drag + speed cap + move
  ship.vx *= Math.pow(SHIP.drag, dt);
  ship.vy *= Math.pow(SHIP.drag, dt);
  const spd = Math.hypot(ship.vx, ship.vy);
  if (spd > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / spd;
    ship.vy *= SHIP.maxSpeed / spd;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = clamp(ship.x, 40, WORLD - 40);
  ship.y = clamp(ship.y, 40, WORLD - 40);

  // star heat: flying too close burns the hull
  if (dist(ship.x, ship.y, STAR.x, STAR.y) < STAR.radius + 60) {
    ship.hull -= 14 * dt;
    G.shake = Math.max(G.shake, 4);
    if (next() < 0.1) fx.toast('🔥 Too close to the star — pull away!');
  }

  // planet collisions
  for (const p of G.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < p.radius + 12) {
      const a = angTo(p.x, p.y, ship.x, ship.y);
      ship.x = p.x + Math.cos(a) * (p.radius + 12);
      ship.y = p.y + Math.sin(a) * (p.radius + 12);
      const vn = ship.vx * Math.cos(a) + ship.vy * Math.sin(a);
      if (vn < 0) {
        ship.vx -= 1.7 * vn * Math.cos(a);
        ship.vy -= 1.7 * vn * Math.sin(a);
      }
      if (spd > 120 && G.invuln <= 0) {
        ship.hull -= 9;
        G.invuln = 0.8;
        G.shake = 8;
        fx.beep(140, 0.25, 'square', 0.15);
        fx.toast('💥 Hull impact!');
      }
    }
  }

  // asteroid collisions + mining
  G.scanTarget = null;
  const mining = input.mine;
  for (const a of G.asteroids) {
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.radius + 12 && spd > 140) {
      if (G.invuln <= 0) {
        ship.hull -= 5;
        G.invuln = 0.8;
        G.shake = 6;
        fx.beep(120, 0.2, 'square', 0.12);
        fx.toast('☄️ Asteroid strike!');
      }
      const ang = angTo(a.x, a.y, ship.x, ship.y);
      ship.vx += Math.cos(ang) * 90;
      ship.vy += Math.sin(ang) * 90;
      a.vx -= Math.cos(ang) * 40;
      a.vy -= Math.sin(ang) * 40;
      // Push the ship clear of the rock, or the same impact is counted
      // again on the next frame (planets already do this).
      ship.x = a.x + Math.cos(ang) * (a.radius + 13);
      ship.y = a.y + Math.sin(ang) * (a.radius + 13);
    }
    if (a.minerals > 0 && d < SCAN.mineRange && mining) {
      G.scanTarget = { kind: 'mine', label: `Mining asteroid… ${a.minerals} left`, ref: a };
      G.scanProgress += dt / SCAN.mineSeconds;
      if (G.scanProgress >= 1) {
        G.scanProgress = 0;
        a.minerals--;
        G.cargo++;
        G.score += ECONOMY.mineScore;
        fx.beep(880, 0.12, 'sine', 0.1);
        spawnSparkle(a.x, a.y, '#fbbf24');
        if (a.minerals === 0) {
          fx.toast('💎 Asteroid depleted — find another rock');
          ui.addLog('Asteroid depleted — its minerals are aboard');
        }
      }
    }
  }

  // planet surveying
  for (const p of G.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (!p.surveyed && d < p.radius + SCAN.surveyRange && mining) {
      G.scanTarget = { kind: 'survey', label: `Surveying ${p.name}… ${Math.round(p.surveyP * 100)}%`, ref: p };
      p.surveyP += dt / SCAN.surveySeconds;
      G.scanProgress = p.surveyP;
      if (p.surveyP >= 1) {
        p.surveyed = true;
        G.surveyedCount++;
        G.score += ECONOMY.surveyScore;
        G.credits += ECONOMY.surveyBonus;
        fx.beep(523, 0.15, 'sine', 0.12);
        setTimeout(() => fx.beep(784, 0.2, 'sine', 0.12), 140);
        fx.toast(`🪐 ${p.name} surveyed! +${ECONOMY.surveyBonus} credits  (${G.surveyedCount}/6)`);
        ui.addLog(`Surveyed ${p.name} — ${p.desc}`);
        spawnSparkle(p.x, p.y, '#c4b5fd');
        ui.updateObjectives();
      }
    }
  }

  // scan bar UI
  if (G.scanTarget) {
    ui.showScan(G.scanTarget.label, clamp(G.scanProgress, 0, 1));
  } else {
    ui.hideScan();
    if (!mining) G.scanProgress = 0;
  }

  // docking
  const dockD = dist(ship.x, ship.y, G.station.x, G.station.y);
  if (dockD < G.station.radius + DOCK.range && spd < DOCK.maxDockSpeed && G.gameState === 'playing') {
    ui.showDock(G.cargo);
    // mission complete?
    if (G.surveyedCount >= 6 && G.delivered >= ECONOMY.cargoGoal) {
      ui.addLog('Mission complete — Kepler system charted');
      finish(true);
      return;
    }
    if (!G._docked) {
      G._docked = true;
      fx.beep(440, 0.15, 'sine', 0.1);
      fx.toast('🛰️ Docked at Kepler Station');
      ui.addLog('Docked at Kepler Station');
    }
  } else {
    G._docked = false;
    ui.hideDock();
  }

  // stranded: out of fuel, barely moving, far from station
  if (ship.fuel <= 0 && dockD > G.station.radius + 200 && spd < 25) {
    G.strandedTimer += dt;
    if (G.strandedTimer > 1) fx.toast('⚠️ Out of fuel! Drifting…', 1200);
    if (G.strandedTimer > 6) {
      finish(false, 'You ran out of fuel and drifted into the dark.');
      return;
    }
  } else {
    G.strandedTimer = 0;
  }

  if (ship.hull <= 0) {
    finish(false, 'Your hull gave out among the asteroids.');
    return;
  }
  if (ship.fuel <= 0 && ship.thrusting) fx.toast('⛽ Fuel empty — find the station or mine ice');

  // particles
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) G.particles.splice(i, 1);
  }

  // camera follows ship
  G.cam.x += (clamp(ship.x - G.W / 2, 0, WORLD - G.W) - G.cam.x) * Math.min(1, 5 * dt);
  G.cam.y += (clamp(ship.y - G.H / 2, 0, WORLD - G.H) - G.cam.y) * Math.min(1, 5 * dt);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - 30 * dt);
  G.score = computeScore();
  ui.updateHUD();
}
