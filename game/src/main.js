// main.js — Harbour Seaplane Rescue: game loop, states, wiring.
// One job: own the loop and the state machine; physics, missions, render and HUD live elsewhere.
import { CFG, MISSIONS } from './config.js';
import { HarbourAudio } from './audio.js';
import { Input } from './input.js';
import { buildWorld } from './world.js';
import { freshPlane, stepPlane } from './physics.js';
import { MissionState } from './missions.js';
import { renderScene } from './render.js';
import { drawHUD, drawTitle, drawPaused, drawEnd } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const query = new URLSearchParams(location.search);
const seed = Number(query.get('seed') || 7);

const world = buildWorld(seed);
const audio = new HarbourAudio();
const input = new Input(canvas);

const game = {
  state: 'title', // title | flying | paused | over
  time: 0,
  cameraMode: 'chase',
  plane: freshPlane(),
  mission: new MissionState(world),
  world,
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function startMission(id) {
  const m = MISSIONS.find((x) => x.id === id) || MISSIONS[0];
  game.plane = freshPlane();
  // Mission 3 starts with a crosswind leg already in progress: less fuel, lower start.
  if (id === 3) game.plane.fuel = 82;
  game.mission.start(m, game.plane);
  game.state = 'flying';
  audio.ensure();
  setStatus(m.name + ' started. ' + m.constraint);
}
function setStatus(t) { if (statusEl) statusEl.textContent = t; }

function restart() { startMission(game.mission.mission.id); }

// Screenshot staging: ?shot=cover|dials|cargo|rescue poses a live frame.
const staged = applyShot(query, game);
if (!staged) setStatus('Harbour Seaplane Rescue. Press 1, 2 or 3 to choose a mission.');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  const W = innerWidth, H = innerHeight;

  // --- edge-triggered keys ---
  if (input.consume('p') || input.consume('Escape')) {
    if (game.state === 'flying') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'flying';
  }
  if (input.consume('m')) { audio.ensure(); setStatus(audio.toggleMute() ? 'Sound off' : 'Sound on'); }
  if (input.consume('c')) { game.cameraMode = game.cameraMode === 'chase' ? 'cockpit' : 'chase'; }
  if (input.consume('r') && game.state !== 'title') restart();
  for (const m of MISSIONS) {
    if (input.consume(m.key)) { if (game.state === 'title' || game.state === 'over' || game.state === 'paused') startMission(m.id); }
  }
  if (input.consume('Enter')) {
    if (game.state === 'title') startMission(1);
    else if (game.state === 'over') restart();
  }

  // --- simulate ---
  if (game.state === 'flying') {
    audio.ensure();
    const ev = stepPlane(game.plane, input, world, dt, game.time);
    if (ev === 'crash') { audio.crash(); game.mission.onCrash(game.plane); game.state = 'over'; }
    else if (ev === 'landed') { audio.splash(); game.mission.say('GENTLE TOUCHDOWN — TAXI TO THE TARGET', 3); }
    const mev = game.mission.update(game.plane, audio, dt);
    if (mev === 'complete') { game.state = 'over'; }
    else if (mev === 'failed') { game.state = 'over'; }
    audio.update(game.plane.throttle, game.plane.speed, game.plane.onWater, dt);
  }

  // --- draw ---
  renderScene(ctx, game.plane, world, game.time, game.cameraMode, W, H);
  if (game.state === 'flying' || game.state === 'paused' || game.state === 'over') {
    drawHUD(ctx, game.plane, game.mission, game.cameraMode, game.time, W, H);
  }
  if (game.state === 'title') drawTitle(ctx, game.mission, W, H, game.time);
  else if (game.state === 'paused') drawPaused(ctx, W, H);
  else if (game.state === 'over') drawEnd(ctx, game.plane, game.mission, W, H);

  input.clearPressed();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
