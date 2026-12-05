// Stellar Drift — world tuning and planet definitions.
// One clear job: every number that shapes the Kepler-442 system lives here,
// so balancing the game means editing this file and no other.
export const WORLD = 4200; // the system is WORLD x WORLD px
export const TAU = Math.PI * 2;

export const STAR = { x: WORLD / 2, y: WORLD / 2, radius: 150 };

export const PLANET_DEFS = [
  { name: 'Aurelia',  color: '#f59e0b', color2: '#b45309', radius: 110, orbit: 620,  angle: 0.4, speed: 0.011, desc: 'Desert world, glass dunes' },
  { name: 'Thalassa', color: '#38bdf8', color2: '#0369a1', radius: 130, orbit: 950,  angle: 2.2, speed: 0.008, desc: 'Ocean world, deep trenches' },
  { name: 'Verdant',  color: '#4ade80', color2: '#166534', radius: 100, orbit: 1250, angle: 4.1,  speed: 0.006, desc: 'Jungle world, spore storms' },
  { name: 'Cinder',   color: '#f87171', color2: '#7f1d1d', radius: 85,  orbit: 1550, angle: 5.6,  speed: 0.005, desc: 'Volcanic world, lava seas' },
  { name: 'Glaciem',  color: '#e0f2fe', color2: '#7dd3fc', radius: 95,  orbit: 1850, angle: 1.2,  speed: 0.004, desc: 'Ice world, frozen methane' },
  { name: 'Noctis',   color: '#a78bfa', color2: '#4c1d95', radius: 120, orbit: 2050, angle: 3.3,  speed: 0.003, desc: 'Twilight world, crystal caves' },
];

export const SHIP = {
  thrustAccel: 240,   // px/s^2 while burning
  turnRate: 3.4,      // rad/s
  maxSpeed: 420,      // px/s
  fuelBurn: 5.2,      // fuel per second of thrust
  drag: 0.6,          // velocity retained per second (pow curve)
};

export const SCAN = {
  surveySeconds: 2.6, // hold E near a planet to survey it
  mineSeconds: 0.9,   // hold E near an asteroid to take one mineral
  surveyRange: 70,    // px beyond a planet's edge
  mineRange: 90,      // px from an asteroid's centre
};

export const ECONOMY = {
  sellPrice: 5,       // credits per mineral
  refuelPrice: 20,    // credits to fill the tank
  repairPrice: 15,    // credits to repair the hull
  surveyBonus: 25,    // credits per surveyed planet
  surveyScore: 50,    // score per surveyed planet
  mineScore: 2,       // score per mineral mined
  startCredits: 50,
  cargoGoal: 60,      // minerals to deliver to win
};

export const DOCK = {
  radius: 46,         // station body radius
  range: 70,          // px beyond the station to dock
  maxDockSpeed: 60,   // px/s: come in slow or the bay stays shut
};

export const STEP = 1 / 60; // fixed simulation step used by the shot stager
