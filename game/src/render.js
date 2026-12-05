// Stellar Drift — everything the player sees: the starfield, the star,
// the six planets, the asteroid belt, Kepler Station, the ship, particles
// and the minimap. One clear job: draw one frame from the world state.
// It reads state, never changes it (the thrust flame and screen shake are
// the only Math.random left, both purely visual).
import { WORLD, TAU, STAR, PLANET_DEFS } from './config.js';
import { clamp } from './random.js';

/** Draw the main view. `elapsed` drives star twinkle. */
export function drawWorld(ctx, G, elapsed) {
  const { W, H } = G;
  const shx = G.shake ? (Math.random() * 2 - 1) * G.shake : 0;
  const shy = G.shake ? (Math.random() * 2 - 1) * G.shake : 0;
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  // parallax starfield
  for (const s of G.stars) {
    const px = ((s.x - G.cam.x * (0.15 + s.layer * 0.12)) % WORLD + WORLD) % WORLD;
    const py = ((s.y - G.cam.y * (0.15 + s.layer * 0.12)) % WORLD + WORLD) % WORLD;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 1.5 + s.tw));
    ctx.globalAlpha = tw * (0.35 + s.layer * 0.25);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(px, py, s.s, s.s);
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(-G.cam.x + shx, -G.cam.y + shy);

  // nebula blobs
  const nebs = [
    [900, 900, 420, 'rgba(124,58,237,0.10)'],
    [3200, 700, 520, 'rgba(14,165,233,0.09)'],
    [700, 3300, 460, 'rgba(245,158,11,0.07)'],
    [3400, 3400, 500, 'rgba(16,185,129,0.08)'],
  ];
  for (const [nx, ny, nr, col] of nebs) {
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, TAU);
    ctx.fill();
  }

  // waypoint
  if (G.waypoint) {
    ctx.strokeStyle = 'rgba(251,191,36,0.55)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(G.ship.x, G.ship.y);
    ctx.lineTo(G.waypoint.x, G.waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(G.waypoint.x, G.waypoint.y, 10, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(G.waypoint.x - 16, G.waypoint.y);
    ctx.lineTo(G.waypoint.x + 16, G.waypoint.y);
    ctx.moveTo(G.waypoint.x, G.waypoint.y - 16);
    ctx.lineTo(G.waypoint.x, G.waypoint.y + 16);
    ctx.stroke();
  }

  // star (sun)
  const sg = ctx.createRadialGradient(STAR.x, STAR.y, 10, STAR.x, STAR.y, STAR.radius + 90);
  sg.addColorStop(0, '#fef9c3');
  sg.addColorStop(0.35, '#fbbf24');
  sg.addColorStop(0.7, 'rgba(234,88,12,0.35)');
  sg.addColorStop(1, 'rgba(234,88,12,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, STAR.radius + 90, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, STAR.radius * 0.82, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, STAR.radius * 0.55, 0, TAU);
  ctx.fill();

  // orbit rings
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (const p of PLANET_DEFS) {
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, p.orbit, 0, TAU);
    ctx.stroke();
  }

  // planets
  for (const p of G.planets) {
    const g = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.1, p.x, p.y, p.radius);
    g.addColorStop(0, p.color);
    g.addColorStop(1, p.color2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, TAU);
    ctx.fill();
    // craters
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const c of p.craters) {
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(c.a) * p.radius * c.r, p.y + Math.sin(c.a) * p.radius * c.r, c.s, 0, TAU);
      ctx.fill();
    }
    // atmosphere
    ctx.strokeStyle = p.surveyed ? 'rgba(52,211,153,0.8)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = p.surveyed ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 4, 0, TAU);
    ctx.stroke();
    // label
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.surveyed ? `✓ ${p.name}` : p.name, p.x, p.y - p.radius - 14);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(229,231,235,0.65)';
    ctx.fillText(p.desc, p.x, p.y + p.radius + 22);
  }

  // asteroids
  for (const a of G.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = `rgba(${Math.round(120 * a.shade + 60)},${Math.round(113 * a.shade + 50)},${Math.round(108 * a.shade + 45)},1)`;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = i / 8 * TAU;
      const rr = a.radius * (0.75 + ((i * 37) % 10) / 32);
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (a.minerals > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆', a.x, a.y - a.radius - 6);
    }
  }

  // station
  const st = G.station;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.angle);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-34, -8, 68, 16);
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-46, -4, 12, 8);
  ctx.fillRect(34, -4, 12, 8);
  ctx.restore();
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🛰 KEPLER STATION', st.x, st.y - st.radius - 12);

  // particles
  for (const pt of G.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ship
  const ship = G.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const fl = 14 + Math.random() * 12;
    const fg = ctx.createLinearGradient(-12, 0, -12 - fl, 0);
    fg.addColorStop(0, 'rgba(251,191,36,0.95)');
    fg.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - fl, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(4, 0, 4.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-12, -12, 5, 3);
  ctx.fillRect(-12, 9, 5, 3);
  ctx.restore();

  // world border
  ctx.strokeStyle = 'rgba(147,197,253,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, WORLD - 40, WORLD - 40);

  ctx.restore();
}

/** The 190x190 star map in the corner. */
export function drawMinimap(mctx, G) {
  const sc = 190 / WORLD;
  mctx.fillStyle = '#020617';
  mctx.fillRect(0, 0, 190, 190);
  mctx.fillStyle = '#fbbf24';
  mctx.beginPath();
  mctx.arc(STAR.x * sc, STAR.y * sc, 4, 0, TAU);
  mctx.fill();
  for (const p of G.planets) {
    mctx.fillStyle = p.surveyed ? '#34d399' : p.color;
    mctx.beginPath();
    mctx.arc(p.x * sc, p.y * sc, 3.2, 0, TAU);
    mctx.fill();
  }
  mctx.fillStyle = '#6ee7b7';
  mctx.fillRect(G.station.x * sc - 3, G.station.y * sc - 3, 6, 6);
  mctx.fillStyle = '#f87171';
  for (const a of G.asteroids) {
    if (a.minerals > 0) mctx.fillRect(a.x * sc - 1, a.y * sc - 1, 2, 2);
  }
  mctx.fillStyle = '#fff';
  mctx.beginPath();
  mctx.arc(G.ship.x * sc, G.ship.y * sc, 3.5, 0, TAU);
  mctx.fill();
  mctx.strokeStyle = 'rgba(255,255,255,0.5)';
  mctx.strokeRect(G.cam.x * sc, G.cam.y * sc, G.W * sc, G.H * sc);
  if (G.waypoint) {
    mctx.fillStyle = '#fbbf24';
    mctx.beginPath();
    mctx.arc(G.waypoint.x * sc, G.waypoint.y * sc, 3, 0, TAU);
    mctx.fill();
  }
}
