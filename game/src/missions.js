// missions.js — the three missions, scoring, best times.
// One job: decide what counts as progress and when a mission is won or failed.
import { CFG, MISSIONS, fmtTime } from './config.js';

export class MissionState {
  constructor(world) {
    this.world = world;
    this.mission = MISSIONS[0];
    this.score = 0;
    this.time = 0;            // mission clock, seconds
    this.running = false;
    this.complete = false;
    this.failed = false;
    this.failReason = '';
    this.message = '';
    this.messageT = 0;
    this.nextRing = 0;
    this.nextDock = 0;
    this.best = {};
    try {
      this.best = JSON.parse(localStorage.getItem('harbour-seaplane-best') || '{}');
    } catch (e) { this.best = {}; }
  }
  saveBest() {
    try { localStorage.setItem('harbour-seaplane-best', JSON.stringify(this.best)); } catch (e) {}
  }
  bestLabel(id) {
    const b = this.best['m' + id];
    return b ? fmtTime(b) : '--:--';
  }
  start(mission, plane) {
    this.mission = mission;
    this.score = 0; this.time = 0; this.running = true;
    this.complete = false; this.failed = false; this.failReason = '';
    this.nextRing = 0; this.nextDock = 0;
    for (const r of this.world.rafts) r.rescued = false;
    for (const g of this.world.rings) g.passed = false;
    for (const d of this.world.docks) d.done = false;
    plane.docked = false;
    this.say(mission.name + ' — ' + mission.constraint, 5);
  }
  say(text, secs) { this.message = text; this.messageT = secs || 3; }
  remaining() {
    if (this.mission.id === 1) return this.world.rafts.filter((r) => !r.rescued).length + ' RAFTS LEFT';
    if (this.mission.id === 2) return (8 - this.nextRing) + ' RINGS LEFT';
    return (2 - this.nextDock) + ' DOCKS LEFT';
  }
  // Called every frame; returns 'ring' | 'rescue' | 'dock' | 'complete' | 'failed' | null.
  update(plane, audio, dt) {
    if (!this.running || this.complete || this.failed) return null;
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    const W = this.world;
    if (this.mission.id === 1) {
      for (const r of W.rafts) {
        if (r.rescued) continue;
        const d = Math.hypot(plane.x - r.x, plane.z - r.z);
        if (plane.onWater && d < CFG.raftRadius && plane.speed < CFG.taxiMax) {
          r.rescued = true; this.score += 500;
          audio.rescue();
          this.say('RAFT RESCUED! +' + 500 + '  —  ' + this.remaining(), 3.5);
          if (W.rafts.every((x) => x.rescued)) return this.finish(plane, audio);
          return 'rescue';
        }
      }
      if (plane.fuel <= 0 && !plane.onWater) { return this.fail('OUT OF FUEL over the water — ditch gently or it is over', plane); }
    }
    if (this.mission.id === 2) {
      const ring = W.rings[this.nextRing];
      if (ring) {
        const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
        if (d < CFG.ringRadius && plane.y < CFG.ringCeiling) {
          ring.passed = true; this.nextRing++; this.score += 250;
          audio.ring();
          this.say('RING ' + this.nextRing + '/8  +' + 250 + '  —  ' + this.remaining(), 3);
          if (this.nextRing >= 8) return this.finish(plane, audio);
          return 'ring';
        }
      }
      if (plane.fuel <= 0 && !plane.onWater) { return this.fail('OUT OF FUEL — the rings will have to wait', plane); }
    }
    if (this.mission.id === 3) {
      const dock = W.docks[this.nextDock];
      if (dock) {
        const d = Math.hypot(plane.x - dock.x, plane.z - dock.z);
        plane.docked = plane.onWater && d < CFG.dockRadius;
        if (plane.docked && !dock.done) {
          dock.done = true; this.nextDock++; this.score += 750;
          audio.dock();
          this.say(dock.name + ' REACHED! +750 — REFUELLING…  ' + this.remaining(), 3.5);
          if (this.nextDock >= 2) return this.finish(plane, audio);
          return 'dock';
        }
      } else plane.docked = false;
      if (plane.fuel <= 0 && !plane.onWater) { return this.fail('OUT OF FUEL — no dock in reach', plane); }
    }
    return null;
  }
  finish(plane, audio) {
    this.complete = true; this.running = false;
    const key = 'm' + this.mission.id;
    const prev = this.best[key];
    const isBest = !prev || this.time < prev;
    if (isBest) { this.best[key] = Math.round(this.time * 10) / 10; this.saveBest(); }
    const timeBonus = Math.max(0, Math.round(1200 - this.time * 4));
    this.score += timeBonus;
    audio.rescue();
    this.say('MISSION COMPLETE — ' + this.mission.name + ' in ' + fmtTime(this.time) +
      (isBest ? '  ★ NEW BEST TIME' : '  (best ' + fmtTime(prev) + ')') +
      '  TIME BONUS +' + timeBonus, 8);
    return 'complete';
  }
  fail(reason, plane) {
    this.failed = true; this.running = false; this.failReason = reason;
    this.say('MISSION FAILED — ' + reason, 6);
    return 'failed';
  }
  onCrash(plane) {
    if (!this.running) return;
    this.failed = true; this.running = false;
    this.failReason = plane.crashReason;
    this.say('CRASH — ' + plane.crashReason, 6);
  }
}
