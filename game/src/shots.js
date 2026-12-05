// Stellar Drift — the screenshot scenes behind ?shot=start|play|end.
// Each one plays the real rules forward from a fresh world for a fixed
// time, steered by a simple autopilot (turn toward the target, thrust when
// lined up, brake close in, hold E to survey or mine, refuel at the
// station), so the frame is what a real game looks like and the same seed
// always gives the same frame. No cheats: the autopilot only presses the
// same buttons a player can.
import { STEP, STAR } from './config.js';
import { G, resetGame, update, sellCargo, refuel, repair } from './world.js';
import { dist, angTo, angDiff } from './random.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Where the autopilot wants to go next, and why. */
let committed = null;

/** Forget the committed target (the world was reset; its objects are new). */
export function resetAutopilot() {
  committed = null;
}

function pickTarget() {
  const ship = G.ship;
  // Head home with a reserve that grows with the distance home. The tank
  // only holds ~19s of full thrust, and the system is 4200px wide, so a
  // late return strands the ship just short of the dock — but the return
  // is mostly coasting (drag is tiny), so the reserve is small: a few
  // seconds of burn plus a little per hundred pixels. An earlier, larger
  // reserve made the ship turn back from every far planet before it
  // arrived, burning whole tanks on empty round trips.
  const dockD = dist(ship.x, ship.y, G.station.x, G.station.y);
  if (ship.fuel < 18 + dockD / 120) return { x: G.station.x, y: G.station.y, kind: 'station' };
  // Commit to one world at a time. Re-picking the nearest planet every
  // frame flip-flops between two orbiting worlds and burns the tank on
  // U-turns without ever arriving. The commitment is the world object
  // itself; the coordinates are re-read live every frame, or the ship
  // would chase where the planet was when it was picked.
  if (committed) {
    if (committed.kind === 'planet' && !committed.ref.surveyed) {
      return { x: committed.ref.x, y: committed.ref.y, kind: 'planet', ref: committed.ref };
    }
    if (committed.kind === 'asteroid' && committed.ref.minerals > 0) {
      return { x: committed.ref.x, y: committed.ref.y, kind: 'asteroid', ref: committed.ref };
    }
    committed = null;
  }
  let best = null;
  let bestD = Infinity;
  for (const p of G.planets) {
    if (p.surveyed) continue;
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = { x: p.x, y: p.y, kind: 'planet', ref: p };
    }
  }
  if (best) {
    committed = best;
    return best;
  }
  if (G.cargo + G.delivered >= 60) return { x: G.station.x, y: G.station.y, kind: 'station' };
  for (const a of G.asteroids) {
    if (a.minerals <= 0) continue;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < bestD) {
      bestD = d;
      best = { x: a.x, y: a.y, kind: 'asteroid', ref: a };
    }
  }
  if (best) {
    committed = best;
    return best;
  }
  return { x: G.station.x, y: G.station.y, kind: 'station' };
}

