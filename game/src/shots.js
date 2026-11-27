// shots.js — screenshot staging: ?shot=cover|dials|cargo|rescue (+?seed=) poses the
// game for its four screenshots. One job: put the plane, mission and camera where the
// shot needs them. The game keeps running live underneath, so every shot is a real render.
import { MISSIONS } from './config.js';

export function applyShot(query, game) {
  const shot = query.get('shot');
  if (!shot) return false;
  const { plane, mission, world } = game;
  if (shot === 'cover') {
    // Mission 1, low over the basin: a raft ahead-left, Dock A ahead-right, HUD + banner live.
    mission.start(MISSIONS[0], plane);
    Object.assign(plane, { x: -120, y: 58, z: 120, heading: Math.PI, pitch: 0.06, roll: 0.08, speed: 48, throttle: 0.62, onWater: false });
    game.cameraMode = 'chase';
  } else if (shot === 'dials') {
    // Cockpit view, Mission 2: a ring dead ahead, lit dials big at the bottom.
    mission.start(MISSIONS[1], plane);
    Object.assign(plane, { x: 560, y: 82, z: 980, heading: Math.PI * 0.92, pitch: 0.05, roll: -0.05, speed: 52, throttle: 0.7, onWater: false });
    game.cameraMode = 'cockpit';
  } else if (shot === 'cargo') {
    // Mission 3, low final approach to Dock A in a crosswind, city lights behind.
    mission.start(MISSIONS[2], plane);
    Object.assign(plane, { x: 430, y: 34, z: -330, heading: Math.PI, pitch: 0.08, roll: 0.12, speed: 40, throttle: 0.5, onWater: false });
    plane.fuel = 61;
    game.cameraMode = 'chase';
  } else if (shot === 'rescue') {
    // Mission 1, already on the water taxiing up to a raft, lighthouse beam behind.
    mission.start(MISSIONS[0], plane);
    Object.assign(plane, { x: -480, y: 0, z: 200, heading: Math.PI * 0.75, pitch: 0, roll: 0, speed: 6, throttle: 0.25, onWater: true });
    plane.splash = 0.7;
    game.cameraMode = 'chase';
  } else {
    return false;
  }
  game.state = 'flying';
  game.time = 6; // let the lighthouse beam and water settle into a good angle
  return true;
}
