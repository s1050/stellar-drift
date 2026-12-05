// Stellar Drift — every DOM panel the game shows: the stats, the mission
// objectives, the survey log, the dock panel, the scan bar, toasts and the
// start / end screens. One clear job: keep the page in sync with the world.
// The simulation calls these; it never queries the DOM itself.
import { ECONOMY } from './config.js';
import { clamp } from './random.js';

const $ = (id) => document.getElementById(id);

const logLines = [];

function fmtTime(elapsed) {
  const m = Math.floor(elapsed / 60);
  const s = String(Math.floor(elapsed % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

/** A transient message across the top of the screen. */
let toastTO = null;
export function toast(msg, ms) {
  const el = $('toast');
  el.textContent = msg;
  el.style.opacity = 1;
  clearTimeout(toastTO);
  toastTO = setTimeout(() => {
    el.style.opacity = 0;
  }, ms || 2600);
}

/** The persistent survey log: what the pilot found, and when. */
export function addLog(text, elapsed) {
  logLines.push(`[${fmtTime(elapsed || 0)}] ${text}`);
  if (logLines.length > 7) logLines.shift();
  const el = $('logList');
  if (el) el.innerHTML = logLines.map((l) => `<div>${l}</div>`).join('');
}

export function clearLog() {
  logLines.length = 0;
  const el = $('logList');
  if (el) el.innerHTML = '<div>— No discoveries yet. Fly to a planet and hold E. —</div>';
}

export function updateObjectives(G) {
  $('surveyCount').textContent = `(${G.surveyedCount}/6)`;
  $('objSurvey').classList.toggle('done', G.surveyedCount >= 6);
  $('objSurvey').querySelector('.box').textContent = G.surveyedCount >= 6 ? '☑' : '☐';
  const cargoDone = G.delivered >= ECONOMY.cargoGoal;
  $('objCargo').classList.toggle('done', cargoDone);
  $('objCargo').querySelector('.box').textContent = cargoDone ? '☑' : '☐';
  const canFinish = G.surveyedCount >= 6 && cargoDone;
  $('objReturn').classList.toggle('done', false);
  $('objReturn').querySelector('.box').textContent = '☐';
  $('objReturn').style.color = canFinish ? '#fbbf24' : '';
  if (canFinish) {
    $('objReturn').innerHTML = '<span class="box">☐</span> ★ Dock at Kepler Station to complete!';
  }
}

export function updateHUD(G) {
  $('fuelText').textContent = Math.max(0, Math.round(G.ship.fuel));
  $('fuelBar').style.width = clamp(G.ship.fuel, 0, 100) + '%';
  $('hullText').textContent = Math.max(0, Math.round(G.ship.hull));
  $('hullBar').style.width = clamp(G.ship.hull, 0, 100) + '%';
  $('hullBar').style.background =
    G.ship.hull > 50
      ? 'linear-gradient(90deg,#10b981,#34d399)'
      : G.ship.hull > 25
        ? 'linear-gradient(90deg,#f59e0b,#fbbf24)'
        : 'linear-gradient(90deg,#ef4444,#f87171)';
  $('cargoText').textContent = `${G.cargo} / ${ECONOMY.cargoGoal}`;
  $('creditsText').textContent = G.credits;
  $('scoreText').textContent = G.score;
}

/** Show the dock panel, refreshing its buttons for the current state. Idempotent: safe to call every frame. */
export function showDock(G) {
  const panel = $('dockPanel');
  panel.classList.remove('hidden');
  $('dockCargo').textContent = G.cargo;
  $('btnSell').disabled = G.cargo === 0;
  $('btnFuel').disabled = G.credits < ECONOMY.refuelPrice || G.ship.fuel >= 99;
  $('btnRepair').disabled = G.credits < ECONOMY.repairPrice || G.ship.hull >= 99;
}

export function hideDock() {
  $('dockPanel').classList.add('hidden');
}

export function showScan(label, progress) {
  const sb = $('scanBar');
  sb.classList.remove('hidden');
  $('scanLabel').textContent = label;
  $('scanFill').style.width = Math.round(clamp(progress, 0, 1) * 100) + '%';
}

export function hideScan() {
  $('scanBar').classList.add('hidden');
}

export function showStart() {
  $('startScreen').classList.remove('hidden');
  $('endScreen').classList.add('hidden');
}

export function showEnd(G, won, reason) {
  $('endTitle').textContent = won ? 'MISSION COMPLETE' : 'MISSION FAILED';
  $('endTitle').style.color = '';
  $('endSub').textContent = won
    ? 'The Kepler system is charted — the station is saved!'
    : reason || 'The void keeps another pilot.';
  $('score').textContent = '⭐ ' + G.score;
  $('endStats').innerHTML =
    `Planets surveyed: <b>${G.surveyedCount} / 6</b> &nbsp;·&nbsp; Minerals delivered: <b>${G.delivered}</b><br>` +
    `Credits earned: <b>${G.credits}</b> &nbsp;·&nbsp; Hull left: <b>${Math.max(0, Math.round(G.ship.hull))}%</b> &nbsp;·&nbsp; Time: <b>${fmtTime(G.elapsed)}</b>`;
  $('endScreen').classList.remove('hidden');
}

export function hideEnd() {
  $('endScreen').classList.add('hidden');
}
