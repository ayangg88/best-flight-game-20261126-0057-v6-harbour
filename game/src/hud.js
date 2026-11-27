// hud.js — glass HUD, lit cockpit dials, compass, messages and menu overlays.
// One job: everything drawn on top of the 3D scene. No game rules here.
import { CFG, COMPASS, fmtTime, headingDeg, clamp } from './config.js';

const TAU = Math.PI * 2;

function glass(ctx, x, y, w, h, r) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  ctx.fillStyle = 'rgba(10,18,34,0.55)'; ctx.fill();
  ctx.strokeStyle = 'rgba(180,220,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
}

export function drawHUD(ctx, plane, mission, cameraMode, time, W, H) {
  const m = mission.mission;
  // --- mission banner: name + constraint, always on screen ---
  glass(ctx, 16, 14, 560, 64, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = m.colour; ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('★ ' + m.name + '  ·  ' + mission.remaining(), 30, 38);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.fillText(m.constraint, 30, 60);
  // --- flight data: ALT / SPD / HDG ---
  glass(ctx, W - 366, 14, 350, 64, 12);
  ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('ALT', W - 350, 34); ctx.fillText('SPD', W - 240, 34); ctx.fillText('HDG', W - 120, 34);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(Math.max(0, Math.round(plane.y)) + ' m', W - 350, 62);
  ctx.fillText(Math.round(plane.speed * 3.6) + ' km/h', W - 240, 62);
  const hd = Math.round(headingDeg(plane.heading));
  ctx.fillText(String(hd).padStart(3, '0') + '°', W - 120, 62);
  // --- compass strip ---
  const stripY = 92, stripX = W / 2 - 190, stripW = 380;
  glass(ctx, stripX, stripY, stripW, 30, 10);
  ctx.save(); ctx.beginPath(); ctx.rect(stripX, stripY, stripW, 30); ctx.clip();
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (let d = -180; d <= 180; d += 15) {
    const ang = headingDeg(plane.heading) + d;
    const x = stripX + stripW / 2 + (d / 180) * (stripW / 2);
    const label = d % 45 === 0 ? COMPASS[Math.round((((ang % 360) + 360) % 360) / 45) % 8] : '·';
    ctx.fillStyle = d === 0 ? '#ffd23e' : 'rgba(220,235,255,0.8)';
    ctx.fillText(label, x, stripY + 20);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(W / 2 - 6, stripY); ctx.lineTo(W / 2 + 6, stripY); ctx.lineTo(W / 2, stripY + 8); ctx.closePath(); ctx.fill();
  // --- centre flight-path marker + stall / water hints ---
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.44, 12, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 - 20, H * 0.44); ctx.lineTo(W / 2 - 8, H * 0.44);
  ctx.moveTo(W / 2 + 8, H * 0.44); ctx.lineTo(W / 2 + 20, H * 0.44); ctx.stroke();
  if (!plane.onWater && plane.speed < CFG.stallSpeed && plane.y > 2) {
    ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — ADD THROTTLE, NOSE DOWN', W / 2, H * 0.44 + 52);
  }
  if (plane.onWater) {
    ctx.fillStyle = '#7fe0ff'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(plane.docked ? '⛽ DOCKED — REFUELLING' : 'ON THE WATER — TAXI WITH W/S · PULL UP TO TAKE OFF', W / 2, 140);
  }
  if (plane.wind > 6) {
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('≋ CROSSWIND GUST ' + plane.wind.toFixed(1) + ' m/s — HOLD INTO IT', W / 2, H * 0.44 + 76);
  }
  // --- dials (bottom-left), lit ---
  const dx = 92, dy = H - 92;
  drawDial(ctx, dx, dy, 62, plane.speed / CFG.maxSpeed, 'AIRSPEED', Math.round(plane.speed * 3.6) + '', '#7fe0ff', time);
  drawDial(ctx, dx + 140, dy, 62, clamp(plane.y / CFG.ceiling, 0, 1), 'ALTITUDE', Math.round(plane.y) + 'm', '#ffd23e', time);
  drawDial(ctx, dx + 280, dy, 62, plane.fuel / 100, 'FUEL', Math.round(plane.fuel) + '%', plane.fuel < 25 ? '#ff5a4a' : '#b6ff7a', time);
  drawDial(ctx, dx + 420, dy, 62, plane.throttle, 'THROTTLE', Math.round(plane.throttle * 100) + '%', '#ff9a3c', time);
  // --- timer / score / fuel bar (bottom-right) ---
  glass(ctx, W - 316, H - 132, 300, 118, 12);
  ctx.textAlign = 'left'; ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('TIME', W - 300, H - 108); ctx.fillText('SCORE', W - 190, H - 108); ctx.fillText('BEST ' + m.short.toUpperCase(), W - 300, H - 62);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(fmtTime(mission.time), W - 300, H - 84);
  ctx.fillText(String(mission.score), W - 190, H - 84);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(mission.bestLabel(m.id), W - 300, H - 44);
  // Fuel bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(W - 300, H - 28, 268, 8);
  ctx.fillStyle = plane.fuel < 25 ? '#ff5a4a' : '#b6ff7a';
  ctx.fillRect(W - 300, H - 28, 268 * plane.fuel / 100, 8);
  // --- message line ---
  if (mission.messageT > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(10,18,34,0.6)';
    const tw = ctx.measureText(mission.message).width + 36;
    glass(ctx, W / 2 - tw / 2, H - 196, tw, 40, 10);
    ctx.fillStyle = '#fff'; ctx.fillText(mission.message, W / 2, H - 170);
  }
  // --- camera + mute hints ---
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(220,235,255,0.65)'; ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('C camera: ' + cameraMode + ' · M sound · P pause · R restart', W - 16, H - 142);
}

function drawDial(ctx, x, y, r, frac, label, value, colour, time) {
  ctx.save();
  // Lit face.
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 4, x, y, r);
  g.addColorStop(0, '#2a3a58'); g.addColorStop(1, '#0d1526');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(180,220,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Arc + needle.
  ctx.strokeStyle = colour; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r - 9, -Math.PI * 0.75, -Math.PI * 0.75 + frac * Math.PI * 1.5); ctx.stroke();
  const a = -Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 16), y + Math.sin(a) * (r - 16)); ctx.stroke();
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
  // Ticks.
  ctx.fillStyle = 'rgba(220,235,255,0.8)';
  for (let i = 0; i <= 8; i++) {
    const ta = -Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.beginPath(); ctx.arc(x + Math.cos(ta) * (r - 4), y + Math.sin(ta) * (r - 4), 1.6, 0, TAU); ctx.fill();
  }
  // Glow pulse so the dials read as lit.
  ctx.globalAlpha = 0.10 + 0.06 * Math.sin(time * 2.4);
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.42);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(value, x, y + r * 0.72);
  ctx.restore();
}

