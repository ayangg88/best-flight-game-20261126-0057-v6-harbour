// render.js — pseudo-3D chase/cockpit view of the harbour at dusk.
// One job: turn (plane, world, time) into the picture. No game rules here.
import { CFG, clamp, lerp } from './config.js';

const TAU = Math.PI * 2;

// ---------- camera ----------
export function makeCamera(plane, mode, W, H) {
  const h = plane.heading, p = plane.pitch * 0.6;
  const f = { x: Math.sin(h) * Math.cos(p), y: Math.sin(p), z: -Math.cos(h) * Math.cos(p) };
  const up = { x: 0, y: 1, z: 0 };
  let r = norm(cross(f, up));
  const u = cross(r, f);
  let cam;
  if (mode === 'cockpit') {
    cam = { x: plane.x + f.x * 1.6, y: plane.y + 1.4, z: plane.z + f.z * 1.6 };
  } else {
    cam = {
      x: plane.x - f.x * 17 + 0, y: plane.y + 5.4 + Math.sin(plane.pitch) * 2,
      z: plane.z - f.z * 17,
    };
  }
  return { pos: cam, f, r, u, focal: H * 1.02, W, H };
}
function cross(a, b) { return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }; }
function norm(v) { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

export function project(cam, x, y, z) {
  const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
  const d = { x: dx, y: dy, z: dz };
  const cz = dot(d, cam.f);
  if (cz < 1.5) return null;
  const cx = dot(d, cam.r), cy = dot(d, cam.u);
  return {
    sx: cam.W / 2 + (cx / cz) * cam.focal,
    sy: cam.H * 0.5 - (cy / cz) * cam.focal,
    depth: cz,
  };
}
function dist3(cam, x, y, z) { return Math.hypot(x - cam.pos.x, y - cam.pos.y, z - cam.pos.z); }

// ---------- tiny canvas helpers ----------
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
// Draw a box centred at (cx, cy, cz), size w×h×d, rotated by heading. Faces facing the
// camera are drawn, farthest first. Returns nothing; callers sort whole objects by depth.
function drawBox(ctx, cam, cx, cy, cz, w, h, d, heading, colour) {
  const c = Math.cos(heading), s = Math.sin(heading);
  const hw = w / 2, hd = d / 2;
  const corner = (lx, ly, lz) => {
    const x = cx + lx * c - lz * s, z = cz + lx * s + lz * c;
    return project(cam, x, cy + ly, z);
  };
  const v = [
    corner(-hw, 0, -hd), corner(hw, 0, -hd), corner(hw, 0, hd), corner(-hw, 0, hd),
    corner(-hw, h, -hd), corner(hw, h, -hd), corner(hw, h, hd), corner(-hw, h, hd),
  ];
  if (v.some((p) => !p)) return;
  const faces = [
    { idx: [4, 5, 6, 7], f: 1.15, n: { x: 0, y: 1, z: 0 } },           // top
    { idx: [3, 2, 6, 7], f: 0.85, n: { x: -s, y: 0, z: c } },          // +z side
    { idx: [1, 0, 4, 5], f: 0.7, n: { x: s, y: 0, z: -c } },           // -z side
    { idx: [2, 1, 5, 6], f: 0.95, n: { x: c, y: 0, z: s } },           // +x side
    { idx: [0, 3, 7, 4], f: 0.6, n: { x: -c, y: 0, z: -s } },          // -x side
  ];
  const view = { x: cam.pos.x - cx, y: cam.pos.y - cy, z: cam.pos.z - cz };
  for (const fa of faces) {
    if (dot(fa.n, view) <= 0) continue;
    poly(ctx, fa.idx.map((i) => v[i]), shade(colour, fa.f));
  }
}
function line3(ctx, cam, a, b, colour, width) {
  const pa = project(cam, a[0], a[1], a[2]), pb = project(cam, b[0], b[1], b[2]);
  if (!pa || !pb) return;
  ctx.strokeStyle = colour; ctx.lineWidth = width || 2;
  ctx.beginPath(); ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy); ctx.stroke();
}

