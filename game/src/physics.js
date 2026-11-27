// physics.js — the seaplane flight model: throttle, lift, stall, wind, water.
// One job: step the plane one frame. No drawing, no mission rules here.
import { CFG, clamp, wrapAngle } from './config.js';
import { obstacleHit } from './world.js';

export function freshPlane() {
  return {
    x: 0, y: 42, z: -140,          // above the start dock, heading out to the basin
    heading: Math.PI,              // south, toward the harbour mouth
    pitch: 0, roll: 0,
    speed: 42, throttle: 0.55,
    vy: 0, onWater: false, docked: false,
    fuel: CFG.startFuel, crashed: false, crashReason: '',
    splash: 0,                     // splash animation timer
  };
}

export function stepPlane(p, input, world, dt, time) {
  if (p.crashed) { p.splash = Math.max(0, p.splash - dt); return; }
  // --- wind gusts: a slow crosswind that breathes and occasionally shoves ---
  const gust = CFG.gustBase + Math.sin(time * 0.11) * 2.2 + Math.sin(time * 0.53 + 1.7) * CFG.gustAmp * 0.6;
  const gustDir = 0.9; // from the west, across the basin
  const windX = Math.cos(gustDir) * gust, windZ = Math.sin(gustDir) * gust;
  p.wind = gust;

  // --- throttle ---
  p.throttle = clamp(p.throttle + input.throttleDelta(dt), 0, 1);
  if (input.down(' ')) p.throttle = clamp(p.throttle - dt * 0.5, 0, 1); // air/water brake

  // --- steering: bank into the turn, heading follows bank ---
  const steer = input.steer(1280);
  const targetRoll = steer * (p.onWater ? 0.12 : 0.85);
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.2);
  const turnRate = -p.roll * (p.onWater ? 0.25 : 0.55) * clamp(p.speed / 40, 0.25, 1);
  p.heading = wrapAngle(p.heading + turnRate * dt);

  // --- pitch: arrows pull the nose; mouse vertical adds a gentle pull ---
  let pitchCmd = input.pitchCmd();
  if (input.mouseActive) {
    const dy = (input.mouseY - 360) / 360;
    if (Math.abs(dy) > 0.25) pitchCmd += clamp(dy, -1, 1) * 0.6;
  }
  const targetPitch = p.onWater ? 0 : clamp(-pitchCmd * 0.38, -0.38, 0.38); // ArrowUp / pull = nose up
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.6);

  // --- speed: thrust vs drag, slower in a hard bank ---
  const targetSpeed = p.onWater
    ? 4 + p.throttle * (CFG.taxiMax - 4)
    : 18 + p.throttle * (CFG.maxSpeed - 18) - Math.abs(p.roll) * 14;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * (p.onWater ? 0.7 : 0.45));

  // --- vertical: lift needs speed; below stall the plane sinks ---
  const stalled = !p.onWater && p.speed < CFG.stallSpeed;
  if (p.onWater) {
    p.vy = 0;
    // Takeoff: fast taxi + pull up lifts off the water.
    if (p.speed > 26 && pitchCmd < -0.3 && p.throttle > 0.7) {
      p.onWater = false; p.y = 1.5; p.vy = 3;
    }
  } else {
    const lift = Math.sin(p.pitch) * p.speed * 0.85;
    const sink = stalled ? -9 : -0.5;
    p.vy += ((lift + sink) - p.vy) * Math.min(1, dt * 1.8);
    p.y += p.vy * dt;
    if (p.y > CFG.ceiling) { p.y = CFG.ceiling; p.vy = Math.min(p.vy, 0); }
  }

  // --- move: forward + wind drift (wind bites harder when slow / on water) ---
  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  const windFactor = p.onWater ? 0.35 : clamp(1 - p.speed / 70, 0.15, 0.6);
  p.x += (fx * p.speed + windX * windFactor) * dt;
  p.z += (fz * p.speed + windZ * windFactor) * dt;
  // Soft basin edge: turn the plane gently back instead of hitting a wall.
  const r = Math.hypot(p.x, p.z);
  if (r > CFG.worldSize / 2 - 60) {
    const back = Math.atan2(-p.x, p.z); // heading back toward centre
    p.heading = wrapAngle(p.heading + wrapAngle(back - p.heading) * dt * 0.8);
  }

  // --- fuel ---
  const burn = (CFG.fuelBurnIdle + (CFG.fuelBurn - CFG.fuelBurnIdle) * p.throttle) * (p.onWater ? 0.5 : 1);
  p.fuel = clamp(p.fuel - burn * dt, 0, CFG.fuelMax);
  if (p.fuel <= 0 && p.throttle > 0) { p.throttle = 0; } // dead stick
  if (p.docked) p.fuel = clamp(p.fuel + CFG.refuelRate * dt, 0, CFG.fuelMax);

  // --- water contact ---
  if (!p.onWater && p.y <= 0) {
    const hard = p.vy < CFG.crashSink || p.speed > CFG.crashSpeed;
    if (hard) {
      p.crashed = true;
      p.crashReason = p.vy < CFG.crashSink
        ? 'Hard splash — touchdown sink was ' + Math.abs(p.vy).toFixed(1) + ' m/s (limit 7)'
        : 'Too fast for the water — ' + (p.speed * 3.6).toFixed(0) + ' km/h at touchdown';
      p.splash = 2.2; p.y = 0;
      return 'crash';
    }
    p.onWater = true; p.y = 0; p.vy = 0; p.pitch = 0; p.splash = 0.9;
    return 'landed';
  }
  // --- obstacle collision ---
  const hit = obstacleHit(world, p.x, p.y, p.z);
  if (hit) {
    p.crashed = true; p.crashReason = 'Struck ' + hit; p.splash = 2.2;
    return 'crash';
  }
  return null;
}
