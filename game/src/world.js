// world.js — the working harbour at blue-hour dusk: layout, targets, collisions.
// One job: build the harbour once (seeded, so screenshots are repeatable) and answer
// "what is near the plane?" — rendering lives in render.js, physics in physics.js.
import { mulberry32, CFG } from './config.js';

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const W = {
    seed,
    // City skyline along the north shore (z negative), lit windows at dusk.
    city: [],
    // Container cranes on the east quay.
    cranes: [],
    // Moored cargo ships and their container stacks.
    ships: [],
    // Long stone piers jutting into the basin.
    piers: [],
    // Bobbing channel buoys marking the fairway to the harbour mouth.
    buoys: [],
    // Life-rafts for mission 1 (orange, with canopy).
    rafts: [
      { x: -260, z: 420, rescued: false },
      { x: 140, z: 780, rescued: false },
      { x: -620, z: 980, rescued: false },
    ],
    // Floating cargo docks for mission 3 (refuel here).
    docks: [
      { x: 480, z: -120, done: false, name: 'DOCK A' },
      { x: -820, z: 620, done: false, name: 'DOCK B' },
    ],
    // Lighthouse at the harbour mouth, south-east.
    lighthouse: { x: 720, z: 1350, h: 64 },
    // Rings for mission 2: a loop around the lighthouse and harbour mouth.
    rings: [],
    clouds: [],
  };

  // City: two rows of towers, heights 40–130 m, spread along x at z ~ -950.
  for (let i = 0; i < 26; i++) {
    const x = -1500 + i * 118 + (rng() - 0.5) * 60;
    W.city.push({
      x, z: -950 - rng() * 260, w: 46 + rng() * 40, d: 46 + rng() * 40,
      h: 42 + rng() * rng() * 95, lit: 0.45 + rng() * 0.5, hue: rng(),
    });
  }
  // Cranes: 5 gantry cranes along the east quay (x ~ 1050), jibs over the water.
  for (let i = 0; i < 5; i++) {
    W.cranes.push({ x: 1020 + (rng() - 0.5) * 40, z: -700 + i * 330, h: 78 + rng() * 22, jib: 62 + rng() * 26 });
  }
  // Ships: 3 moored freighters, hull + bridge + containers.
  const shipSpots = [
    { x: 760, z: -260, heading: 0.35, len: 210, name: 'MV KESTREL' },
    { x: 880, z: 420, heading: -0.3, len: 180, name: 'MV TIDEPOOL' },
    { x: -1050, z: -420, heading: 1.35, len: 150, name: 'MV HARBOUR LIGHT' },
  ];
  for (const s of shipSpots) {
    const containers = [];
    const n = 6 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      containers.push({ dx: -s.len / 2 + 24 + i * (s.len - 48) / n, dz: (rng() - 0.5) * 14, h: 9 + rng() * 9, c: Math.floor(rng() * 5) });
    }
    W.ships.push({ ...s, containers });
  }
  // Piers: stone fingers from the north and east quays.
  W.piers.push({ x: -420, z: -620, len: 420, w: 34, heading: 0 });
  W.piers.push({ x: 420, z: -620, len: 360, w: 30, heading: 0 });
  W.piers.push({ x: 980, z: 60, len: 300, w: 30, heading: Math.PI / 2 });
  // Buoys: a fairway line from the start dock out to the lighthouse.
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    W.buoys.push({ x: -40 + t * 760 + (rng() - 0.5) * 30, z: 60 + t * 1290 + (rng() - 0.5) * 30, phase: rng() * Math.PI * 2 });
  }
  // Rings: loop around the lighthouse, altitudes 40–120 m, all under the 150 m ceiling.
  const L = W.lighthouse;
  const ringSpots = [
    { dx: -260, dz: -160, y: 70 }, { dx: -60, dz: -300, y: 95 }, { dx: 180, dz: -260, y: 60 },
    { dx: 300, dz: -40, y: 110 }, { dx: 260, dz: 220, y: 55 }, { dx: 60, dz: 330, y: 90 },
    { dx: -180, dz: 300, y: 65 }, { dx: -320, dz: 60, y: 120 },
  ];
  ringSpots.forEach((r, i) => W.rings.push({ x: L.x + r.dx, z: L.z + r.dz, y: r.y, passed: false, index: i }));
  // Clouds: slow dusk clouds high over the basin.
  for (let i = 0; i < 10; i++) {
    W.clouds.push({ x: (rng() - 0.5) * 3400, z: (rng() - 0.5) * 3400, y: 300 + rng() * 90, s: 120 + rng() * 180, v: 2 + rng() * 3 });
  }
  return W;
}

// Solid obstacles the plane can hit: ships, cranes, lighthouse, piers, city towers.
export function obstacleHit(world, x, y, z) {
  if (y > 140) return null;
  const L = world.lighthouse;
  if (Math.hypot(x - L.x, z - L.z) < 16 && y < L.h) return 'the lighthouse';
  for (const c of world.cranes) {
    if (Math.hypot(x - c.x, z - c.z) < 20 && y < c.h) return 'a container crane';
  }
  for (const s of world.ships) {
    const dx = x - s.x, dz = z - s.z;
    const lx = dx * Math.cos(-s.heading) - dz * Math.sin(-s.heading);
    const lz = dx * Math.sin(-s.heading) + dz * Math.cos(-s.heading);
    if (Math.abs(lx) < s.len / 2 + 8 && Math.abs(lz) < 22 && y < 30) return s.name;
  }
  for (const p of world.piers) {
    const dx = x - p.x, dz = z - p.z;
    const lx = dx * Math.cos(-p.heading) - dz * Math.sin(-p.heading);
    const lz = dx * Math.sin(-p.heading) + dz * Math.cos(-p.heading);
    if (Math.abs(lx) < p.len / 2 && Math.abs(lz) < p.w / 2 && y < 8) return 'a stone pier';
  }
  for (const b of world.city) {
    if (Math.abs(x - b.x) < b.w / 2 + 6 && Math.abs(z - b.z) < b.d / 2 + 6 && y < b.h) return 'a city tower';
  }
  return null;
}
