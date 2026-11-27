// config.js — Harbour Seaplane Rescue: constants, mission definitions, seeded RNG.
// One job: every number the rest of the game tunes against lives here.
export const CFG = {
  worldSize: 4200,          // harbour basin, metres, centred on 0,0
  waterLevel: 0,
  ceiling: 420,             // max altitude, metres
  stallSpeed: 26,           // m/s — below this the wing stops flying
  maxSpeed: 78,             // m/s at full throttle, level
  taxiMax: 13,              // m/s on the water
  crashSink: -7,            // vertical speed (m/s) that wrecks a water touchdown
  crashSpeed: 58,           // horizontal speed that wrecks a water touchdown
  fuelMax: 100,
  fuelBurn: 0.55,           // % per second at full throttle
  fuelBurnIdle: 0.12,       // % per second at idle
  refuelRate: 22,           // % per second while docked
  ringCeiling: 150,         // Lighthouse Run rings must be flown under this altitude
  raftRadius: 55,           // rescue pickup distance, metres
  dockRadius: 42,           // cargo dock capture distance, metres
  ringRadius: 26,           // ring pass radius, metres
  gustBase: 3.2,            // base crosswind, m/s
  gustAmp: 5.0,             // gust amplitude, m/s
  startFuel: 100,
};

export const MISSIONS = [
  {
    id: 1, key: '1', name: 'RESCUE PICKUP',
    short: 'Rescue Pickup',
    constraint: 'LAND ON WATER BESIDE THE RAFTS — GENTLE TOUCHDOWN ONLY',
    goal: 'Land on the water and slow-taxi to all 3 life-rafts. A hard splash wrecks the floats.',
    colour: '#ff9a3c',
  },
  {
    id: 2, key: '2', name: 'LIGHTHOUSE RUN',
    short: 'Lighthouse Run',
    constraint: 'FLY 8 RINGS AROUND THE LIGHTHOUSE — STAY UNDER 150 m',
    goal: 'Thread all 8 glowing rings around the lighthouse and harbour mouth, below 150 m.',
    colour: '#7fe0ff',
  },
  {
    id: 3, key: '3', name: 'CARGO HOP',
    short: 'Cargo Hop',
    constraint: 'LAND AT 2 FLOATING DOCKS BEFORE THE FUEL RUNS OUT',
    goal: 'Crosswind hop: land gently on both floating docks. Docking refuels the plane.',
    colour: '#b6ff7a',
  },
];

// mulberry32 — deterministic so every screenshot run lays the harbour out identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function fmtTime(s) {
  const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}
export function headingDeg(h) {
  const d = ((-h * 180) / Math.PI) % 360;
  return ((d % 360) + 360) % 360;
}
export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
