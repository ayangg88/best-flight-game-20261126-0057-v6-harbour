// input.js — keyboard + mouse controls, one job: turn device events into a clean state.
// W/S or Up/Down: throttle · A/D or Left/Right: bank & turn · mouse: steer toward pointer
// Space: gentle flare / brake on water · P or Esc: pause · R: restart · M: mute · C: camera · 1/2/3: mission
export class Input {
  constructor(canvas) {
    this.keys = {};
    this.mouseX = 0; this.mouseY = 0; this.mouseDown = false; this.mouseActive = false;
    this.pressed = new Set(); // edge-triggered keys, consumed by main.js
    window.addEventListener('keydown', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!this.keys[k]) this.pressed.add(k);
      this.keys[k] = true;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys[k] = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left; this.mouseY = e.clientY - r.top; this.mouseActive = true;
    });
    canvas.addEventListener('mousedown', () => { this.mouseDown = true; this.mouseActive = true; });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); this.mouseActive = true; }, { passive: false });
  }
  down(k) { return !!this.keys[k]; }
  consume(k) { if (this.pressed.has(k)) { this.pressed.delete(k); return true; } return false; }
  clearPressed() { this.pressed.clear(); }
  // Steering: -1..1 roll command from keys or mouse offset from screen centre.
  steer(width) {
    let s = 0;
    if (this.down('a') || this.down('ArrowLeft')) s -= 1;
    if (this.down('d') || this.down('ArrowRight')) s += 1;
    if (this.mouseActive && Math.abs(s) < 1) {
      const dx = (this.mouseX - width / 2) / (width / 2);
      if (Math.abs(dx) > 0.12) s += Math.max(-1, Math.min(1, dx * 1.4));
    }
    return Math.max(-1, Math.min(1, s));
  }
  pitchCmd() {
    let p = 0;
    if (this.down('ArrowUp')) p -= 1;
    if (this.down('ArrowDown')) p += 1;
    return p;
  }
  throttleDelta(dt) {
    let d = 0;
    if (this.down('w')) d += dt * 0.45;
    if (this.down('s')) d -= dt * 0.55;
    return d;
  }
}