// ---------- overlays ----------
export function drawTitle(ctx, mission, W, H, time) {
  ctx.fillStyle = 'rgba(8,14,28,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN · BEST FLIGHT GAME', W / 2, H * 0.16);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('HARBOUR SEAPLANE', W / 2, H * 0.16 + 62);
  ctx.fillStyle = '#7fe0ff'; ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('RESCUE', W / 2, H * 0.16 + 124);
  ctx.fillStyle = '#dfe8ff'; ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('A seaplane over a working harbour at blue-hour dusk — cranes, cargo ships,', W / 2, H * 0.16 + 168);
  ctx.fillText('a sweeping lighthouse, bobbing buoys and city lights on the water.', W / 2, H * 0.16 + 194);
  // Three mission cards.
  const cards = [
    ['1', 'RESCUE PICKUP', 'Land on the water beside 3 life-rafts', 'GENTLE TOUCHDOWN ONLY', '#ff9a3c'],
    ['2', 'LIGHTHOUSE RUN', 'Fly 8 rings around the lighthouse', 'STAY UNDER 150 m', '#7fe0ff'],
    ['3', 'CARGO HOP', 'Land at 2 floating docks before fuel runs out', 'DOCKING REFUELS · CROSSWIND', '#b6ff7a'],
  ];
  const cw = 330, gap = 24, total = cw * 3 + gap * 2, x0 = W / 2 - total / 2, y0 = H * 0.16 + 226;
  cards.forEach(([key, name, goal, constraint, colour], i) => {
    const x = x0 + i * (cw + gap);
    glass(ctx, x, y0, cw, 132, 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = colour; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('[' + key + '] ' + name, x + 18, y0 + 34);
    ctx.fillStyle = '#fff'; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(goal, x + 18, y0 + 62);
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(constraint, x + 18, y0 + 88);
    ctx.fillStyle = '#9fd8ff'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Best: ' + mission.bestLabel(Number(key)), x + 18, y0 + 112);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press 1, 2 or 3 to fly — or ENTER for Rescue Pickup', W / 2, y0 + 172);
  ctx.fillStyle = '#b8c8e8'; ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('W/S throttle · A/D or mouse steer · ↑/↓ pitch · SPACE brake · C cockpit view · P pause · R restart · M sound', W / 2, y0 + 200);
  ctx.fillStyle = 'rgba(220,235,255,0.6)'; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Fuel burns with throttle. Land gently on water — a hard splash or a crane ends the flight.', W / 2, y0 + 224);
}

export function drawPaused(ctx, W, H) {
  ctx.fillStyle = 'rgba(8,14,28,0.66)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 30);
  ctx.fillStyle = '#dfe8ff'; ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('P / Esc to resume · R to restart · 1 / 2 / 3 to switch mission · M sound', W / 2, H / 2 + 12);
}

export function drawEnd(ctx, plane, mission, W, H) {
  ctx.fillStyle = 'rgba(8,14,28,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (mission.complete) {
    ctx.fillStyle = '#b6ff7a'; ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('★ MISSION COMPLETE ★', W / 2, H / 2 - 70);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(mission.mission.name + ' finished in ' + fmtTime(mission.time) + '  ·  SCORE ' + mission.score, W / 2, H / 2 - 28);
    ctx.fillStyle = '#ffe9a8'; ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Best time for this mission: ' + mission.bestLabel(mission.mission.id), W / 2, H / 2 + 4);
  } else {
    ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(plane.crashed ? '✕ CRASHED' : 'MISSION FAILED', W / 2, H / 2 - 70);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(plane.crashReason || mission.failReason, W / 2, H / 2 - 28);
    ctx.fillStyle = '#dfe8ff'; ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Score ' + mission.score + ' · ' + mission.remaining() + ' — the harbour is still out there.', W / 2, H / 2 + 4);
  }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('R restart · 1 / 2 / 3 next mission · ENTER fly again', W / 2, H / 2 + 48);
}