// ---------- the scene ----------
export function renderScene(ctx, plane, world, time, mode, W, H) {
  const cam = makeCamera(plane, mode, W, H);
  drawSky(ctx, cam, plane, time, W, H);
  drawWater(ctx, cam, plane, world, time, W, H);
  // Collect drawable objects, farthest first (painter's algorithm).
  const items = [];
  for (const b of world.city) items.push({ d: dist3(cam, b.x, b.h / 2, b.z), fn: () => drawBuilding(ctx, cam, b, time) });
  for (const c of world.cranes) items.push({ d: dist3(cam, c.x, c.h / 2, c.z), fn: () => drawCrane(ctx, cam, c) });
  for (const s of world.ships) items.push({ d: dist3(cam, s.x, 10, s.z), fn: () => drawShip(ctx, cam, s) });
  for (const p of world.piers) items.push({ d: dist3(cam, p.x, 4, p.z), fn: () => drawPier(ctx, cam, p) });
  items.push({ d: dist3(cam, world.lighthouse.x, 30, world.lighthouse.z), fn: () => drawLighthouse(ctx, cam, world.lighthouse, time) });
  for (const r of world.rings) items.push({ d: dist3(cam, r.x, r.y, r.z), fn: () => drawRing(ctx, cam, r, time) });
  for (const d of world.docks) items.push({ d: dist3(cam, d.x, 2, d.z), fn: () => drawDock(ctx, cam, d, time) });
  for (const r of world.rafts) items.push({ d: dist3(cam, r.x, 1, r.z), fn: () => drawRaft(ctx, cam, r, time) });
  for (const b of world.buoys) items.push({ d: dist3(cam, b.x, 1, b.z), fn: () => drawBuoy(ctx, cam, b, time) });
  items.sort((a, b) => b.d - a.d);
  for (const it of items) it.fn();
  drawClouds(ctx, cam, world, time);
  if (mode === 'chase') drawSeaplane(ctx, plane, time, W, H);
  else drawCockpitFrame(ctx, plane, time, W, H);
  drawSplash(ctx, cam, plane, time);
}

function drawSky(ctx, cam, plane, time, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#1b2a52'); g.addColorStop(0.45, '#3c4f7e');
  g.addColorStop(0.75, '#c96f4a'); g.addColorStop(1, '#f2a35e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.62 + 2);
  // Stars, fading near the horizon glow.
  ctx.fillStyle = '#dfe8ff';
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 173.3) % 1) * W, sy = ((i * 97.7) % 1) * H * 0.3;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(i * 7.3 + time * 0.4));
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  // Low sun, west, sinking into the dusk.
  const sun = project(cam, plane.x - 2600, 90, plane.z - 900);
  if (sun) {
    const sg = ctx.createRadialGradient(sun.sx, sun.sy, 4, sun.sx, sun.sy, 130);
    sg.addColorStop(0, 'rgba(255,214,140,0.95)'); sg.addColorStop(0.25, 'rgba(255,150,80,0.55)');
    sg.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sun.sx, sun.sy, 130, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe6b0'; ctx.beginPath(); ctx.arc(sun.sx, sun.sy, 26, 0, TAU); ctx.fill();
  }
}

