// audio.js — procedural WebAudio: engine drone, wave wash, wind, chimes, splash.
// One job: every sound is synthesised in code; no audio files, no network.
export class HarbourAudio {
  constructor() {
    this.ctx = null; this.master = null; this.engineOsc = null; this.engineOsc2 = null;
    this.engineFilter = null; this.engineGain = null; this.windGain = null; this.waveGain = null;
    this.muted = false; this.started = false;
  }
  ensure() {
    if (this.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Engine: two detuned saws through a low-pass, pitch follows throttle.
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 58;
      this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'sawtooth'; this.engineOsc2.frequency.value = 87;
      const g2 = this.ctx.createGain(); g2.gain.value = 0.5;
      this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(g2); g2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
      this.engineOsc.start(); this.engineOsc2.start();
      // Noise bed: looped white noise split into wind (bandpass) and waves (lowpass, LFO swell).
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const windF = this.ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 700; windF.Q.value = 0.6;
      this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0.02;
      src.connect(windF); windF.connect(this.windGain); this.windGain.connect(this.master);
      const src2 = this.ctx.createBufferSource(); src2.buffer = buf; src2.loop = true; src2.playbackRate.value = 0.5;
      const waveF = this.ctx.createBiquadFilter(); waveF.type = 'lowpass'; waveF.frequency.value = 320;
      this.waveGain = this.ctx.createGain(); this.waveGain.gain.value = 0.05;
      src2.connect(waveF); waveF.connect(this.waveGain); this.waveGain.connect(this.master);
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.18;
      const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.025;
      lfo.connect(lfoG); lfoG.connect(this.waveGain.gain); lfo.start();
      src.start(); src2.start();
      this.started = true;
    } catch (e) { /* audio is optional; the game plays silent */ }
  }
  update(throttle, speed, onWater, dt) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 0.25 + throttle * 0.75;
    this.engineOsc.frequency.setTargetAtTime(46 + rpm * 62, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(69 + rpm * 93, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.05 + throttle * 0.075, t, 0.1);
    this.windGain.gain.setTargetAtTime(this.muted ? 0 : 0.008 + speed * 0.0009, t, 0.2);
    this.waveGain.gain.setTargetAtTime(this.muted ? 0 : onWater ? 0.09 : 0.04, t, 0.3);
  }
  blip(freq, dur, type, vol) {
    if (!this.started || this.muted) return;
    try {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq || 880;
      g.gain.setValueAtTime(vol || 0.18, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + (dur || 0.18));
      o.connect(g); g.connect(this.master); o.start(); o.stop(this.ctx.currentTime + (dur || 0.18) + 0.02);
    } catch (e) {}
  }
  ring() { this.blip(880, 0.12, 'sine', 0.2); setTimeout(() => this.blip(1318, 0.2, 'sine', 0.2), 110); }
  rescue() { this.blip(659, 0.12, 'triangle', 0.22); setTimeout(() => this.blip(988, 0.22, 'triangle', 0.22), 120); }
  dock() { this.blip(523, 0.15, 'triangle', 0.22); setTimeout(() => this.blip(784, 0.25, 'triangle', 0.22), 140); }
  splash() { this.blip(140, 0.5, 'sawtooth', 0.16); }
  crash() { this.blip(70, 0.7, 'sawtooth', 0.25); setTimeout(() => this.blip(48, 0.8, 'square', 0.18), 90); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