/** One step of autopilot input for the current world state. */
export function autopilot() {
  const ship = G.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  let target = pickTarget();

  // Lead a moving planet: aim where it will be when we arrive, from its
  // orbital velocity, instead of chasing where it was.
  let aimX = target.x;
  let aimY = target.y;
  if (target.kind === 'planet') {
    const p = target.ref;
    const pvx = -Math.sin(p.angle) * p.orbit * p.speed;
    const pvy = Math.cos(p.angle) * p.orbit * p.speed;
    const tta = dist(ship.x, ship.y, p.x, p.y) / 260;
    aimX = p.x + pvx * tta;
    aimY = p.y + pvy * tta;
  }

  // Keep clear of the star: only when the ship's current course would
  // actually carry it within 300px of the star (or it is already drifting
  // within 300px). A plain distance check would ban the whole area around
  // the station — Kepler Station itself sits 590px from the star, and the
  // ship has to fly there to dock. On a dangerous course, steer around on
  // a tangent, taking the side closer to where the ship wants to go.
  const toStarX = STAR.x - ship.x;
  const toStarY = STAR.y - ship.y;
  const starD = Math.hypot(toStarX, toStarY);
  let starDanger = starD < 300;
  if (!starDanger && starD < 800 && speed > 20) {
    const vx = ship.vx / speed;
    const vy = ship.vy / speed;
    const along = toStarX * vx + toStarY * vy;
    if (along > 0) {
      const cross = Math.abs(toStarX * vy - toStarY * vx);
      starDanger = cross < 300;
    }
  }
  if (starDanger) {
    const toStar = angTo(ship.x, ship.y, STAR.x, STAR.y);
    const goalDir = angTo(ship.x, ship.y, aimX, aimY);
    const t1 = toStar + Math.PI / 2;
    const t2 = toStar - Math.PI / 2;
    const tangent = Math.abs(angDiff(t1, goalDir)) < Math.abs(angDiff(t2, goalDir)) ? t1 : t2;
    aimX = ship.x + Math.cos(tangent) * 500;
    aimY = ship.y + Math.sin(tangent) * 500;
    target = { x: aimX, y: aimY, kind: 'flee' };
  }

  const d = dist(ship.x, ship.y, aimX, aimY);
  const dTarget = dist(ship.x, ship.y, target.x, target.y);
  // In mining/survey range, creep with the target instead of stopping:
  // the planet drifts on its orbit, and a stopped ship is out of survey
  // range before the 2.6s scan finishes.
  const inMineRange = (target.kind === 'planet' && dTarget < target.ref.radius + 70) ||
    (target.kind === 'asteroid' && dTarget < 90);
  // Arrive, don't overshoot: the speed we want falls as we close in.
  let wantSpeed = target.kind === 'station' || target.kind === 'flee'
    ? Math.min(160, 30 + d / 4)
    : Math.min(260, 40 + d / 2);
  if (inMineRange) wantSpeed = 25;
  // The asteroid belt (roughly 1350–1750 from the star) only hurts above
  // 140 speed, so cross it slowly: a bump at low speed costs nothing,
  // and the ship stops burning its hull — and its repair credits — on
  // the way to the outer planets.
  const starDist = dist(ship.x, ship.y, STAR.x, STAR.y);
  if (starDist > 1100 && starDist < 2000) wantSpeed = Math.min(wantSpeed, 130);
  // Velocity matching: steer toward the velocity we want, not just the
  // point we want. The correction vector says which way to push; the ship
  // turns its nose onto it and burns only while the correction is big.
  // That stops the old pursuit controller's waste — thrusting at a target
  // while already sliding past it at full speed.
  const desVx = d > 0.01 ? ((aimX - ship.x) / d) * wantSpeed : 0;
  const desVy = d > 0.01 ? ((aimY - ship.y) / d) * wantSpeed : 0;
  const steerX = desVx - ship.vx;
  const steerY = desVy - ship.vy;
  const steerMag = Math.hypot(steerX, steerY);
  const steerAngle = Math.atan2(steerY, steerX);
  const diff = angDiff(ship.angle, steerAngle);
  const input = {
    left: diff < -0.12,
    right: diff > 0.12,
    thrust: Math.abs(diff) < 0.3 && steerMag > 20,
    // Kill excess speed for free with the brake while turning onto the
    // correction, instead of burning fuel thrusting backwards.
    brake: steerMag > 20 && speed > wantSpeed + 30 && Math.abs(diff) > 1.0,
    mine: inMineRange,
  };
  if (target.kind === 'station' && dTarget < 130) {
    // Final approach: creep into the dock ring (it needs < 60 speed, and
    // cutting thrust entirely strands the ship just outside it).
    input.brake = speed > 55;
    input.thrust = speed < 25 && Math.abs(angDiff(ship.angle, angTo(ship.x, ship.y, target.x, target.y))) < 0.3;
  }
  return input;
}

/** Docked housekeeping the autopilot does in place of the dock buttons. */
function dockUpkeep() {
  const dockD = dist(G.ship.x, G.ship.y, G.station.x, G.station.y);
  const speed = Math.hypot(G.ship.vx, G.ship.vy);
  if (dockD >= G.station.radius + 70 || speed >= 60) return;
  if (G.cargo > 0) sellCargo();
  if (G.ship.fuel < 60 && G.credits >= 20) refuel();
  if (G.ship.hull < 70 && G.credits >= 15) repair();
}

/**
 * Set the world to the named scene (start, play or end; any other name is
 * start) from a fresh seeded system, and return the screen to show over it.
 */
export function stageShot(name, seed) {
  resetGame(seed);
  committed = null;
  if (name !== 'play' && name !== 'end') {
    G.gameState = 'playing';
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) {
      update(SAMPLE, { left: false, right: false, thrust: false, brake: false, mine: false });
    }
    G.gameState = 'menu';
    return { screen: 'menu' };
  }
  G.gameState = 'playing';
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    update(SAMPLE, autopilot());
    dockUpkeep();
    if (G.gameState === 'won' || G.gameState === 'lost') break;
  }
  return { screen: G.gameState };
}