function drawWater(ctx, cam, plane, world, time, W, H) {
  const horizon = project(cam, plane.x, 0, plane.z - 4000);
  const hy = horizon ? horizon.sy : H * 0.45;
  const g = ctx.createLinearGradient(0, hy, 0, H);
  g.addColorStop(0, '#7a5a52'); g.addColorStop(0.18, '#33456b');
  g.addColorStop(0.55, '#1d2f52'); g.addColorStop(1, '#12203e');
  ctx.fillStyle = g; ctx.fillRect(0, hy, W, H - hy);
  // Sun glitter path on the water.
  const sunX = W * 0.24;
  for (let i = 0; i < 26; i++) {
    const y = hy + 14 + i * ((H - hy) / 26);
    const wdt = 30 + i * 9 + Math.sin(time * 2 + i) * 12;
    ctx.fillStyle = 'rgba(255,170,90,' + (0.22 - i * 0.006) + ')';
    ctx.fillRect(sunX - wdt / 2 + (Math.sin(i * 3.1 + time) * 14), y, wdt, 2);
  }
  // Wave sparkle: projected points on the water plane near the plane.
  ctx.fillStyle = 'rgba(190,220,255,0.5)';
  for (let i = 0; i < 130; i++) {
    const wx = plane.x + ((i * 137.5) % 900) - 450;
    const wz = plane.z - ((i * 89.3) % 900) + 120;
    const p = project(cam, wx, 0.4 + Math.sin(time * 1.4 + i) * 0.5, wz);
    if (!p || p.sy < hy + 4) continue;
    const s = clamp(900 / p.depth, 0.5, 3.2);
    ctx.globalAlpha = clamp(0.5 - p.depth / 2600, 0.05, 0.5);
    ctx.fillRect(p.sx, p.sy, 7 * s, 1.4);
  }
  ctx.globalAlpha = 1;
  // City light reflections: vertical shimmer columns under the skyline.
  for (let i = 0; i < world.city.length; i += 2) {
    const b = world.city[i];
    const p = project(cam, b.x, 0, b.z + b.d / 2 + 40);
    if (!p || p.sy < hy) continue;
    const len = clamp(3000 / p.depth, 20, 120);
    const rg = ctx.createLinearGradient(0, p.sy, 0, p.sy + len);
    rg.addColorStop(0, 'rgba(255,200,120,0.35)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = rg; ctx.fillRect(p.sx - 2, p.sy, 4, len);
  }
  // Horizon haze line.
  ctx.fillStyle = 'rgba(242,163,94,0.5)'; ctx.fillRect(0, hy - 1, W, 2);
}

function drawBuilding(ctx, cam, b, time) {
  drawBox(ctx, cam, b.x, 0, b.z, b.w, b.h, b.d, 0, '#2a3350');
  // Lit windows on the face toward the camera, deterministic per building.
  const face = project(cam, b.x, b.h * 0.55, b.z + b.d / 2 + 1);
  const top = project(cam, b.x, b.h * 0.92, b.z + b.d / 2 + 1);
  if (!face || !top) return;
  const wdt = (b.w / Math.max(1, face.depth)) * cam.focal;
  const hgt = face.sy - top.sy;
  for (let i = 0; i < 10; i++) {
    const fx = ((i * 0.37 + b.x * 0.013) % 1);
    const fy = ((i * 0.53 + b.h * 0.011) % 1);
    if (((i * 7 + Math.floor(b.x)) % 10) / 10 > b.lit) continue;
    ctx.fillStyle = (i + Math.floor(b.x)) % 3 === 0 ? '#ffd98a' : '#9fd8ff';
    ctx.globalAlpha = 0.85;
    ctx.fillRect(face.sx - wdt / 2 + fx * wdt, top.sy + fy * hgt, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function drawCrane(ctx, cam, c) {
  drawBox(ctx, cam, c.x, 0, c.z, 16, c.h, 16, 0, '#c65a2e');
  drawBox(ctx, cam, c.x, c.h - 10, c.z, 12, 12, c.jib, 0, '#d97b3f');
  // Jib arm reaching over the water + cable + hook block.
  const tipX = c.x, tipZ = c.z - c.jib;
  line3(ctx, cam, [c.x, c.h, c.z], [tipX, c.h + 6, tipZ], '#e8a06a', 5);
  line3(ctx, cam, [tipX, c.h + 6, tipZ], [tipX, c.h - 22, tipZ], '#888', 1.5);
  drawBox(ctx, cam, tipX, c.h - 26, tipZ, 8, 6, 8, 0, '#ffd23e');
  // Red beacon on top.
  const top = project(cam, c.x, c.h + 8, c.z);
  if (top && Math.sin(Date.now() / 500) > 0) {
    ctx.fillStyle = '#ff4040'; ctx.beginPath(); ctx.arc(top.sx, top.sy, 4, 0, TAU); ctx.fill();
  }
}

const CONTAINER_COLOURS = ['#c0392b', '#2471a3', '#1e8449', '#b7950b', '#7d3c98'];
function drawShip(ctx, cam, s) {
  drawBox(ctx, cam, s.x, 0, s.z, s.len, 10, 30, s.heading, '#20242e');
  drawBox(ctx, cam, s.x, 10, s.z, s.len * 0.94, 6, 26, s.heading, '#8a2f26');
  const c = Math.cos(s.heading), sn = Math.sin(s.heading);
  for (const k of s.containers) {
    const x = s.x + k.dx * c - k.dz * sn, z = s.z + k.dx * sn + k.dz * c;
    drawBox(ctx, cam, x, 16, z, 12, k.h, 10, s.heading, CONTAINER_COLOURS[k.c]);
  }
  const bx = s.x - (s.len / 2 - 18) * c, bz = s.z - (s.len / 2 - 18) * sn;
  drawBox(ctx, cam, bx, 16, bz, 16, 18, 20, s.heading, '#e8e4d8');
  // Mast light.
  const m = project(cam, s.x + (s.len / 2 - 6) * c, 26, s.z + (s.len / 2 - 6) * sn);
  if (m) { ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(m.sx, m.sy, 3.5, 0, TAU); ctx.fill(); }
}

function drawPier(ctx, cam, p) {
  drawBox(ctx, cam, p.x, 0, p.z, p.len, 5, p.w, p.heading, '#5a5148');
  drawBox(ctx, cam, p.x, 5, p.z, p.len, 2, p.w - 6, p.heading, '#7a6f60');
  // Lamp posts along the pier.
  const n = Math.floor(p.len / 60);
  for (let i = 0; i < n; i++) {
    const t = -p.len / 2 + 30 + i * 60;
    const lx = p.x + t * Math.cos(p.heading), lz = p.z + t * Math.sin(p.heading);
    line3(ctx, cam, [lx, 5, lz], [lx, 12, lz], '#3a342e', 2);
    const lamp = project(cam, lx, 13, lz);
    if (lamp) { ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(lamp.sx, lamp.sy, 3, 0, TAU); ctx.fill(); }
  }
}

function drawLighthouse(ctx, cam, L, time) {
  // Tapered tower: two stacked boxes read as a taper at distance.
  drawBox(ctx, cam, L.x, 0, L.z, 18, L.h * 0.55, 18, 0, '#e8e2d4');
  drawBox(ctx, cam, L.x, L.h * 0.55, L.z, 13, L.h * 0.45, 13, 0, '#c0392b');
  drawBox(ctx, cam, L.x, L.h, L.z, 10, 6, 10, 0, '#222');
  // Rotating beam: a translucent fan across the water + a sky sweep.
  const beamAngle = time * 0.55;
  const bx = L.x + Math.cos(beamAngle) * 700, bz = L.z + Math.sin(beamAngle) * 700;
  const a = project(cam, L.x, L.h, L.z), b = project(cam, bx, 2, bz);
  const b2 = project(cam, L.x + Math.cos(beamAngle + 0.12) * 700, 2, L.z + Math.sin(beamAngle + 0.12) * 700);
  if (a && b && b2) {
    ctx.fillStyle = 'rgba(255,244,180,0.16)';
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(b2.sx, b2.sy); ctx.closePath(); ctx.fill();
  }
  const lamp = project(cam, L.x, L.h + 4, L.z);
  if (lamp) {
    const lg = ctx.createRadialGradient(lamp.sx, lamp.sy, 2, lamp.sx, lamp.sy, 46);
    lg.addColorStop(0, 'rgba(255,246,190,0.95)'); lg.addColorStop(1, 'rgba(255,246,190,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lamp.sx, lamp.sy, 46, 0, TAU); ctx.fill();
  }
}

function drawRing(ctx, cam, ring, time) {
  const N = 26, pts = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    const p = project(cam, ring.x + Math.cos(a) * CFG.ringRadius, ring.y + Math.sin(a) * CFG.ringRadius, ring.z);
    if (p) pts.push(p);
  }
  if (pts.length < 4) return;
  const active = !ring.passed;
  const pulse = 0.55 + 0.35 * Math.sin(time * 3 + ring.index);
  ctx.save();
  ctx.shadowBlur = 18; ctx.shadowColor = active ? '#7fe0ff' : '#7a8a99';
  ctx.strokeStyle = active ? 'rgba(127,224,255,' + pulse + ')' : 'rgba(140,160,175,0.55)';
  ctx.lineWidth = active ? 7 : 4;
  ctx.beginPath(); ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.stroke(); ctx.restore();
  const c = project(cam, ring.x, ring.y, ring.z);
  if (c && active) {
    ctx.fillStyle = '#eafcff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('RING ' + (ring.index + 1), c.sx, c.sy - 8);
  }
}

function drawDock(ctx, cam, d, time) {
  drawBox(ctx, cam, d.x, 0, d.z, 52, 3, 26, 0.2, '#6b4a2f');
  drawBox(ctx, cam, d.x, 3, d.z, 46, 2, 20, 0.2, '#c9a86a');
  // Corner lights + name board.
  for (const [ox, oz] of [[-22, -9], [22, -9], [-22, 9], [22, 9]]) {
    const p = project(cam, d.x + ox, 7, d.z + oz);
    if (p) {
      ctx.fillStyle = d.done ? '#7dff8a' : (Math.sin(time * 4) > 0 ? '#ffd23e' : '#ff9a3c');
      ctx.beginPath(); ctx.arc(p.sx, p.sy, 4, 0, TAU); ctx.fill();
    }
  }
  const c = project(cam, d.x, 16, d.z);
  if (c) {
    ctx.fillStyle = d.done ? '#b6ff7a' : '#ffe9a8'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(d.name + (d.done ? ' ✓' : ''), c.sx, c.sy);
  }
}

function drawRaft(ctx, cam, r, time) {
  if (r.rescued) return;
  const bob = Math.sin(time * 1.6 + r.x) * 0.6;
  const p = project(cam, r.x, 1 + bob, r.z);
  if (!p) return;
  // True projected width: project two points 8 m apart along the camera-right axis.
  const pa = project(cam, r.x - cam.r.x * 8, 1 + bob, r.z - cam.r.z * 8);
  const pb = project(cam, r.x + cam.r.x * 8, 1 + bob, r.z + cam.r.z * 8);
  const halfW = pa && pb ? Math.max(6, Math.abs(pb.sx - pa.sx) / 2) : 14;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath(); ctx.ellipse(p.sx, p.sy, halfW, Math.max(3, halfW * 0.38), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath(); ctx.arc(p.sx, p.sy - halfW * 0.38, Math.max(3, halfW * 0.45), Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('RAFT', p.sx, p.sy - halfW * 0.95 - 4);
}

function drawBuoy(ctx, cam, b, time) {
  const bob = Math.sin(time * 1.8 + b.phase) * 0.7;
  const p = project(cam, b.x, 1.5 + bob, b.z);
  if (!p) return;
  const s = clamp(900 / p.depth, 1.5, 9);
  ctx.fillStyle = '#d23b2e';
  ctx.beginPath(); ctx.moveTo(p.sx, p.sy - 8 * s / 2); ctx.lineTo(p.sx - 5 * s / 2, p.sy + 4); ctx.lineTo(p.sx + 5 * s / 2, p.sy + 4); ctx.closePath(); ctx.fill();
  if (Math.sin(time * 2 + b.phase) > 0.2) {
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(p.sx, p.sy - 8 * s / 2 - 2, 3, 0, TAU); ctx.fill();
  }
}

function drawClouds(ctx, cam, world, time) {
  ctx.fillStyle = 'rgba(214,178,190,0.28)';
  for (const c of world.clouds) {
    const cx = c.x + time * c.v;
    const p = project(cam, cx, c.y, c.z);
    if (!p) continue;
    const s = clamp(9000 / p.depth, 10, 260);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, s * 1.8, s * 0.42, 0, 0, TAU);
    ctx.ellipse(p.sx + s * 0.7, p.sy + 4, s, s * 0.32, 0, 0, TAU);
    ctx.fill();
  }
}

// ---------- the seaplane (chase view) ----------
function drawSeaplane(ctx, plane, time, W, H) {
  const cx = W / 2, cy = H * 0.60;
  const scale = 1.05;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.55);
  ctx.scale(scale, scale);
  // Propeller disc + blades (spins with throttle).
  const propX = 118;
  ctx.save();
  ctx.translate(propX, -6);
  ctx.globalAlpha = 0.22; ctx.fillStyle = '#cfe0ff';
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 46, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  const pa = time * (6 + plane.throttle * 26);
  ctx.strokeStyle = '#2a2f3a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * 40, Math.sin(pa) * 40); ctx.lineTo(-Math.cos(pa) * 40, -Math.sin(pa) * 40);
  ctx.stroke();
  ctx.restore();
  // Floats (pontoons) with struts.
  ctx.fillStyle = '#8a2f26';
  roundRect(ctx, -70, 34, 150, 14, 7); ctx.fill();
  roundRect(ctx, -70, 34, 150, 14, 7); ctx.fill();
  ctx.fillStyle = '#5d1f18';
  ctx.fillRect(-40, 26, 6, 10); ctx.fillRect(30, 26, 6, 10);
  // Fuselage: cream body, teal cheatline, orange tail.
  const body = ctx.createLinearGradient(0, -26, 0, 30);
  body.addColorStop(0, '#f4ead2'); body.addColorStop(0.55, '#e8d9b0'); body.addColorStop(1, '#b99f6a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-118, 2); ctx.quadraticCurveTo(-118, -20, -70, -24);
  ctx.lineTo(52, -24); ctx.quadraticCurveTo(112, -20, 122, -6);
  ctx.quadraticCurveTo(118, 14, 70, 20); ctx.lineTo(-80, 22); ctx.quadraticCurveTo(-112, 18, -118, 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1f6f7a'; ctx.fillRect(-70, -8, 180, 7); // cheatline
  // Windows + cockpit glass.
  ctx.fillStyle = '#22394f';
  ctx.beginPath(); ctx.ellipse(58, -16, 26, 9, -0.08, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(180,225,255,0.85)';
  ctx.beginPath(); ctx.ellipse(58, -17, 20, 6, -0.08, 0, TAU); ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#22394f';
    ctx.beginPath(); ctx.arc(-6 + i * 22, -12, 6, 0, TAU); ctx.fill();
  }
  // High wing.
  ctx.fillStyle = '#c65a2e';
  ctx.beginPath(); ctx.moveTo(-30, -22); ctx.lineTo(30, -22); ctx.lineTo(44, -34); ctx.lineTo(-44, -34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a2f26'; ctx.fillRect(-34, -34, 68, 3);
  // Tail: orange fin + stabiliser.
  ctx.fillStyle = '#c65a2e';
  ctx.beginPath(); ctx.moveTo(-118, -4); ctx.lineTo(-146, -52); ctx.lineTo(-128, -54); ctx.lineTo(-104, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath(); ctx.moveTo(-118, 8); ctx.lineTo(-150, -2); ctx.lineTo(-146, 8); ctx.lineTo(-112, 16); ctx.closePath(); ctx.fill();
  // Registration + nav lights.
  ctx.fillStyle = '#22394f'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HSR-7', -88, 12);
  const blink = Math.sin(time * 5) > 0;
  ctx.fillStyle = blink ? '#ff4040' : '#7a2020';
  ctx.beginPath(); ctx.arc(-146, -50, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#37e07a'; ctx.beginPath(); ctx.arc(44, -33, 3.5, 0, TAU); ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Cockpit view: dashboard sill, windshield frame, nose tip.
function drawCockpitFrame(ctx, plane, time, W, H) {
  ctx.fillStyle = '#141a26';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.86); ctx.quadraticCurveTo(W / 2, H * 0.80, W, H * 0.86); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0c1018';
  ctx.beginPath(); ctx.moveTo(0, H * 0.86); ctx.quadraticCurveTo(W / 2, H * 0.80, W, H * 0.86); ctx.lineTo(W, H * 0.88); ctx.quadraticCurveTo(W / 2, H * 0.83, 0, H * 0.88); ctx.closePath(); ctx.fill();
  // Nose tip + prop disc ahead.
  ctx.fillStyle = '#c65a2e';
  ctx.beginPath(); ctx.moveTo(W / 2 - 26, H * 0.86); ctx.lineTo(W / 2, H * 0.78); ctx.lineTo(W / 2 + 26, H * 0.86); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#cfe0ff';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.60, 10, 90, 0, 0, TAU); ctx.fill(); ctx.restore();
  // Windshield pillars.
  ctx.fillStyle = '#141a26';
  ctx.fillRect(W * 0.18, 0, 10, H * 0.86); ctx.fillRect(W * 0.82 - 10, 0, 10, H * 0.86);
}

function drawSplash(ctx, cam, plane, time) {
  if (plane.splash <= 0) return;
  const p = project(cam, plane.x, 1, plane.z);
  if (!p) return;
  const a = clamp(plane.splash / 2.2, 0, 1);
  ctx.fillStyle = 'rgba(230,245,255,' + (0.85 * a) + ')';
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * TAU, r = (1 - a) * 90 + i * 3;
    ctx.beginPath(); ctx.arc(p.sx + Math.cos(ang) * r, p.sy - Math.abs(Math.sin(ang)) * 40 * a, 3 + (i % 4), 0, TAU); ctx.fill();
  }
}
